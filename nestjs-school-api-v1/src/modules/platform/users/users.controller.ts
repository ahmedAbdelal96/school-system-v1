import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { UploadFileInterceptor } from '../../operations/uploads/upload-file.interceptor';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { UserService } from './services/user.service';
import { UserQueryService } from './services/user-query.service';
import {
  CreateUserDto,
  UpdateUserDto,
  QueryUsersDto,
  ChangePasswordDto,
  AssignRoleDto,
  AssignPermissionsDto,
} from './dto';
import { UserEntity } from './entities/user.entity';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserStatus } from '@prisma/client';
import { UploadsService } from '../../operations/uploads/uploads.service';
import { FileCategory, FileAccessLevel } from '../../operations/uploads/dto/upload-file.dto';
import { AppLoggerService } from '../../../logger/logger.service';

/**
 * ============================================================================
 * USERS CONTROLLER
 * ============================================================================
 *
 * **Single Responsibility**: HTTP routing ONLY
 *
 * **Important**: This controller handles User accounts ONLY.
 * To create Student/Teacher/Parent profiles with users, use their modules:
 * - POST /student-admissions
 * - POST /teachers/with-user
 * - POST /parents/with-user
 *
 * ============================================================================
 */
@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@Controller('users')
export class UsersController {
  constructor(
    private readonly userService: UserService,
    private readonly queryService: UserQueryService,
    private readonly uploadsService: UploadsService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(UsersController.name);
  }

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Create New User Account
   *
   * **Note**: This creates a User account ONLY (for Admin, IT Support, etc.)
   * For Student/Teacher/Parent with profiles, use their respective modules.
   */
  @Post()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @UseInterceptors(UploadFileInterceptor('avatar'))
  @ApiOperation({
    summary: 'Create User Account',
    description: `
      Creates a User account (authentication identity).

      **Use this for**: Admin, IT Support, Staff users.

      **For profiles with users, use**:
      - POST /student-admissions (Student admission + optional enrollment)
      - POST /teachers/with-user (Teacher + User)
      - POST /parents/with-user (Parent + User)
    `,
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    description: 'User account data with optional avatar',
    schema: {
      type: 'object',
      properties: {
        avatar: { type: 'string', format: 'binary', description: 'Profile picture (optional)' },
        fullName: { type: 'string', example: 'Ahmed Hassan' },
        nameAr: { type: 'string', example: 'أحمد حسن' },
        email: { type: 'string', example: 'ahmed@school.com' },
        password: { type: 'string', example: 'SecurePass123' },
        phone: { type: 'string', example: '+966501234567' },
        roleId: { type: 'string', example: 'uuid-here' },
        schoolId: { type: 'string', example: 'uuid-here' },
      },
      required: ['fullName', 'email', 'password'],
    },
  })
  @ApiResponse({ status: 201, description: 'User created successfully', type: UserEntity })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  async create(
    @Body() createUserDto: CreateUserDto,
    @CurrentUser() currentUser: any,
    @UploadedFile() avatar?: Express.Multer.File,
  ) {
    this.logger.log(`Creating user: ${createUserDto.email}`);

    // Create user
    let user = await this.userService.create({
      ...createUserDto,
      createdBy: currentUser.sub,
    });

    // Upload avatar if provided
    if (avatar) {
      try {
        const uploadResult = await this.uploadsService.uploadFile(
          avatar,
          {
            category: FileCategory.Avatar,
            accessLevel: FileAccessLevel.Public,
            relatedEntity: 'users',
            relatedEntityId: user.id,
            generateThumbnail: true,
            compress: true,
          },
          currentUser.sub,
          user.schoolId ?? undefined,
          currentUser,
        );

        user = await this.userService.update(user.id, { avatar: uploadResult.url });
      } catch (error) {
        this.logger.error('Avatar upload failed:', error);
      }
    }

    return { success: true, data: user, message: 'User created successfully' };
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  /**
   * Get Current User Profile
   */
  @Get('me/profile')
  @ApiOperation({ summary: 'Get Current User Profile' })
  @ApiResponse({ status: 200, description: 'Profile retrieved successfully' })
  async getMyProfile(@CurrentUser() user: any) {
    return this.queryService.findOne(user.sub, true);
  }

  /**
   * Get Users List
   */
  @Get()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get Users List', description: 'Get paginated list with filters' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: UserStatus })
  @ApiQuery({ name: 'roleId', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Users list retrieved' })
  async findAll(@Query() query: QueryUsersDto, @CurrentUser() user: any) {
    // Tenant scope is always derived from authenticated user context.
    const schoolId = user.schoolId ?? undefined;

    return this.queryService.findAll({
      ...query,
      schoolId,
    });
  }

  /**
   * Get User Statistics (Dashboard)
   */
  @Get('stats/dashboard')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get User Statistics', description: 'Dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved' })
  async getDashboardStats(@CurrentUser() user: any) {
    const schoolId = user.schoolId ?? undefined;
    return this.queryService.getStatistics(schoolId);
  }

  /**
   * Get User by ID
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get User by ID' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User found', type: UserEntity })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.queryService.findOne(id);
  }

  /**
   * Get User Statistics
   */
  @Get(':id/stats')
  @ApiOperation({ summary: 'Get Individual User Stats' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Stats retrieved' })
  async getUserStats(@Param('id', ParseUUIDPipe) id: string) {
    return this.queryService.getUserStats(id);
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update Current User Avatar
   */
  @Patch('me/avatar')
  @UseInterceptors(UploadFileInterceptor('avatar'))
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update My Avatar' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['avatar'],
      properties: { avatar: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({ status: 200, description: 'Avatar updated' })
  async updateMyAvatar(@UploadedFile() avatar: Express.Multer.File, @CurrentUser() actor: any) {
    if (!avatar) {
      throw new BadRequestException('Avatar file is required');
    }

    const currentUser = await this.queryService.findOne(actor.sub);
    const oldAvatarUrl = currentUser.avatar;

    const uploadResult = await this.uploadsService.uploadFile(
      avatar,
      {
        category: FileCategory.Avatar,
        accessLevel: FileAccessLevel.Public,
        relatedEntity: 'users',
        relatedEntityId: actor.sub,
        generateThumbnail: true,
        compress: true,
      },
      actor.sub,
      actor.schoolId,
      actor,
    );

    const updatedUser = await this.userService.update(actor.sub, { avatar: uploadResult.url });

    if (oldAvatarUrl) {
      try {
        await this.uploadsService.deleteFileByUrl(oldAvatarUrl, actor, actor.schoolId);
      } catch (error) {
        this.logger.error('Failed to delete old avatar:', error);
      }
    }

    return { success: true, data: updatedUser, message: 'Avatar updated successfully' };
  }

  /**
   * Update User Avatar (Admin)
   */
  @Patch(':id/avatar')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @UseInterceptors(UploadFileInterceptor('avatar'))
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update User Avatar (Admin)' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Avatar updated' })
  async updateUserAvatar(
    @Param('id', ParseUUIDPipe) userId: string,
    @UploadedFile() avatar: Express.Multer.File,
    @CurrentUser() actor: any,
  ) {
    if (!avatar) {
      throw new BadRequestException('Avatar file is required');
    }

    const targetUser = await this.queryService.findOne(userId);

    if (actor.schoolId && targetUser.schoolId !== actor.schoolId) {
      throw new ForbiddenException('You can only update users in your own school');
    }

    const oldAvatarUrl = targetUser.avatar;

    const uploadResult = await this.uploadsService.uploadFile(
      avatar,
      {
        category: FileCategory.Avatar,
        accessLevel: FileAccessLevel.Public,
        relatedEntity: 'users',
        relatedEntityId: targetUser.id,
        generateThumbnail: true,
        compress: true,
      },
      actor.sub,
      targetUser.schoolId ?? undefined,
      actor,
    );

    const updatedUser = await this.userService.update(userId, { avatar: uploadResult.url });

    if (oldAvatarUrl) {
      try {
        await this.uploadsService.deleteFileByUrl(oldAvatarUrl, actor, targetUser.schoolId);
      } catch (error) {
        this.logger.error('Failed to delete old avatar:', error);
      }
    }

    return { success: true, data: updatedUser, message: 'Avatar updated successfully' };
  }

  /**
   * Update User Data
   */
  @Patch(':id')
  @ApiOperation({ summary: 'Update User Data' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User updated', type: UserEntity })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser('sub') updatedBy: string,
  ) {
    const user = await this.userService.update(id, { ...updateUserDto, updatedBy });
    return { success: true, data: user, message: 'User updated successfully' };
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Delete User (Soft Delete)
   */
  @Delete(':id')
  @Auth({ roles: ['Superadmin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete User (Soft Delete)' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') deletedBy: string) {
    return this.userService.remove(id, deletedBy);
  }

  /**
   * Restore Deleted User
   */
  @Patch(':id/restore')
  @Auth({ roles: ['Superadmin'] })
  @ApiOperation({ summary: 'Restore Deleted User' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User restored' })
  async restore(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.userService.restore(id);
    return { success: true, data: user, message: 'User restored successfully' };
  }

  // =========================================================================
  // PASSWORD OPERATIONS
  // =========================================================================

  /**
   * Change User Password
   */
  @Patch(':id/password')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Change User Password' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Password changed' })
  async changePassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.userService.changePassword(
      id,
      changePasswordDto.currentPassword,
      changePasswordDto.newPassword,
    );
  }

  /**
   * Reset User Password (Admin)
   */
  @Post(':id/reset-password')
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  @ApiOperation({ summary: 'Reset User Password (Admin)' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiBody({ schema: { properties: { newPassword: { type: 'string' } } } })
  @ApiResponse({ status: 200, description: 'Password reset' })
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('newPassword') newPassword: string,
    @CurrentUser('sub') resetBy: string,
  ) {
    return this.userService.resetPassword(id, newPassword, resetBy);
  }

  // =========================================================================
  // ROLE & PERMISSION OPERATIONS
  // =========================================================================

  /**
   * Assign Role to User
   */
  @Post(':id/role')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Assign Role to User' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Role assigned', type: UserEntity })
  async assignRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() assignRoleDto: AssignRoleDto,
    @CurrentUser('sub') assignedBy: string,
  ) {
    const user = await this.userService.assignRole(id, assignRoleDto.roleId, assignedBy);
    return { success: true, data: user, message: 'Role assigned successfully' };
  }

  /**
   * Assign Permissions to User
   */
  @Post(':id/permissions')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Assign Permissions to User' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Permissions assigned' })
  async assignPermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() assignPermissionsDto: AssignPermissionsDto,
    @CurrentUser('sub') assignedBy: string,
  ) {
    return this.userService.assignPermissions(id, assignPermissionsDto.permissionIds, assignedBy);
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk Delete Users
   */
  @Post('bulk-delete')
  @Auth({ roles: ['Superadmin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk Delete Users' })
  @ApiBody({ schema: { properties: { ids: { type: 'array', items: { type: 'string' } } } } })
  @ApiResponse({ status: 200, description: 'Users deleted' })
  async bulkDelete(@Body('ids') ids: string[], @CurrentUser('sub') deletedBy: string) {
    return this.userService.bulkDelete(ids, deletedBy);
  }

  /**
   * Bulk Update Status
   */
  @Post('bulk-update-status')
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk Update User Status' })
  @ApiBody({
    schema: {
      properties: {
        ids: { type: 'array', items: { type: 'string' } },
        status: { type: 'string', enum: Object.values(UserStatus) },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Status updated' })
  async bulkUpdateStatus(
    @Body('ids') ids: string[],
    @Body('status') status: UserStatus,
    @CurrentUser('sub') updatedBy: string,
  ) {
    return this.userService.bulkUpdateStatus(ids, status, updatedBy);
  }
}
