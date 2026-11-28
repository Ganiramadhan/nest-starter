import {
  Controller,
  Get,
  HttpStatus,
  ServiceUnavailableException,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiEnvelope, ApiErrors } from '../../shared/http/api-docs.decorators';
import { Public } from '../../shared/http/auth.decorators';
import { ResponseMessage } from '../../shared/http/response-message.decorator';
import { HealthService } from './health.service';
import type { DependencyStatus } from './health.service';

class LivenessResponse {
  @ApiProperty({ enum: ['ok'] })
  status: 'ok';
}

class DependencyChecks {
  @ApiProperty({ enum: ['up'] })
  database: DependencyStatus;

  @ApiProperty({ enum: ['up', 'down'] })
  redis: DependencyStatus;
}

class ReadinessResponse {
  @ApiProperty({ enum: ['ok', 'degraded'] })
  status: 'ok' | 'degraded';

  @ApiProperty({ type: DependencyChecks })
  checks: DependencyChecks;
}

@ApiTags('Health')
@Public()
@SkipThrottle()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  @ResponseMessage('Service is alive')
  @ApiOperation({ summary: 'Liveness: the process can serve requests' })
  @ApiEnvelope(LivenessResponse)
  live(): LivenessResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  @ResponseMessage('Service is ready')
  @ApiOperation({ summary: 'Readiness: required dependencies respond' })
  @ApiEnvelope(ReadinessResponse, {
    description: 'Ready; status is degraded while Redis is down',
  })
  @ApiErrors(HttpStatus.SERVICE_UNAVAILABLE)
  async ready(): Promise<ReadinessResponse> {
    const report = await this.health.checkReadiness();
    if (report.status === 'unavailable') {
      throw new ServiceUnavailableException('Database is unavailable');
    }
    return { status: report.status, checks: report.checks };
  }
}
