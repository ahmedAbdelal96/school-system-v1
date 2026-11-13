import { Controller, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, Public } from '../../platform/auth/decorators';
import { WalletTopUpWebhookResponseEntity } from './entities';
import { WalletFundingService } from './wallet-funding.service';

@ApiTags('Wallet Funding Webhooks')
@Controller('webhooks/paymob')
export class WalletFundingWebhooksController {
  constructor(private readonly walletFundingService: WalletFundingService) {}

  @Post('wallet-topups')
  @Public()
  @Auth({ roles: [], schoolScoped: false })
  @ApiOperation({ summary: 'Paymob webhook for wallet top-up confirmation' })
  @ApiResponse({ status: 200, type: WalletTopUpWebhookResponseEntity })
  handlePaymobWalletTopUpWebhook(
    @Req() req: any,
  ): Promise<WalletTopUpWebhookResponseEntity> {
    return this.walletFundingService.handlePaymobWalletTopUpWebhook({
      body: req.body ?? {},
      headers: req.headers ?? {},
      query: req.query ?? {},
    });
  }
}
