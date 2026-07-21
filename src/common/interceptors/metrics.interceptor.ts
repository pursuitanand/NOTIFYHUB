import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import { Histogram } from 'prom-client';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { HTTP_REQUEST_DURATION } from '../../metrics/metrics.module';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(
    @InjectMetric(HTTP_REQUEST_DURATION)
    private readonly httpRequestDuration: Histogram<string>,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const routeInfo = request.route as { path?: string } | undefined;
    const routePath: string | undefined = routeInfo?.path;
    const stopTimer = this.httpRequestDuration.startTimer({
      method: request.method,
      route: routePath ?? request.url,
    });

    return next.handle().pipe(
      tap({
        next: () => stopTimer({ status_code: response.statusCode }),
        error: () => stopTimer({ status_code: response.statusCode || 500 }),
      }),
    );
  }
}
