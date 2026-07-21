import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'NotifyHub API — see /api/docs for interactive documentation.';
  }
}
