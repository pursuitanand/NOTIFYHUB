import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
} from '../sms-provider.interface';

/**
 * Local/dev/CI stand-in for a real SMS gateway. Logs the outbound
 * message instead of calling a paid API. Swap for TwilioSmsProvider
 * (see README "Swapping in real providers") by changing SMS_PROVIDER=twilio.
 */
@Injectable()
export class MockSmsProvider implements SmsProvider {
  private readonly logger = new Logger('MockSmsProvider');

  send(input: SendSmsInput): Promise<SendSmsResult> {
    const messageId = `mock_${randomUUID()}`;
    this.logger.log(
      `[MOCK SMS] to=${input.to} body="${input.body}" id=${messageId}`,
    );
    return Promise.resolve({ provider: 'mock', messageId });
  }
}
