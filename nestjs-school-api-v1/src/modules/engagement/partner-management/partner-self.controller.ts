import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { PartnerSelfListQueryDto, PartnerSelfRedemptionDto } from './dto/partner-management.dto';
import { PartnerSelfService } from './partner-self.service';

@ApiTags('Partner Self-Service')
@ApiBearerAuth()
@Controller('partners/me')
@Auth({ roles: ['Partner'], personas: ['Partner'], requireSchoolAccess: true })
export class PartnerSelfController {
  constructor(private readonly service: PartnerSelfService) {}

  @Get()
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:view'],
    requireSchoolAccess: true,
  })
  profile(@CurrentUser() user: AuthUserContext, @CurrentSchool() schoolId: string) {
    return this.service.profile(user, schoolId);
  }

  @Get('dashboard')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:dashboard:view'],
    requireSchoolAccess: true,
  })
  dashboard(@CurrentUser() user: AuthUserContext, @CurrentSchool() schoolId: string) {
    return this.service.dashboard(user, schoolId);
  }

  @Get('offers')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:offers:view'],
    requireSchoolAccess: true,
  })
  offers(
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
    @Query() query: PartnerSelfListQueryDto,
  ) {
    return this.service.offers(user, schoolId, query);
  }

  @Get('offers/:offerId')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:offers:view'],
    requireSchoolAccess: true,
  })
  offer(
    @Param('offerId') offerId: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.offer(user, schoolId, offerId);
  }

  @Get('redemptions')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:redemptions:view'],
    requireSchoolAccess: true,
  })
  redemptions(
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
    @Query() query: PartnerSelfListQueryDto,
  ) {
    return this.service.redemptions(user, schoolId, query);
  }

  @Post('redemptions/validate')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:redemptions:validate'],
    requireSchoolAccess: true,
  })
  validate(
    @Body() dto: PartnerSelfRedemptionDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.validateRedemption(user, schoolId, dto);
  }

  @Post('redemptions')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:redemptions:validate'],
    requireSchoolAccess: true,
  })
  redeem(
    @Body() dto: PartnerSelfRedemptionDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.redeem(user, schoolId, dto);
  }

  @Get('settlements')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:settlements:view'],
    requireSchoolAccess: true,
  })
  settlements(
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
    @Query() query: PartnerSelfListQueryDto,
  ) {
    return this.service.settlements(user, schoolId, query);
  }

  @Get('settlements/:settlementId')
  @Auth({
    roles: ['Partner'],
    personas: ['Partner'],
    permissions: ['partners:self:settlements:view'],
    requireSchoolAccess: true,
  })
  settlement(
    @Param('settlementId') settlementId: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.settlement(user, schoolId, settlementId);
  }
}
