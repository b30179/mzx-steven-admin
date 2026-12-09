export const notificationsChangedEvent = "steven:notifications-changed";

export function announceNotificationsChanged(): void {
  window.dispatchEvent(new Event(notificationsChangedEvent));
}
