"""Identify blocked text by fingerprint, keeping the terms out of the checkout."""
from hashlib import sha256
import re

_SCHOOL = frozenset({
    "49728165e1f5dc956b461075bbf822df0ad44dd44403c91ff3b96c24a405dcc8",
    "d7f952007fb6764a938eabaf0ae11cfd4912c12bf5f118f35724f10466dcbd00",
})
_PERSON = frozenset({
    "f812c9bc06ed1cb26161f8d40f6989d8dd7b43bce0e398a6a790b4a1217a4f86",
    "b4cbce719bdc398141489c7f548a2c2d18bfe54890a61124768f35d63f0618d7",
    "9af73e7678b3ad0ad73f184975a16eb64104a36432ef4746bc6e9c33d49ab0d6",
})
_RULES = (
    re.compile(r"(?=([\u3400-\u9fff]\s*[\u3400-\u9fff]))"),
    re.compile(r"(?=([\u3400-\u9fff](?:\s*[\u3400-\u9fff]){2}))"),
    re.compile(r"(?=([a-z]{3}[ ._-]*[a-z]{4}))", re.I | re.ASCII),
    re.compile(r"(?=([a-z]{5}[ ._-]*[a-z]{6}|[a-z]{6}[ ._-]*[a-z]{5}))", re.I | re.ASCII),
)
_SEPARATOR = re.compile(r"[\s._-]+")
_CREDENTIAL = re.compile(r"sk-[A-Za-z0-9_-]{24,}", re.I)
_SCHOOL_SUFFIX = re.compile(r"中[学學]|\s+[A-Za-z]+\s+school\b", re.I)


def _matches(text, fingerprints):
    for rule in _RULES:
        for match in rule.finditer(text):
            value = _SEPARATOR.sub("", match[1]).casefold()
            if sha256(value.encode()).hexdigest() in fingerprints:
                yield match.span(1)


def contains_private_text(text):
    return bool(_CREDENTIAL.search(text) or next(_matches(text, _SCHOOL | _PERSON), None))


def redact_school(text):
    for start, end in sorted(_matches(text, _SCHOOL), reverse=True):
        suffix = _SCHOOL_SUFFIX.match(text, end)
        if suffix:
            end = suffix.end()
        text = text[:start] + "某中学" + text[end:]
    return text
