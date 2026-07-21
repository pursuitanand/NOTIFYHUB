import { Inject, Injectable } from '@nestjs/common';
import { PUSH_PROVIDER } from './push-provider.interface';
import type {
  PushProvider,
  SendPushInput,
  SendPushResult,
} from './push-provider.interface';

@Injectable()
export class PushService {
  constructor(@Inject(PUSH_PROVIDER) private readonly provider: PushProvider) {}

  send(input: SendPushInput): Promise<SendPushResult> {
    return this.provider.send(input);
  }
}
