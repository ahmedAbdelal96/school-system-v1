import { ApiProperty } from '@nestjs/swagger';

export class SecurityOverviewEntity {
  @ApiProperty({ example: 42 })
  failedLoginsLast24Hours: number;

  @ApiProperty({ example: 8 })
  failedLoginsLastHour: number;

  @ApiProperty({ example: 17 })
  uniqueFailedIpsLast24Hours: number;

  @ApiProperty({ example: 3 })
  lockedUsersCount: number;

  @ApiProperty({ example: 59 })
  activeSessionsCount: number;

  @ApiProperty({ example: 24 })
  twoFactorEnabledUsersCount: number;
}

export class SecurityFailedLoginEntity {
  @ApiProperty({ example: 123 })
  id: number;

  @ApiProperty({ example: 'admin@school.com' })
  email: string | null;

  @ApiProperty({ example: '127.0.0.1' })
  ipAddress: string | null;

  @ApiProperty({ example: 'Invalid credentials' })
  failureReason: string | null;

  @ApiProperty({ example: '2026-03-24T10:22:00.000Z' })
  attemptedAt: Date | null;
}

export class LockedUserEntity {
  @ApiProperty({ example: '2f5a3ae4-ff44-411f-83ce-1d516f4abca2' })
  id: string;

  @ApiProperty({ example: 'Nada Tarek' })
  fullName: string;

  @ApiProperty({ example: 'nada@example.com' })
  email: string | null;

  @ApiProperty({ example: '+201000000000' })
  phone: string | null;

  @ApiProperty({ example: 7 })
  failedAttempts: number;

  @ApiProperty({ example: '2026-03-24T09:00:00.000Z' })
  lastLogin: Date | null;
}

export class PaginatedSecurityFailedLoginsEntity {
  @ApiProperty({ type: [SecurityFailedLoginEntity] })
  data: SecurityFailedLoginEntity[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 2 })
  totalPages: number;

  @ApiProperty({ example: 20 })
  totalItems: number;
}

export class PaginatedLockedUsersEntity {
  @ApiProperty({ type: [LockedUserEntity] })
  data: LockedUserEntity[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 1 })
  totalPages: number;

  @ApiProperty({ example: 3 })
  totalItems: number;
}
