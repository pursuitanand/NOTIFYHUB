import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { NotificationChannel } from '../../common/enums/notification.enum';

export class CreateNotificationDto {
  @ApiPropertyOptional({
    description:
      'Recipient user id. Defaults to the authenticated caller if omitted.',
  })
  @IsOptional()
  @IsUUID()
  recipientId?: string;

  @ApiProperty({ enum: NotificationChannel })
  @IsEnum(NotificationChannel)
  channel: NotificationChannel;

  @ApiProperty({ example: 'Your order has shipped' })
  @IsString()
  subject: string;

  @ApiProperty({
    example: 'Order #1234 is on its way and will arrive in 2-3 days.',
  })
  @IsString()
  body: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'ISO 8601 timestamp. If in the future, the scheduler dispatches it later.',
    example: '2026-08-01T09:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  scheduledFor?: string;
}
