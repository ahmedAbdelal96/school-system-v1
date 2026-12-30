import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../auth/decorators';
import { SubscriptionService } from './subscription.service';
import { SystemHealthService } from './system-health.service';
import {
  ActivateSubscriptionDto,
  AssignSubscriptionDto,
  ExtendTrialDto,
  PlanDto,
  UpdatePlanDto,
} from './platform-ops.dto';

const PLATFORM_ROLES = ['Superadmin', 'ITSupport'];

/**
 * Platform selling & operations — for the platform owner only.
 * A school admin can read only their own subscription status.
 */
@ApiTags('Platform Operations')
@ApiBearerAuth()
@Controller('platform')
export class PlatformOpsController {
  constructor(
    private readonly subscriptions: SubscriptionService,
    private readonly health: SystemHealthService,
  ) {}

  @Get('overview')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  overview() {
    return this.subscriptions.overview();
  }

  @Get('plans')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  listPlans() {
    return this.subscriptions.listPlans();
  }

  @Post('plans/seed-suggested')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  seedSuggestedPlans(@CurrentUser() user: any) {
    return this.subscriptions.seedSuggestedPlans(user?.id);
  }

  @Post('plans')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  createPlan(@Body() dto: PlanDto, @CurrentUser() user: any) {
    return this.subscriptions.createPlan(dto, user?.id);
  }

  @Patch('plans/:id')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  updatePlan(@Param('id') id: string, @Body() dto: UpdatePlanDto, @CurrentUser() user: any) {
    return this.subscriptions.updatePlan(id, dto, user?.id);
  }

  @Post('schools/:schoolId/subscription')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  assign(
    @Param('schoolId') schoolId: string,
    @Body() dto: AssignSubscriptionDto,
    @CurrentUser() user: any,
  ) {
    return this.subscriptions.assign(schoolId, dto, user?.id);
  }

  @Post('schools/:schoolId/subscription/extend-trial')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  extendTrial(
    @Param('schoolId') schoolId: string,
    @Body() dto: ExtendTrialDto,
    @CurrentUser() user: any,
  ) {
    return this.subscriptions.extendTrial(schoolId, dto.days, user?.id);
  }

  @Post('schools/:schoolId/subscription/activate')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  activate(
    @Param('schoolId') schoolId: string,
    @Body() dto: ActivateSubscriptionDto,
    @CurrentUser() user: any,
  ) {
    return this.subscriptions.activate(schoolId, dto.periodMonths ?? 12, user?.id);
  }

  @Post('schools/:schoolId/subscription/cancel')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  cancel(@Param('schoolId') schoolId: string, @CurrentUser() user: any) {
    return this.subscriptions.cancel(schoolId, user?.id);
  }

  @Get('health')
  @Auth({ roles: PLATFORM_ROLES, schoolScoped: false })
  deepHealth() {
    return this.health.deep();
  }

  @Get('capabilities')
  @Auth({ roles: [...PLATFORM_ROLES, 'Admin', 'Manager'], schoolScoped: false })
  capabilities() {
    return this.health.capabilities();
  }

  /** The school's own subscription, limits and usage (banner + settings). */
  @Get('my-subscription')
  @Auth({
    roles: ['Admin', 'Manager', 'ITSchool', 'Accountant', 'Auditor'],
    requireSchoolAccess: true,
  })
  mySubscription(@CurrentSchool() schoolId: string) {
    return this.subscriptions.schoolStatus(schoolId);
  }
}

/** Shallow public probe for load balancers/uptime checks. */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: SystemHealthService) {}

  @Get()
  shallow() {
    return this.health.shallow();
  }
}
