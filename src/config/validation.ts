import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),

  DB_DRIVER: Joi.string().valid('postgres', 'sqlite').default('postgres'),
  DB_HOST: Joi.string().when('DB_DRIVER', {
    is: 'postgres',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  DB_PORT: Joi.number().default(5432),
  DB_USERNAME: Joi.string().when('DB_DRIVER', {
    is: 'postgres',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  DB_PASSWORD: Joi.string().when('DB_DRIVER', {
    is: 'postgres',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  DB_NAME: Joi.string().when('DB_DRIVER', {
    is: 'postgres',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  DB_SQLITE_PATH: Joi.string().default('./data/notifyhub.sqlite'),
  DB_SYNCHRONIZE: Joi.string().valid('true', 'false').default('false'),

  QUEUE_DRIVER: Joi.string().valid('bullmq', 'memory').default('bullmq'),
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').optional(),

  JWT_ACCESS_SECRET: Joi.string().min(8).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(8).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  MAIL_TRANSPORT: Joi.string().valid('smtp', 'log').default('smtp'),
  MAIL_HOST: Joi.string().default('localhost'),
  MAIL_PORT: Joi.number().default(1025),
  MAIL_SECURE: Joi.string().valid('true', 'false').default('false'),
  MAIL_USER: Joi.string().allow('').optional(),
  MAIL_PASSWORD: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().default('NotifyHub <no-reply@notifyhub.dev>'),

  SMS_PROVIDER: Joi.string().valid('mock', 'twilio').default('mock'),
  SMS_ACCOUNT_SID: Joi.string().allow('').optional(),
  SMS_AUTH_TOKEN: Joi.string().allow('').optional(),
  SMS_FROM_NUMBER: Joi.string().default('+15005550006'),

  PUSH_PROVIDER: Joi.string().valid('mock', 'firebase').default('mock'),
  PUSH_PROJECT_ID: Joi.string().allow('').optional(),

  THROTTLE_TTL: Joi.number().default(60),
  THROTTLE_LIMIT: Joi.number().default(100),
});
