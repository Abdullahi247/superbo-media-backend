import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/http-exception.filter';

function resolveCorsOrigin(): boolean | string[] {
  const fromEnv = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Explicit allow-all for demos / when FRONTEND_URL=* or CORS_ORIGIN=*
  if (
    process.env.CORS_ORIGIN === '*' ||
    fromEnv.includes('*')
  ) {
    return true;
  }

  const origins = [
    ...new Set([
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      ...fromEnv,
    ]),
  ];

  return origins;
}

async function bootstrap() {
  mkdirSync(join(__dirname, '..', 'data'), { recursive: true });

  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: resolveCorsOrigin(),
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const port = Number(process.env.PORT) || 3001;
  await app.listen(port);
  console.log(`Superbo API listening on http://localhost:${port}/api`);
}

bootstrap();
