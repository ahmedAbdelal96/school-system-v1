import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CafeteriaStatus } from '@prisma/client';

export class CafeteriaItemEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  nameAr?: string | null;

  @ApiProperty()
  price!: number;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional({ nullable: true })
  category?: string | null;

  @ApiPropertyOptional({ nullable: true })
  stock?: number | null;

  @ApiProperty({ enum: CafeteriaStatus })
  status!: CafeteriaStatus;

  @ApiPropertyOptional({ nullable: true })
  imageUrl?: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

