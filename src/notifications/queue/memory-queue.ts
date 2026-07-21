import { Logger } from '@nestjs/common';

export interface JobHandler<T> {
  handle(data: T): Promise<void>;
}

/**
 * Minimal stand-in for a BullMQ `Queue` used when QUEUE_DRIVER=memory (no
 * Redis available). Runs the handler in-process on the next tick instead of
 * enqueuing to Redis - no persistence, retries, or backoff, but exercises
 * the same dispatch logic so notifications still transition to SENT/FAILED.
 */
export class MemoryQueue<T> {
  private readonly logger = new Logger(MemoryQueue.name);

  constructor(
    private readonly queueName: string,
    private readonly handler: JobHandler<T>,
  ) {}

  add(_name: string, data: T): Promise<void> {
    setImmediate(() => {
      this.handler.handle(data).catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Job on "${this.queueName}" failed: ${message}`);
      });
    });
    return Promise.resolve();
  }
}
