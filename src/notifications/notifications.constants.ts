export const NOTIFICATION_QUEUES = {
  email: 'notifications-email',
  sms: 'notifications-sms',
  push: 'notifications-push',
} as const;

export interface NotificationJobData {
  notificationId: string;
}
