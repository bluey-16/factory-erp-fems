import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap/configure-app';
import { StructuredLogger } from './common/logger/structured-logger.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const logger = new StructuredLogger('bootstrap');

  app.useLogger(logger);
  configureApp(app);
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = config.get<number>('port', 3001);
  const environment = config.get<string>('env', 'development');
  const version = config.get<string>('version', '0.0.0');

  await app.listen(port);

  logger.log(
    { message: 'application_started', port, environment, version },
    'bootstrap',
  );
}

void bootstrap();
