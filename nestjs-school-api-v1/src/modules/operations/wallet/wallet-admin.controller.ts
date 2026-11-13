import { Controller, ForbiddenException, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { WalletProvisionMissingWalletsResponseEntity } from './entities';
import { WalletService } from './wallet.service';

@ApiTags('Wallet Admin')
@ApiBearerAuth()
@Controller('wallet/admin')
@Auth({
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
  requireSchoolAccess: true,
})
export class WalletAdminController {
  constructor(private readonly walletService: WalletService) {}

  @Post('provision-missing-wallets')
  @ApiOperation({ summary: 'Provision missing wallets for all active students in the current school' })
  @ApiResponse({ status: 201, type: WalletProvisionMissingWalletsResponseEntity })
  async provisionMissingWallets(
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
    @Req() req?: any,
  ): Promise<WalletProvisionMissingWalletsResponseEntity> {
    const scopedSchoolId = this.requireSchoolId(schoolId);
    const createdBy = userId || req?.user?.sub || req?.user?.id || undefined;
    return this.walletService.provisionMissingWalletsForSchool(scopedSchoolId, createdBy);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
