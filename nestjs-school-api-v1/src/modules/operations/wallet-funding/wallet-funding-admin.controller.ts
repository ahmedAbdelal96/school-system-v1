import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ForbiddenException } from '@nestjs/common';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { ReviewWalletTopUpDto } from './dto/review-wallet-top-up.dto';
import {
  AdminListWalletGatewayTransactionsQueryDto,
  AdminListWalletTopUpIntentsQueryDto,
  AdminListWalletWebhookLogsQueryDto,
} from './dto';
import {
  WalletFundingGatewayTransactionPageEntity,
  WalletFundingReconciliationSummaryEntity,
  WalletFundingTopUpIntentPageEntity,
  WalletFundingWebhookLogPageEntity,
  WalletTopUpIntentEntity,
} from './entities';
import { WalletFundingService } from './wallet-funding.service';

@ApiTags('Wallet Funding Admin')
@ApiBearerAuth()
@Controller('wallet-funding/admin')
@Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'], requireSchoolAccess: true })
export class WalletFundingAdminController {
  constructor(private readonly walletFundingService: WalletFundingService) {}

  @Post('top-up-intents/:id/settle')
  @Auth({ roles: ['Admin', 'Accountant'], requireSchoolAccess: true })
  settleTopUpIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ) {
    if (!userId) throw new ForbiddenException('Authenticated user is required');
    return this.walletFundingService.settleFromVerifiedWebhook(this.requireSchoolId(schoolId), userId, intentId);
  }

  @Post('top-up-intents/:id/review')
  @ApiOperation({ summary: 'Record a review note without confirming payment' })
  reviewTopUpIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @Body() body: ReviewWalletTopUpDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ) {
    if (!userId) throw new ForbiddenException('Authenticated user is required');
    return this.walletFundingService.recordPendingReview(this.requireSchoolId(schoolId), userId, intentId, body.note);
  }

  @Get('top-up-intents')
  @ApiOperation({ summary: 'List wallet top-up intents for the current school' })
  @ApiResponse({ status: 200, type: WalletFundingTopUpIntentPageEntity })
  listTopUpIntents(
    @Query() query: AdminListWalletTopUpIntentsQueryDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<WalletFundingTopUpIntentPageEntity> {
    return this.walletFundingService.adminListTopUpIntents(this.requireSchoolId(schoolId), query);
  }

  @Get('top-up-intents/:id')
  @ApiOperation({ summary: 'Get a wallet top-up intent by id for the current school' })
  @ApiResponse({ status: 200, type: WalletTopUpIntentEntity })
  getTopUpIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<WalletTopUpIntentEntity> {
    return this.walletFundingService.adminGetTopUpIntent(this.requireSchoolId(schoolId), intentId);
  }

  @Get('gateway-transactions')
  @ApiOperation({ summary: 'List wallet gateway transactions for the current school' })
  @ApiResponse({ status: 200, type: WalletFundingGatewayTransactionPageEntity })
  listGatewayTransactions(
    @Query() query: AdminListWalletGatewayTransactionsQueryDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<WalletFundingGatewayTransactionPageEntity> {
    return this.walletFundingService.adminListGatewayTransactions(this.requireSchoolId(schoolId), query);
  }

  @Get('webhook-logs')
  @ApiOperation({ summary: 'List wallet funding webhook logs for the current school' })
  @ApiResponse({ status: 200, type: WalletFundingWebhookLogPageEntity })
  listWebhookLogs(
    @Query() query: AdminListWalletWebhookLogsQueryDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<WalletFundingWebhookLogPageEntity> {
    return this.walletFundingService.adminListWebhookLogs(this.requireSchoolId(schoolId), query);
  }

  @Get('reconciliation-summary')
  @ApiOperation({ summary: 'Get wallet funding reconciliation summary for the current school' })
  @ApiResponse({ status: 200, type: WalletFundingReconciliationSummaryEntity })
  getReconciliationSummary(
    @CurrentSchool() schoolId?: string | null,
  ): Promise<WalletFundingReconciliationSummaryEntity> {
    return this.walletFundingService.getAdminReconciliationSummary(this.requireSchoolId(schoolId));
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
