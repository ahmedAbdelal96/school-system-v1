import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, MaxLength, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateBookDto {
  @ApiProperty({
    description: 'عنوان الكتاب',
    example: "Harry Potter and the Philosopher's Stone",
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty({ message: 'Book title is required' })
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  title: string;

  @ApiPropertyOptional({
    description: 'عنوان الكتاب بالعربية',
    example: 'هاري بوتر وحجر الفيلسوف',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'اسم المؤلف',
    example: 'J.K. Rowling',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  author?: string;

  @ApiPropertyOptional({
    description: 'اسم المؤلف بالعربية',
    example: 'جي كي رولينغ',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  authorAr?: string;

  @ApiProperty({
    description: 'رقم ISBN الفريد للكتاب',
    example: '978-0-7475-3269-9',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty({ message: 'ISBN is required' })
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  isbn: string;

  @ApiPropertyOptional({
    description: 'هل الكتاب متاح للاستعارة',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  available?: boolean = true;
}

export class UpdateBookDto {
  @ApiPropertyOptional({
    description: 'عنوان الكتاب',
    example: "Harry Potter and the Philosopher's Stone",
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  title?: string;

  @ApiPropertyOptional({
    description: 'عنوان الكتاب بالعربية',
    example: 'هاري بوتر وحجر الفيلسوف',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'اسم المؤلف',
    example: 'J.K. Rowling',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  author?: string;

  @ApiPropertyOptional({
    description: 'اسم المؤلف بالعربية',
    example: 'جي كي رولينغ',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) => value?.trim())
  authorAr?: string;

  @ApiPropertyOptional({
    description: 'رقم ISBN',
    example: '978-0-7475-3269-9',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  isbn?: string;

  @ApiPropertyOptional({
    description: 'هل الكتاب متاح للاستعارة',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  available?: boolean;
}

export class UpdateBookStatusDto {
  @ApiProperty({
    description: 'حالة توفر الكتاب',
    example: true,
  })
  @IsBoolean()
  available: boolean;
}
