import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ParentWalletSummaryEntity {
  @ApiProperty()
  studentId!: string;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiProperty({ example: 'EGP' })
  currency!: string;

  @ApiProperty({ example: '125.00' })
  balance!: string;

  @ApiProperty({ example: 4 })
  totalTransactions!: number;
}
