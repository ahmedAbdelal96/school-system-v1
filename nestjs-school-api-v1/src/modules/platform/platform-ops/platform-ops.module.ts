import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { SubscriptionService } from './subscription.service';
import { SystemHealthService } from './system-health.service';
import { HealthController, PlatformOpsController } from './platform-ops.controller';

/**
 * Platform selling & operations: plans/subscriptions, platform overview,
 * deep health and honest capability status. Global so limit checks can be
 * injected at student/user creation points without circular imports.
 */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [SubscriptionService, SystemHealthService],
  controllers: [PlatformOpsController, HealthController],
  exports: [SubscriptionService, SystemHealthService],
})
export class PlatformOpsModule {}
