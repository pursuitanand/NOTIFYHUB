import { Module } from '@nestjs/common';
import {
  PrometheusModule,
  getToken,
  makeCounterProvider,
  makeHistogramProvider,
} from '@willsoto/nestjs-prometheus';

export const HTTP_REQUEST_DURATION = 'http_request_duration_seconds';
export const NOTIFICATIONS_SENT_TOTAL = 'notifications_sent_total';
export const NOTIFICATIONS_FAILED_TOTAL = 'notifications_failed_total';

@Module({
  imports: [
    PrometheusModule.register({
      path: '/metrics',
      defaultMetrics: { enabled: true },
    }),
  ],
  providers: [
    makeHistogramProvider({
      name: HTTP_REQUEST_DURATION,
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
    }),
    makeCounterProvider({
      name: NOTIFICATIONS_SENT_TOTAL,
      help: 'Total notifications successfully dispatched, by channel',
      labelNames: ['channel'],
    }),
    makeCounterProvider({
      name: NOTIFICATIONS_FAILED_TOTAL,
      help: 'Total notifications that failed to dispatch, by channel',
      labelNames: ['channel'],
    }),
  ],
  exports: [
    PrometheusModule,
    getToken(HTTP_REQUEST_DURATION),
    getToken(NOTIFICATIONS_SENT_TOTAL),
    getToken(NOTIFICATIONS_FAILED_TOTAL),
  ],
})
export class MetricsModule {}
