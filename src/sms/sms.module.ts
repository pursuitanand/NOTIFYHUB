import { Module } from '@nestjs/common';
import { SmsService } from './sms.service';
import { MockSmsProvider } from './providers/mock-sms.provider';
import { SMS_PROVIDER } from './sms-provider.interface';

@Module({
  providers: [
    SmsService,
    {
      provide: SMS_PROVIDER,
      // Only 'mock' ships today; set SMS_PROVIDER=twilio and swap this
      // factory to a TwilioSmsProvider once real credentials are available
      // (see README "Swapping in real providers").
      useClass: MockSmsProvider,
    },
  ],
  exports: [SmsService],
})
export class SmsModule {}
