import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import { ChannelModel, Channel } from 'amqplib';
import { WinstonLogger } from '../logging/winston.logger';

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private connection: ChannelModel;
  private channel: Channel;
  private readonly logger = new WinstonLogger();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const url = this.configService.get<string>('rabbitmq.url') || 'amqp://guest:guest@localhost:5672';
    
    try {
      this.connection = await amqp.connect(url);
      this.channel = await this.connection.createChannel();
      
      this.logger.log('Connected to RabbitMQ successfully', 'RabbitMQService');

      // 1. Declare Topic Exchange for platform events
      await this.channel.assertExchange('task_platform_events', 'topic', {
        durable: true,
      });

      // 2. Declare Dead Letter Queue (DLQ) for permanent failures
      await this.channel.assertQueue('task_platform_dlq_queue', {
        durable: true,
      });

      // 3. Declare Retry Queue with message TTL (5 seconds backoff)
      await this.channel.assertQueue('task_platform_retry_queue', {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': '',
          'x-dead-letter-routing-key': 'task_platform_queue',
          'x-message-ttl': 5000,
        },
      });

      // 4. Declare Main Queue mapping back to the Retry Queue on failure
      await this.channel.assertQueue('task_platform_queue', {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': '',
          'x-dead-letter-routing-key': 'task_platform_retry_queue',
        },
      });

      // 5. Bind Main Queue to Exchange for all routing keys (# wildcard)
      await this.channel.bindQueue('task_platform_queue', 'task_platform_events', '#');

      this.logger.log('RabbitMQ exchanges, queues, and DLQ topologies initialized', 'RabbitMQService');
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`RabbitMQ Initialization failed: ${errorMsg}`, undefined, 'RabbitMQService');
    }
  }

  async onModuleDestroy() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
    } catch (err) {
      this.logger.warn('Failed to close RabbitMQ connection cleanly', 'RabbitMQService');
    }
  }

  async publish(routingKey: string, payload: any): Promise<void> {
    try {
      if (!this.channel) {
        this.logger.warn('Cannot publish event. RabbitMQ channel is closed.', 'RabbitMQService');
        return;
      }
      const data = Buffer.from(JSON.stringify(payload));
      this.channel.publish('task_platform_events', routingKey, data, {
        persistent: true,
      });
      this.logger.log(`Published event: routingKey="${routingKey}"`, 'RabbitMQService');
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to publish event: ${errorMsg}`, undefined, 'RabbitMQService');
    }
  }

  async registerConsumer(
    queue: string,
    onMessage: (content: any, routingKey: string) => Promise<void>,
  ): Promise<void> {
    if (!this.channel) {
      this.logger.warn(`Cannot register consumer for queue "${queue}". Channel is closed.`, 'RabbitMQService');
      return;
    }
    
    await this.channel.consume(queue, async (msg) => {
      if (!msg) return;

      const routingKey = msg.fields.routingKey;
      const contentStr = msg.content.toString();
      let content: any;
      
      try {
        content = JSON.parse(contentStr);
      } catch (err) {
        this.logger.error(`Malformed event payload. Routing directly to DLQ. Payload: ${contentStr}`, undefined, 'RabbitMQService');
        await this.channel.sendToQueue('task_platform_dlq_queue', msg.content);
        this.channel.ack(msg);
        return;
      }

      // Check dead letter retry count (native x-death header)
      const xDeath = msg.properties.headers?.['x-death'];
      if (xDeath && xDeath[0] && xDeath[0].count >= 3) {
        this.logger.error(`Max retries exhausted for event. Moving to DLQ. Payload: ${contentStr}`, undefined, 'RabbitMQService');
        await this.channel.sendToQueue('task_platform_dlq_queue', msg.content, {
          headers: msg.properties.headers,
        });
        this.channel.ack(msg);
        return;
      }

      try {
        await onMessage(content, routingKey);
        this.channel.ack(msg);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Consumer handler failed for queue "${queue}": ${errorMsg}. Re-routing to retry queue.`, 'RabbitMQService');
        this.channel.nack(msg, false, false);
      }
    });
  }
}
