export default () => ({
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),

  database: {
    driver: process.env.DB_DRIVER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'notifyhub',
    password: process.env.DB_PASSWORD || 'notifyhub',
    name: process.env.DB_NAME || 'notifyhub',
    sqlitePath: process.env.DB_SQLITE_PATH || './data/notifyhub.sqlite',
    synchronize: process.env.DB_SYNCHRONIZE === 'true',
  },

  queue: {
    driver: process.env.QUEUE_DRIVER || 'bullmq',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  jwt: {
    accessSecret:
      process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshSecret:
      process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  mail: {
    transport: process.env.MAIL_TRANSPORT || 'smtp',
    host: process.env.MAIL_HOST || 'localhost',
    port: parseInt(process.env.MAIL_PORT || '1025', 10),
    secure: process.env.MAIL_SECURE === 'true',
    user: process.env.MAIL_USER || undefined,
    password: process.env.MAIL_PASSWORD || undefined,
    from: process.env.MAIL_FROM || 'NotifyHub <no-reply@notifyhub.dev>',
  },

  sms: {
    provider: process.env.SMS_PROVIDER || 'mock',
    accountSid: process.env.SMS_ACCOUNT_SID || undefined,
    authToken: process.env.SMS_AUTH_TOKEN || undefined,
    fromNumber: process.env.SMS_FROM_NUMBER || '+15005550006',
  },

  push: {
    provider: process.env.PUSH_PROVIDER || 'mock',
    projectId: process.env.PUSH_PROJECT_ID || undefined,
  },

  throttle: {
    ttl: parseInt(process.env.THROTTLE_TTL || '60', 10),
    limit: parseInt(process.env.THROTTLE_LIMIT || '100', 10),
  },
});
