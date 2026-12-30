import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CafeteriaOrderItemInputDto } from './create-cafeteria-order.dto';

/**
 * Staff POS checkout. The terminal device is registered once (see
 * RegisterCafeteriaPosDeviceDto) and verified server-side against the
 * school; a sale never carries device credentials. The student is
 * identified either by a scanned NFC card UID or by a student picked
 * from the searchable combobox — exactly one of the two.
 */
export class PosCafeteriaCheckoutDto {
  @ApiPropertyOptional({ description: 'Student picked from search (combobox)' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'UID of the tapped NFC student card' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tagUid?: string;

  @ApiProperty({ type: [CafeteriaOrderItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CafeteriaOrderItemInputDto)
  items!: CafeteriaOrderItemInputDto[];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

/**
 * One-time registration of the cafeteria POS terminal. The server
 * generates the device secret and stores only its hash; the plaintext
 * secret is returned exactly once so the physical reader can be
 * configured, and is never typed again at sale time.
 */
export class RegisterCafeteriaPosDeviceDto {
  @ApiProperty({ example: 'cafeteria-pos-01' })
  @IsString()
  @MaxLength(100)
  deviceUid!: string;
}
