import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ForbiddenException } from '@nestjs/common';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { CreateWalletTopUpIntentDto } from './dto';
import { ParentWalletSummaryEntity, WalletTopUpIntentEntity, WalletTopUpPaymentEntity } from './entities';
import { WalletFundingService } from './wallet-funding.service';

@ApiTags('Wallet Funding')
@ApiBearerAuth()
@Controller('wallet')
@Auth({ roles: ['PARENT'], requireSchoolAccess: true })
export class WalletFundingController {
  constructor(private readonly walletFundingService: WalletFundingService) {}

  @Get('students/:studentId/summary')
  @ApiOperation({ summary: 'Get the linked child wallet balance and school currency' })
  @ApiResponse({ status: 200, type: ParentWalletSummaryEntity })
  getParentWalletSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<ParentWalletSummaryEntity> {
    return this.walletFundingService.getParentWalletSummary(
      this.requireSchoolId(schoolId),
      this.requireUserId(userId),
      studentId,
    );
  }

  @Post('top-up-intents')
  @ApiOperation({ summary: 'Create a wallet top-up intent for a linked child' })
  @ApiResponse({ status: 201, type: WalletTopUpIntentEntity })
  createTopUpIntent(
    @Body() dto: CreateWalletTopUpIntentDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTopUpIntentEntity> {
    return this.walletFundingService.createTopUpIntent(this.requireSchoolId(schoolId), this.requireUserId(userId), dto);
  }

  @Get('top-up-intents')
  @ApiOperation({ summary: 'List wallet top-up intents for the current parent and school' })
  @ApiResponse({ status: 200, type: [WalletTopUpIntentEntity] })
  listTopUpIntents(
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTopUpIntentEntity[]> {
    return this.walletFundingService.listTopUpIntents(this.requireSchoolId(schoolId), this.requireUserId(userId));
  }

  @Get('top-up-intents/:id')
  @ApiOperation({ summary: 'Get a wallet top-up intent by id' })
  @ApiResponse({ status: 200, type: WalletTopUpIntentEntity })
  getTopUpIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTopUpIntentEntity> {
    return this.walletFundingService.getTopUpIntent(
      this.requireSchoolId(schoolId),
      this.requireUserId(userId),
      intentId,
    );
  }

  @Post('top-up-intents/:id/create-payment')
  @ApiOperation({ summary: 'Create a Paymob checkout for a wallet top-up intent' })
  @ApiResponse({ status: 201, type: WalletTopUpPaymentEntity })
  createTopUpPayment(
    @Param('id', ParseUUIDPipe) intentId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTopUpPaymentEntity> {
    return this.walletFundingService.createTopUpPayment(
      this.requireSchoolId(schoolId),
      this.requireUserId(userId),
      intentId,
    );
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }

  private requireUserId(userId?: string): string {
    if (!userId) {
      throw new ForbiddenException('Authenticated user is required');
    }

    return userId;
  }
}
