import { Inject, Injectable } from '@nestjs/common';
import { SMS_PROVIDER } from './sms-provider.interface';
import type {
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
} from './sms-provider.interface';

@Injectable()
export class SmsService {
  constructor(@Inject(SMS_PROVIDER) private readonly provider: SmsProvider) {}

  send(input: SendSmsInput): Promise<SendSmsResult> {
    return this.provider.send(input);
  }
}
