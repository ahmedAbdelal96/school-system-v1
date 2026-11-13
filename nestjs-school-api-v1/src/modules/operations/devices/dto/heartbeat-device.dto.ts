import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class HeartbeatDeviceDto {
  @ApiProperty({ example: 'gate-reader-01' })
  @IsString()
  @MaxLength(100)
  deviceUid!: string;

  @ApiProperty({ example: 'f8b7a7e3c6d2414da8f49f5dfe0e4a0c' })
  @IsString()
  @MaxLength(255)
  secret!: string;
}
