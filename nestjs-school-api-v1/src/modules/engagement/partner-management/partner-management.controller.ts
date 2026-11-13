import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { PartnerManagementService } from './partner-management.service';
import {
  CreateOfferDto,
  CreatePartnerDto,
  RedemptionDto,
  ReverseRedemptionDto,
  SettlementCalculationDto,
  SettlementPaymentDto,
  SettlementReversalDto,
  TransitionPartnerDto,
  UpdateOfferDto,
  UpdatePartnerDto,
  LinkPartnerAccountDto,
} from './dto/partner-management.dto';

@ApiTags('Partner Management')
@ApiBearerAuth()
@Controller()
export class PartnerManagementController {
  constructor(private readonly service: PartnerManagementService) {}

  @Get('partners') @Auth({ permissions: ['partners:view'], requireSchoolAccess: true }) list(
    @CurrentSchool() schoolId: string,
    @Query('search') search?: string,
  ) {
    return this.service.listPartners(schoolId, search);
  }
  @Post('partners') @Auth({ permissions: ['partners:create'], requireSchoolAccess: true }) create(
    @Body() dto: CreatePartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.createPartner(dto, schoolId, user);
  }
  @Post('partners/:id/account')
  @Auth({ permissions: ['partners:manage'], requireSchoolAccess: true })
  linkAccount(
    @Param('id') id: string,
    @Body() dto: LinkPartnerAccountDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.linkPartnerAccount(id, dto.userId, schoolId, user);
  }
  @Get('partners/:id') @Auth({ permissions: ['partners:view'], requireSchoolAccess: true }) get(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.getPartner(id, schoolId);
  }
  @Patch('partners/:id')
  @Auth({ permissions: ['partners:manage'], requireSchoolAccess: true })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.updatePartner(id, dto, schoolId, user);
  }
  @Post('partners/:id/submit')
  @Auth({ permissions: ['partners:manage'], requireSchoolAccess: true })
  submit(
    @Param('id') id: string,
    @Body() dto: TransitionPartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionPartner(id, 'SUBMITTED', dto, schoolId, user);
  }
  @Post('partners/:id/approve')
  @Auth({ permissions: ['partners:approve'], requireSchoolAccess: true })
  approve(
    @Param('id') id: string,
    @Body() dto: TransitionPartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionPartner(id, 'APPROVED', dto, schoolId, user);
  }
  @Post('partners/:id/activate')
  @Auth({ permissions: ['partners:manage'], requireSchoolAccess: true })
  activate(
    @Param('id') id: string,
    @Body() dto: TransitionPartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionPartner(id, 'ACTIVATED', dto, schoolId, user);
  }
  @Post('partners/:id/suspend')
  @Auth({ permissions: ['partners:manage'], requireSchoolAccess: true })
  suspend(
    @Param('id') id: string,
    @Body() dto: TransitionPartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionPartner(id, 'SUSPENDED', dto, schoolId, user);
  }
  @Post('partners/:id/close')
  @Auth({ permissions: ['partners:manage'], requireSchoolAccess: true })
  close(
    @Param('id') id: string,
    @Body() dto: TransitionPartnerDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionPartner(id, 'CLOSED', dto, schoolId, user);
  }
  @Get('partners/:id/history')
  @Auth({ permissions: ['partners:history:view'], requireSchoolAccess: true })
  history(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.history(id, schoolId);
  }
  @Get('partners/:id/documents')
  @Auth({ permissions: ['partners:documents:view'], requireSchoolAccess: true })
  documents(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.documents(id, schoolId);
  }
  @Post('partners/:id/documents')
  @Auth({ permissions: ['partners:documents:manage'], requireSchoolAccess: true })
  addDocument(
    @Param('id') id: string,
    @Body() body: { uploadId: string; documentType: string },
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.addDocument(id, body, schoolId, user);
  }
  @Delete('partners/:id/documents/:documentId')
  @Auth({ permissions: ['partners:documents:manage'], requireSchoolAccess: true })
  removeDocument(
    @Param('id') id: string,
    @Param('documentId') documentId: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.removeDocument(id, documentId, schoolId, user);
  }

  @Get('partners/:id/offers')
  @Auth({ permissions: ['partners:offers:view'], requireSchoolAccess: true })
  offers(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.listOffers(id, schoolId);
  }
  @Post('partners/:id/offers')
  @Auth({ permissions: ['partners:offers:manage'], requireSchoolAccess: true })
  createOffer(
    @Param('id') id: string,
    @Body() dto: CreateOfferDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.createOffer(id, dto, schoolId, user);
  }
  @Get('partner-offers/:id')
  @Auth({ permissions: ['partners:offers:view'], requireSchoolAccess: true })
  getOffer(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.getOffer(id, schoolId);
  }
  @Patch('partner-offers/:id')
  @Auth({ permissions: ['partners:offers:manage'], requireSchoolAccess: true })
  updateOffer(
    @Param('id') id: string,
    @Body() dto: UpdateOfferDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.updateOffer(id, dto, schoolId, user);
  }
  @Post('partner-offers/:id/submit')
  @Auth({ permissions: ['partners:offers:manage'], requireSchoolAccess: true })
  submitOffer(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionOffer(id, 'PENDING_APPROVAL', schoolId, user);
  }
  @Post('partner-offers/:id/approve')
  @Auth({ permissions: ['partners:offers:approve'], requireSchoolAccess: true })
  approveOffer(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionOffer(id, 'APPROVED', schoolId, user);
  }
  @Post('partner-offers/:id/activate')
  @Auth({ permissions: ['partners:offers:manage'], requireSchoolAccess: true })
  activateOffer(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionOffer(id, 'ACTIVE', schoolId, user);
  }
  @Post('partner-offers/:id/suspend')
  @Auth({ permissions: ['partners:offers:manage'], requireSchoolAccess: true })
  suspendOffer(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.transitionOffer(id, 'SUSPENDED', schoolId, user);
  }
  @Get('offers/available')
  @Auth({ permissions: ['partners:offers:view'], requireSchoolAccess: true })
  available(@CurrentSchool() schoolId: string) {
    return this.service.availableOffers(schoolId);
  }

  @Post('partner-offers/:id/redemptions/validate')
  @Auth({ permissions: ['partners:redemptions:validate'], requireSchoolAccess: true })
  validate(
    @Param('id') id: string,
    @Body() dto: RedemptionDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.validateRedemption(id, dto, schoolId, user);
  }
  @Post('partner-offers/:id/redemptions')
  @Auth({ permissions: ['partners:redemptions:validate'], requireSchoolAccess: true })
  redeem(
    @Param('id') id: string,
    @Body() dto: RedemptionDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.redeem(id, dto, schoolId, user);
  }
  @Get('partner-redemptions')
  @Auth({ permissions: ['partners:redemptions:view'], requireSchoolAccess: true })
  redemptions(@CurrentSchool() schoolId: string) {
    return this.service.listRedemptions(schoolId);
  }
  @Get('partner-redemptions/:id')
  @Auth({ permissions: ['partners:redemptions:view'], requireSchoolAccess: true })
  redemption(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.getRedemption(id, schoolId);
  }
  @Post('partner-redemptions/:id/reverse')
  @Auth({ permissions: ['partners:redemptions:reverse'], requireSchoolAccess: true })
  reverse(
    @Param('id') id: string,
    @Body() dto: ReverseRedemptionDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.reverseRedemption(id, dto, schoolId, user);
  }

  @Get('partner-settlements')
  @Auth({ permissions: ['partners:settlements:view'], requireSchoolAccess: true })
  settlements(@CurrentSchool() schoolId: string) {
    return this.service.listSettlements(schoolId);
  }
  @Post('partner-settlements/calculate')
  @Auth({ permissions: ['partners:settlements:calculate'], requireSchoolAccess: true })
  calculate(
    @Body() dto: SettlementCalculationDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.calculateSettlement(dto, schoolId, user);
  }
  @Get('partner-settlements/:id')
  @Auth({ permissions: ['partners:settlements:view'], requireSchoolAccess: true })
  settlement(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.getSettlement(id, schoolId);
  }
  @Post('partner-settlements/:id/approve')
  @Auth({ permissions: ['partners:settlements:approve'], requireSchoolAccess: true })
  approveSettlement(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.approveSettlement(id, schoolId, user);
  }
  @Post('partner-settlements/:id/pay')
  @Auth({ permissions: ['partners:settlements:pay'], requireSchoolAccess: true })
  paySettlement(
    @Param('id') id: string,
    @Body() dto: SettlementPaymentDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.paySettlement(id, dto, schoolId, user);
  }
  @Post('partner-settlements/:id/reverse')
  @Auth({ permissions: ['partners:settlements:reverse'], requireSchoolAccess: true })
  reverseSettlement(
    @Param('id') id: string,
    @Body() dto: SettlementReversalDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.service.reverseSettlement(id, dto, schoolId, user);
  }
}
