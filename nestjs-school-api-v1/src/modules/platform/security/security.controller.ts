import { Controller, Get, Patch, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator';
import { QueryLockedUsersDto, QuerySecurityFailedLoginsDto } from './dto';
import {
  PaginatedLockedUsersEntity,
  PaginatedSecurityFailedLoginsEntity,
  SecurityOverviewEntity,
} from './entities';
import { SecurityService } from './security.service';

@ApiTags('Security')
@ApiBearerAuth()
@Controller('security')
export class SecurityController {
  constructor(private readonly securityService: SecurityService) {}

  @Get('overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({ summary: 'Get security overview metrics' })
  @ApiResponse({
    status: 200,
    description: 'Security overview returned successfully',
    type: SecurityOverviewEntity,
  })
  async getOverview(): Promise<SecurityOverviewEntity> {
    return this.securityService.getOverview();
  }

  @Get('failed-logins')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({ summary: 'Get failed login attempts' })
  @ApiResponse({
    status: 200,
    description: 'Failed login attempts returned successfully',
    type: PaginatedSecurityFailedLoginsEntity,
  })
  async getFailedLogins(
    @Query() query: QuerySecurityFailedLoginsDto,
  ): Promise<PaginatedSecurityFailedLoginsEntity> {
    return this.securityService.getFailedLogins(query);
  }

  @Get('locked-users')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({ summary: 'Get locked users' })
  @ApiResponse({
    status: 200,
    description: 'Locked users returned successfully',
    type: PaginatedLockedUsersEntity,
  })
  async getLockedUsers(@Query() query: QueryLockedUsersDto): Promise<PaginatedLockedUsersEntity> {
    return this.securityService.getLockedUsers(query);
  }

  @Patch('users/:userId/unlock')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({ summary: 'Unlock user account' })
  @ApiParam({ name: 'userId', description: 'User ID to unlock' })
  @ApiResponse({
    status: 200,
    description: 'User unlocked successfully',
  })
  async unlockUser(@Param('userId') userId: string): Promise<{ message: string }> {
    return this.securityService.unlockUser(userId);
  }
}
