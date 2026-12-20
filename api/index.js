/**
 * Vercel Serverless Function Entry Point for NestJS Backend
 * 
 * This file acts as the adapter between Vercel Functions and the NestJS application.
 * It imports the compiled NestJS app module and bootstraps it for serverless execution.
 */

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';

let cachedApp = null;
let bootstrapPromise = null;

// Vercel configuration for body size limit
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

/**
 * Bootstrap NestJS application with serverless-compatible configuration
 */
async function createApp() {
  if (cachedApp) {
    return cachedApp;
  }

  try {
    // Import AppModule from compiled backend
    // Path is relative to project root on Vercel
    const { AppModule } = await import('../backend/dist/app.module.js');

    const app = await NestFactory.create(AppModule, {
      logger: ['error', 'warn', 'log'],
    });

    // Trust proxy for Vercel
    app.getHttpAdapter().getInstance().set('trust proxy', true);

    // Global prefix for API routes
    app.setGlobalPrefix('api');

    // Security headers
    app.use(
      helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false,
        crossOriginResourcePolicy: { policy: 'cross-origin' },
      })
    );

    // CORS configuration - allow all for Vercel
    app.enableCors({
      origin: true, // Allow all origins
      credentials: true,
    });

    // Global validation
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      })
    );

    await app.init();
    
    cachedApp = app;
    console.log('✅ NestJS app initialized for Vercel');
    return app;
  } catch (error) {
    console.error('❌ Failed to bootstrap NestJS:', error);
    throw error;
  }
}

function bootstrap() {
  if (cachedApp) return Promise.resolve(cachedApp);
  if (!bootstrapPromise) {
    bootstrapPromise = createApp().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise;
}

/**
 * Vercel serverless function handler
 */
export default async function handler(req, res) {
  try {
    // Only identical, public storefront responses may be shared by the CDN.
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const publicPaths = new Set([
      '/api/categories', '/api/products', '/api/bundles',
      '/api/campaigns/active', '/api/promotions/active', '/api/reviews/approved',
      '/api/recommendations/popular', '/api/recommendations/trending',
    ]);
    if (req.method === 'GET' && publicPaths.has(pathname) &&
        !req.headers.authorization && !req.headers.cookie) {
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=120');
    }
    const app = await bootstrap();
    const httpAdapter = app.getHttpAdapter();
    const instance = httpAdapter.getInstance();

    // Forward request to NestJS
    return instance(req, res);
  } catch (error) {
    console.error('❌ Error handling request:', error);
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({
      statusCode: 500,
      message: 'Internal server error',
      error: error.message,
    });
  }
}
