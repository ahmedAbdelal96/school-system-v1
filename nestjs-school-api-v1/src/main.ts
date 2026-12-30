import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppLoggerService } from './logger/logger.service';
import { createRequestLoggerMiddleware } from './middleware/request-logger.middleware';

async function bootstrap() {
  // Create application with Express adapter (needed for static file serving)
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  // Use our custom logger
  const logger = app.get(AppLoggerService);
  logger.setContext('Bootstrap');
  app.useLogger(logger);

  // Get ConfigService for accessing environment variables
  const configService = app.get(ConfigService);

  // Apply request logging middleware
  app.use(createRequestLoggerMiddleware(logger));

  // ===============================================
  // SECURITY CONFIGURATION
  // ===============================================

  // Apply Helmet.js security headers
  const helmetConfig = configService.get('security.helmet');
  app.use(helmet(helmetConfig));
  logger.log('🛡️  Helmet.js security headers enabled');

  // Enable trust proxy (required for rate limiting behind proxies/load balancers)
  app.set('trust proxy', 1);
  logger.log('🔒 Trust proxy enabled');

  // Uploads are delivered only through the authenticated UploadsController.
  // Never mount the runtime storage directory as unrestricted static assets.
  logger.log('📁 Upload storage is protected by the UploadsController access policy');

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // إزالة الحقول الزيادة
      forbidNonWhitelisted: true, // رفض الطلبات بحقول غير معرّفة
      transform: true, // تحويل الأنواع تلقائياً
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Enable CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: true,
  });

  // Global prefix
  const apiPrefix = process.env.API_PREFIX || 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  // Swagger Documentation — never exposed in production unless explicitly
  // enabled with SWAGGER_ENABLED=true (the full API map must not be public).
  const swaggerEnabled =
    process.env.SWAGGER_ENABLED === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.SWAGGER_ENABLED !== 'false');

  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('Smart School Management System API')
      .setDescription(
        'Comprehensive API for managing schools, students, teachers, and all academic activities',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .addTag('Authentication', 'User authentication and authorization')
      .addTag('Schools', 'School management')
      .addTag('Users', 'User management')
      .addTag('Academic Years', 'Academic year management')
      .addTag('Students', 'Student management')
      .addTag('Teachers', 'Teacher management')
      .addTag('Classes', 'Class management')
      .addTag('Subjects', 'Subject management')
      .addTag('Grades', 'Grade management')
      .addTag('Attendance', 'Attendance tracking')
      .addTag('Uploads', 'File upload and management')
      .build();

    try {
      logger.log('Creating Swagger document...');
      const document = SwaggerModule.createDocument(app, config);
      logger.log('✅ Swagger document created successfully');

      SwaggerModule.setup('api/docs', app, document, {
        customSiteTitle: 'Smart School API',
        customfavIcon: 'https://avatars.githubusercontent.com/u/6936373?s=200&v=4',
      });

      // الطريقة الصحيحة لإرجاع JSON
      app.getHttpAdapter().get('/api-docs-json', (req: any, res: any) => {
        res.json(document);
      });
    } catch (error) {
      logger.error('❌ Failed to create Swagger document:', error);
      logger.error('Error details:', error.stack);
      logger.error('Error message:', error.message);

      // Try to get more details about which route is causing the issue
      if (error.stack) {
        logger.error('Full stack trace:', error.stack);
      }
      throw error;
    }
  } else {
    logger.log('📚 Swagger documentation disabled');
  }

  // Use parseInt and bind to 0.0.0.0 so the app is reachable inside containers.
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
  await app.listen(port, '0.0.0.0');

  logger.log('');
  logger.log('='.repeat(60));
  logger.log('🚀 APPLICATION STARTED SUCCESSFULLY');
  logger.log('='.repeat(60));
  logger.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.log(`🌐 Server: http://localhost:${port}`);
  if (swaggerEnabled) {
    logger.log(`📚 API Docs: http://localhost:${port}/api/docs`);
  }
  logger.log(`🔗 API Prefix: /${apiPrefix}`);
  logger.log(`🗄️  Prisma Studio: http://localhost:5555`);
  logger.log('');
  logger.log('🔒 SECURITY FEATURES ENABLED:');
  logger.log('   ✅ Helmet.js - Security headers');
  logger.log('   ✅ CORS - Cross-Origin Resource Sharing');
  logger.log('   ✅ Rate Limiting - DDoS protection');
  logger.log('   ✅ Input Validation - Sanitization & validation');
  logger.log('   ✅ JWT Authentication - Secure token-based auth');
  logger.log('   ✅ Audit Logging - Track all actions');
  logger.log('   ✅ 2FA Support - Two-Factor Authentication');
  logger.log('   ✅ Email Verification - Account verification');
  logger.log('   ✅ Data Encryption - Sensitive data protection');
  logger.log('='.repeat(60));
  logger.log('');
}

bootstrap().catch((err) => {
  console.error('❌ Failed to start application:', err);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});
