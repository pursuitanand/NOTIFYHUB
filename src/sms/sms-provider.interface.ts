export interface SendSmsInput {
  to: string;
  body: string;
}

export interface SendSmsResult {
  provider: string;
  messageId: string;
}

export const SMS_PROVIDER = Symbol('SMS_PROVIDER');

export interface SmsProvider {
  send(input: SendSmsInput): Promise<SendSmsResult>;
}
