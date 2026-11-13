import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WalletEntity {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ nullable: true })
  schoolId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentId?: string | null;

  @ApiProperty()
  balance!: number;

  @ApiProperty({ description: 'Backend-resolved school currency' })
  currency!: string;

  @ApiProperty()
  isFrozen!: boolean;

  @ApiPropertyOptional({ nullable: true })
  frozenAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  frozenReason?: string | null;

  @ApiPropertyOptional({ nullable: true })
  createdAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  updatedAt?: string | null;
}
