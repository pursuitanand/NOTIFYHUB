import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  success: true;
  data: T;
}

const UNWRAPPED_PATHS = ['/health', '/metrics'];

/**
 * Wraps every successful JSON response body in a consistent `{ success, data }`
 * envelope. Skips /health and /metrics, whose consumers (k8s probes,
 * Prometheus) expect their own well-known response formats untouched.
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  Response<T> | T
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Response<T> | T> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    if (UNWRAPPED_PATHS.some((path) => request.url.startsWith(path))) {
      return next.handle();
    }

    return next.handle().pipe(map((data: T) => ({ success: true, data })));
  }
}
