import { Module } from '@nestjs/common';
import { PushService } from './push.service';
import { MockPushProvider } from './providers/mock-push.provider';
import { PUSH_PROVIDER } from './push-provider.interface';

@Module({
  providers: [
    PushService,
    {
      provide: PUSH_PROVIDER,
      useClass: MockPushProvider,
    },
  ],
  exports: [PushService],
})
export class PushModule {}
