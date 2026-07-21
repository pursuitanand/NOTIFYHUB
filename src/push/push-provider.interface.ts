export interface SendPushInput {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface SendPushResult {
  provider: string;
  messageId: string;
}

export const PUSH_PROVIDER = Symbol('PUSH_PROVIDER');

export interface PushProvider {
  send(input: SendPushInput): Promise<SendPushResult>;
}
