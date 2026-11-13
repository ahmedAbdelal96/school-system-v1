import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { SchemaManagerService } from './schema-manager.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { TenantAuthorizationService } from '../../common/tenant/tenant-authorization.service';

/**
 * PrismaModule
 * - Module عام متاح في كل التطبيق (@Global)
 * - يوفر PrismaService للتعامل مع public schema
 * - يوفر SchemaManagerService لإدارة schemas المدارس
 */
@Global()
@Module({
  providers: [
    PrismaService,
    SchemaManagerService,
    TenantContextService,
    TenantAuthorizationService,
  ],
  exports: [PrismaService, SchemaManagerService, TenantContextService, TenantAuthorizationService],
})
export class PrismaModule {}
