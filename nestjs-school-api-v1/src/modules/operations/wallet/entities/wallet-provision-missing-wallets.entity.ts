import { ApiProperty } from '@nestjs/swagger';

export class WalletProvisionMissingWalletsResponseEntity {
  @ApiProperty()
  createdCount!: number;

  @ApiProperty()
  skippedCount!: number;

  @ApiProperty()
  failedCount!: number;
}
