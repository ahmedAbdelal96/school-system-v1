import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EmailDomainPolicy } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class UpdateEmailDomainPolicyDto {
  @ApiProperty({
    enum: EmailDomainPolicy,
    example: EmailDomainPolicy.STRICT_ALLOWED,
  })
  @IsEnum(EmailDomainPolicy)
  emailDomainPolicy: EmailDomainPolicy;

  @ApiPropertyOptional({
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  enforceForSchoolUsers?: boolean;
}

export class SchoolEmailDomainItemDto {
  @ApiProperty({
    example: 'example.edu.eg',
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase().replace(/^@+/, '') : value,
  )
  domain: string;

  @ApiPropertyOptional({ example: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class ReplaceSchoolEmailDomainsDto {
  @ApiProperty({
    type: [SchoolEmailDomainItemDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SchoolEmailDomainItemDto)
  domains: SchoolEmailDomainItemDto[];
}
