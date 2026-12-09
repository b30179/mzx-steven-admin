"use client";

import Image from "next/image";
import { DragEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MIN_CROP_SIZE = 8;
const ACCEPTED_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);

type DocumentType = "tender_source" | "supplier_quotation";
type DocumentPurpose = "tender_source_extraction" | "quotation_extraction";
type CropState = { left: number; top: number; width: number; height: number };
type CropDragMode = "move" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
type CropDragState = { pointerId: number; mode: CropDragMode; startX: number; startY: number; crop: CropState };

export type UploadedScanDocument = {
  id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
};

type Props = {
  documentType: DocumentType;
  purpose: DocumentPurpose;
  disabled?: boolean;
  onUploaded: (document: UploadedScanDocument) => void | Promise<void>;
  onError?: (message: string) => void;
};

const FULL_CROP: CropState = { left: 0, top: 0, width: 100, height: 100 };
const cropHandles: CropDragMode[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function ImageScanUpload({ documentType, purpose, disabled = false, onUploaded, onError }: Props) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const browseInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const cropCanvas = useRef<HTMLDivElement>(null);
  const cropDrag = useRef<CropDragState | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [cropEnabled, setCropEnabled] = useState(false);
  const [crop, setCrop] = useState<CropState>(FULL_CROP);
  const [imageSize, setImageSize] = useState({ width: 720, height: 480 });
  const [cropInteracting, setCropInteracting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const previewUrl = useMemo(
    () => file && file.type !== "application/pdf" ? URL.createObjectURL(file) : null,
    [file],
  );

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function reportError(text: string) {
    setMessage(text);
    onError?.(text);
  }

  function selectFile(selected: File | null) {
    setMessage(null);
    if (!selected) return;
    if (!ACCEPTED_TYPES.has(selected.type)) {
      reportError(label("只接受 PNG、JPG/JPEG 或 PDF。", "只接受 PNG、JPG/JPEG 或 PDF。"));
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      reportError(label("檔案不可超過 10 MB。", "文件不可超过 10 MB。"));
      return;
    }
    setCrop(FULL_CROP);
    setCropEnabled(selected.type.startsWith("image/"));
    setImageSize({ width: 720, height: 480 });
    setFile(selected);
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0] ?? null);
  }

  function beginCropDrag(event: ReactPointerEvent<HTMLElement>, mode: CropDragMode) {
    if (!cropEnabled || !cropCanvas.current) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDrag.current = { pointerId: event.pointerId, mode, startX: event.clientX, startY: event.clientY, crop };
    setCropInteracting(true);
  }

  function moveCrop(event: ReactPointerEvent<HTMLElement>) {
    const active = cropDrag.current;
    const canvas = cropCanvas.current;
    if (!active || !canvas || active.pointerId !== event.pointerId) return;
    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const deltaX = (event.clientX - active.startX) / bounds.width * 100;
    const deltaY = (event.clientY - active.startY) / bounds.height * 100;
    const start = active.crop;

    if (active.mode === "move") {
      setCrop({
        ...start,
        left: clamp(start.left + deltaX, 0, 100 - start.width),
        top: clamp(start.top + deltaY, 0, 100 - start.height),
      });
      return;
    }

    let left = start.left;
    let top = start.top;
    let right = start.left + start.width;
    let bottom = start.top + start.height;
    if (active.mode.includes("w")) left = clamp(start.left + deltaX, 0, right - MIN_CROP_SIZE);
    if (active.mode.includes("e")) right = clamp(right + deltaX, left + MIN_CROP_SIZE, 100);
    if (active.mode.includes("n")) top = clamp(start.top + deltaY, 0, bottom - MIN_CROP_SIZE);
    if (active.mode.includes("s")) bottom = clamp(bottom + deltaY, top + MIN_CROP_SIZE, 100);
    setCrop({ left, top, width: right - left, height: bottom - top });
  }

  function endCropDrag(event: ReactPointerEvent<HTMLElement>) {
    if (cropDrag.current?.pointerId !== event.pointerId) return;
    cropDrag.current = null;
    setCropInteracting(false);
  }

  async function croppedFile(source: File): Promise<File> {
    const fullImage = crop.left < 0.01 && crop.top < 0.01 && crop.width > 99.99 && crop.height > 99.99;
    if (!cropEnabled || fullImage || !source.type.startsWith("image/")) return source;
    const bitmap = await createImageBitmap(source);
    try {
      const sourceX = Math.round(bitmap.width * crop.left / 100);
      const sourceY = Math.round(bitmap.height * crop.top / 100);
      const sourceWidth = Math.max(1, Math.round(bitmap.width * crop.width / 100));
      const sourceHeight = Math.max(1, Math.round(bitmap.height * crop.height / 100));
      const canvas = document.createElement("canvas");
      canvas.width = sourceWidth;
      canvas.height = sourceHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas_unavailable");
      context.drawImage(bitmap, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, sourceWidth, sourceHeight);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("image_crop_failed")), source.type, 0.95);
      });
      return new File([blob], source.name, { type: source.type, lastModified: Date.now() });
    } finally {
      bitmap.close();
    }
  }

  async function upload() {
    if (!file) {
      reportError(label("請先選擇脫敏掃描檔案。", "请先选择脱敏扫描文件。"));
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const uploadFile = await croppedFile(file);
      if (uploadFile.size > MAX_FILE_SIZE) throw new Error("cropped_file_too_large");
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("document_type", documentType);
      form.append("purpose", purpose);
      const response = await securedFetch("/api/documents/upload", { method: "POST", body: form });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? label("掃描檔案上傳失敗。", "扫描文件上传失败。"));
      await onUploaded(payload.data as UploadedScanDocument);
      setMessage(label("檔案已受控上傳，正在建立人工覆核候選。", "文件已受控上传，正在创建人工复核候选。"));
    } catch (error) {
      reportError(error instanceof Error && !error.message.includes("_") ? error.message : label("掃描檔案處理失敗。", "扫描文件处理失败。"));
    } finally {
      setBusy(false);
    }
  }

  const imageSelected = Boolean(file?.type.startsWith("image/"));
  return <section className="image-scan-upload">
    <input ref={browseInput} hidden type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => selectFile(event.target.files?.[0] ?? null)} />
    <input ref={cameraInput} hidden type="file" accept="image/*" capture="environment" onChange={(event) => selectFile(event.target.files?.[0] ?? null)} />
    <div
      className={`scan-dropzone ${dragging ? "dragging" : ""}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <strong>{label("拖放脫敏圖片或 PDF", "拖放脱敏图片或 PDF")}</strong>
      <span>{label("最大 10 MB；只使用不含真實個資或業務秘密的資料。", "最大 10 MB；只使用不含真实个资或业务秘密的资料。")}</span>
      <div className="scan-upload-actions">
        <button className="secondary-button" type="button" disabled={disabled || busy} onClick={() => browseInput.current?.click()}>{label("選擇檔案", "选择文件")}</button>
        <button className="secondary-button" type="button" disabled={disabled || busy} onClick={() => cameraInput.current?.click()}>{label("拍照", "拍照")}</button>
      </div>
    </div>
    {file && <div className="scan-preview-card">
      <div><strong>{file.name}</strong><span>{(file.size / 1024 / 1024).toFixed(2)} MB · {file.type}</span></div>
      {previewUrl ? <>
        <div className="scan-crop-canvas" ref={cropCanvas}>
          <Image
            src={previewUrl}
            alt={label("待上傳掃描預覽", "待上传扫描预览")}
            width={imageSize.width}
            height={imageSize.height}
            unoptimized
            onLoad={(event) => {
              const image = event.currentTarget;
              if (image.naturalWidth && image.naturalHeight) setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
            }}
          />
          {cropEnabled && <div
            className={`scan-crop-frame ${cropInteracting ? "interacting" : ""}`}
            style={{ left: `${crop.left}%`, top: `${crop.top}%`, width: `${crop.width}%`, height: `${crop.height}%` }}
            onPointerDown={(event) => beginCropDrag(event, "move")}
            onPointerMove={moveCrop}
            onPointerUp={endCropDrag}
            onPointerCancel={endCropDrag}
          >
            {cropHandles.map((handle) => <button
              key={handle}
              className={`scan-crop-handle handle-${handle}`}
              type="button"
              aria-label={`${label("調整裁剪邊界", "调整裁剪边界")} ${handle}`}
              onPointerDown={(event) => beginCropDrag(event, handle)}
              onPointerMove={moveCrop}
              onPointerUp={endCropDrag}
              onPointerCancel={endCropDrag}
            />)}
          </div>}
        </div>
        <div className="scan-crop-toolbar">
          <span>{label("直接拖動裁剪框；拖動邊線或四角可調整範圍。", "直接拖动裁剪框；拖动边线或四角可调整范围。")}</span>
          <button className="text-button" type="button" onClick={() => setCrop(FULL_CROP)}>{label("重置整張圖片", "重置整张图片")}</button>
        </div>
      </> : <div className="pdf-preview">PDF</div>}
      {imageSelected && <p className="form-note">{label("只會上傳裁剪框內的圖像；PDF 保持原檔多頁識別。", "只会上载裁剪框内的图像；PDF 保持原文件多页识别。")}</p>}
    </div>}
    <button className="primary-button" type="button" disabled={disabled || busy || !file} onClick={upload}>
      {busy ? label("OCR 處理中…", "OCR 处理中…") : label("上傳並建立覆核候選", "上传并创建复核候选")}
    </button>
    {message && <p className="form-note" role="status">{systemMessageCopy(locale, message)}</p>}
  </section>;
}
