/**
 * Vercel Serverless Function Entry Point for NestJS Backend
 * 
 * This file acts as the adapter between Vercel Functions and the NestJS application.
 * It imports the compiled NestJS app module and bootstraps it for serverless execution.
 */

const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const helmet = require('helmet');

let cachedApp = null;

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
async function bootstrap() {
  if (cachedApp) {
    return cachedApp;
  }

  try {
    // Import AppModule from compiled backend
    // Path is relative to project root on Vercel
    const { AppModule } = require('../backend/dist/app.module');

    const app = await NestFactory.create(AppModule, {
      logger: ['error', 'warn', 'log'],
      bodyParser: false, // We'll configure this manually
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

    // CORS configuration
    const frontendUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://ak-kagaz.vercel.app';
    
    app.enableCors({
      origin: (origin, callback) => {
        // Allow no origin (webhooks, Postman, same-origin)
        if (!origin) return callback(null, true);
        
        // Allow Vercel domains
        if (origin.includes('ak-kagaz') && origin.includes('vercel.app')) {
          return callback(null, true);
        }
        
        // Allow Finik webhooks
        if (origin.includes('finik') || origin.includes('averspay')) {
          return callback(null, true);
        }
        
        // Allow frontend
        if (origin === frontendUrl) {
          return callback(null, true);
        }
        
        callback(null, true); // Allow all for now to debug
      },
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

/**
 * Vercel serverless function handler
 */
module.exports = async (req, res) => {
  try {
    const app = await bootstrap();
    const httpAdapter = app.getHttpAdapter();
    const instance = httpAdapter.getInstance();

    // Forward request to NestJS
    return instance(req, res);
  } catch (error) {
    console.error('❌ Error handling request:', error);
    res.status(500).json({
      statusCode: 500,
      message: 'Internal server error',
      error: error.message,
    });
  }
};
