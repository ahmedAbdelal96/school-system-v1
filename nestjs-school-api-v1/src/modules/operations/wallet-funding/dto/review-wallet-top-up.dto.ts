import { IsString, MaxLength, MinLength } from 'class-validator';

export class ReviewWalletTopUpDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  note!: string;
}
