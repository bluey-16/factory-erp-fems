import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { HealthReport, HealthService } from './health.service';

/**
 * Health probes. `GET /api/v1/health` is the versioned API endpoint;
 * `GET /healthz` is the conventional alias excluded from the global prefix
 * (BACKEND_PLAN_REVIEW.md §7.1 B0 DoD). Both are public: probes must work
 * without credentials. Returns 200 when healthy, 503 when degraded — the
 * status is set explicitly on the passthrough response so no metadata can
 * override the degraded code.
 */
@Controller()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get('health')
  getHealth(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    return this.respond(res);
  }

  @Public()
  @Get('healthz')
  getHealthz(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    return this.respond(res);
  }

  private async respond(res: Response): Promise<HealthReport> {
    const report = await this.healthService.getReport();
    res.status(report.status === 'ok' ? 200 : 503);
    return report;
  }
}
