import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { QueryLockedUsersDto, QuerySecurityFailedLoginsDto } from './dto';
import {
  LockedUserEntity,
  PaginatedLockedUsersEntity,
  PaginatedSecurityFailedLoginsEntity,
  SecurityOverviewEntity,
} from './entities';

@Injectable()
export class SecurityService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(): Promise<SecurityOverviewEntity> {
    const now = new Date();
    const lastHour = new Date(now.getTime() - 60 * 60 * 1000);
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      failedLoginsLast24Hours,
      failedLoginsLastHour,
      uniqueFailedIps,
      lockedUsersCount,
      activeSessionsCount,
      twoFactorEnabledUsersCount,
    ] = await Promise.all([
      this.prisma.failedLogins.count({
        where: {
          attemptedAt: { gte: last24Hours },
        },
      }),
      this.prisma.failedLogins.count({
        where: {
          attemptedAt: { gte: lastHour },
        },
      }),
      this.prisma.failedLogins.findMany({
        where: {
          attemptedAt: { gte: last24Hours },
          ipAddress: { not: null },
        },
        distinct: ['ipAddress'],
        select: { ipAddress: true },
      }),
      this.prisma.users.count({
        where: { status: UserStatus.Locked },
      }),
      this.prisma.refreshTokens.count({
        where: { expiresAt: { gt: now } },
      }),
      this.prisma.users.count({
        where: { twoFactorEnabled: true },
      }),
    ]);

    return {
      failedLoginsLast24Hours,
      failedLoginsLastHour,
      uniqueFailedIpsLast24Hours: uniqueFailedIps.length,
      lockedUsersCount,
      activeSessionsCount,
      twoFactorEnabledUsersCount,
    };
  }

  async getFailedLogins(
    query: QuerySecurityFailedLoginsDto,
  ): Promise<PaginatedSecurityFailedLoginsEntity> {
    const { page = 1, limit = 10, search, email, ipAddress, startDate, endDate } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.FailedLoginsWhereInput = {};
    const andFilters: Prisma.FailedLoginsWhereInput[] = [];

    if (email) {
      andFilters.push({
        email: {
          contains: email,
          mode: 'insensitive',
        },
      });
    }

    if (ipAddress) {
      andFilters.push({
        ipAddress: {
          contains: ipAddress,
          mode: 'insensitive',
        },
      });
    }

    if (startDate || endDate) {
      andFilters.push({
        attemptedAt: {
          ...(startDate ? { gte: new Date(startDate) } : {}),
          ...(endDate ? { lte: new Date(endDate) } : {}),
        },
      });
    }

    if (search) {
      andFilters.push({
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          { ipAddress: { contains: search, mode: 'insensitive' } },
          { failureReason: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    const [totalItems, data] = await Promise.all([
      this.prisma.failedLogins.count({ where }),
      this.prisma.failedLogins.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          attemptedAt: 'desc',
        },
      }),
    ]);

    return {
      data,
      page,
      limit,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    };
  }

  async getLockedUsers(query: QueryLockedUsersDto): Promise<PaginatedLockedUsersEntity> {
    const { page = 1, limit = 10, search } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.UsersWhereInput = {
      status: UserStatus.Locked,
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [totalItems, data] = await Promise.all([
      this.prisma.users.count({ where }),
      this.prisma.users.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          updatedAt: 'desc',
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          failedAttempts: true,
          lastLogin: true,
        },
      }),
    ]);

    const normalizedData: LockedUserEntity[] = data.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      failedAttempts: user.failedAttempts || 0,
      lastLogin: user.lastLogin,
    }));

    return {
      data: normalizedData,
      page,
      limit,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    };
  }

  async unlockUser(userId: string): Promise<{ message: string }> {
    const existingUser = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });

    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.users.update({
      where: { id: userId },
      data: {
        status: UserStatus.Active,
        failedAttempts: 0,
      },
    });

    return { message: 'User unlocked successfully' };
  }
}
