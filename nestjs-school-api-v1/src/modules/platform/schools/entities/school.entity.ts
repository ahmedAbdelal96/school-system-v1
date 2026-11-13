import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SchoolStatus, SchoolType } from '@prisma/client';

/**
 * School Entity - Represents school data for the API Response
 */
export class SchoolEntity {
  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'School name in English',
    example: 'International School of Cairo',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'School name in Arabic',
    example: 'المدرسة الدولية بالقاهرة',
  })
  nameAr?: string | null;

  @ApiPropertyOptional({
    description: 'School type',
    enum: SchoolType,
    example: SchoolType.Private,
  })
  type?: SchoolType | null;

  @ApiPropertyOptional({
    description: 'Address',
    example: '123 Nile St, Cairo, Egypt',
  })
  address?: string | null;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+20212345678',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Country code for phone',
    example: '+966',
  })
  countryCode?: string | null;

  @ApiPropertyOptional({
    description: 'Email',
    example: 'info@iscairo.edu.eg',
  })
  email?: string | null;

  @ApiPropertyOptional({
    description: 'Website',
    example: 'https://iscairo.edu.eg',
  })
  website?: string | null;

  @ApiPropertyOptional({
    description: 'School logo URL',
    example: 'http://localhost:8000/uploads/schools/logo/logo-uuid-456.png',
  })
  logo?: string | null;

  @ApiProperty({
    description: 'Currency code (ISO 4217)',
    example: 'SAR',
    default: 'SAR',
  })
  currency: string;

  @ApiProperty({
    description: 'Whether financial activity has permanently locked the school currency',
    example: false,
  })
  currencyLocked?: boolean;

  @ApiPropertyOptional({
    description: 'School status',
    enum: SchoolStatus,
    example: SchoolStatus.Active,
  })
  status?: SchoolStatus | null;

  @ApiProperty({
    description: 'Soft delete flag',
    example: false,
  })
  isDeleted: boolean;

  @ApiPropertyOptional({
    description: 'Deletion timestamp',
    example: '2024-01-01T00:00:00.000Z',
  })
  deletedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'ID of user who deleted this school',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  deletedBy?: string | null;

  @ApiProperty({
    description: 'Creation date',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt: Date | null;

  @ApiProperty({
    description: 'Last update date',
    example: '2024-01-01T00:00:00.000Z',
  })
  updatedAt: Date | null;

  constructor(partial: Partial<SchoolEntity>) {
    Object.assign(this, partial);
  }
}
