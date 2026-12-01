import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { IsNotEmpty, IsString } from 'class-validator';
import type { Request } from 'express';
import { Public } from '../../src/common/decorators/public.decorator';

export class EchoDto {
  @IsString()
  @IsNotEmpty()
  name!: string;
}

type FixtureRequest = Request & { user?: Record<string, unknown> };

/**
 * Test-only controller (never compiled into dist/): exercises the global
 * pipeline — default-deny guard, DTO validation, error envelope — without
 * adding any business endpoint to the production source tree (B0 must ship
 * no business logic).
 */
@Controller('fixture')
export class PlatformFixtureController {
  // Deliberately NOT @Public(): proves default-deny (NFR-001).
  @Get('private-ping')
  privatePing(@Req() req: FixtureRequest): Record<string, unknown> {
    return { pong: true, sub: req.user?.sub ?? null };
  }

  @Public()
  @Post('echo')
  @HttpCode(HttpStatus.OK)
  echo(@Body() body: EchoDto): { received: EchoDto } {
    return { received: body };
  }

  @Public()
  @Get('conflict')
  conflict(): never {
    throw new ConflictException('duplicate fixture');
  }

  @Public()
  @Get('boom')
  boom(): never {
    throw new Error('intentional fixture failure');
  }
}
