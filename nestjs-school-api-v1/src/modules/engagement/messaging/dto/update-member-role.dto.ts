import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateMemberRoleDto {
  @ApiProperty({
    description: 'Whether the member should be an admin',
    example: true,
  })
  @IsBoolean()
  isAdmin: boolean;
}
