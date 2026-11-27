import { INestApplication, Logger } from '@nestjs/common';
import { formatLog } from '../../shared/logging/format-log';
import { HealthService } from './health.service';

export async function logStartupHealth(app: INestApplication): Promise<void> {
  const logger = new Logger('Health');
  const { status, checks } = await app.get(HealthService).checkReadiness();
  const line = formatLog('health_status', { status, ...checks });

  if (status === 'ok') logger.log(line);
  else logger.warn(line);
}
