import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleType, UserStatus } from '@prisma/client';

export class NotificationRecipientEntity {
  @ApiProperty()
  id: string;

  @ApiProperty()
  fullName: string;

  @ApiPropertyOptional()
  nameAr?: string;

  @ApiPropertyOptional()
  email?: string;

  @ApiPropertyOptional()
  phone?: string;

  @ApiProperty({ enum: RoleType })
  role: RoleType;

  @ApiProperty({ enum: UserStatus })
  status: UserStatus;

  @ApiPropertyOptional()
  classId?: string;

  @ApiPropertyOptional()
  className?: string;

  @ApiPropertyOptional()
  classNameAr?: string;

  @ApiPropertyOptional()
  gradeLevelId?: string;

  @ApiPropertyOptional()
  gradeLevelName?: string;

  @ApiPropertyOptional()
  gradeLevelNameAr?: string;

  @ApiProperty()
  parentLinkedStudentsCount: number;
}

export class PaginatedNotificationRecipientsResponse {
  @ApiProperty({ type: [NotificationRecipientEntity] })
  data: NotificationRecipientEntity[];

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  totalItems: number;
}
