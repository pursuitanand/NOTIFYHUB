import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  PushProvider,
  SendPushInput,
  SendPushResult,
} from '../push-provider.interface';

/**
 * Local/dev/CI stand-in for Firebase Cloud Messaging. Logs the payload
 * instead of calling FCM. Swap for a FirebasePushProvider (see README
 * "Swapping in real providers") by changing PUSH_PROVIDER=firebase.
 */
@Injectable()
export class MockPushProvider implements PushProvider {
  private readonly logger = new Logger('MockPushProvider');

  send(input: SendPushInput): Promise<SendPushResult> {
    const messageId = `mock_${randomUUID()}`;
    this.logger.log(
      `[MOCK PUSH] to=${input.to} title="${input.title}" body="${input.body}" id=${messageId}`,
    );
    return Promise.resolve({ provider: 'mock', messageId });
  }
}
