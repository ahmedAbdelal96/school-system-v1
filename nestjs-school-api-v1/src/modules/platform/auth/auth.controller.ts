import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
  Get,
  Delete,
  Param,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { AuthService } from './auth.service';
import { LoginDto, RefreshTokenDto, ForceChangePasswordDto } from './dto';
import { Public, CurrentUser } from './decorators';
import { Auth } from './decorators/auth.decorator';
import { AuthUserContext } from './interface/auth-user-context.interface';
import { BadRequestException } from '@nestjs/common';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ------------------------------------------------------------------
  // LOGIN
  // ------------------------------------------------------------------
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'User login' })
  async login(
    @Body() loginDto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    loginDto.ipAddress = ip;
    loginDto.deviceInfo = userAgent;

    return this.authService.login(loginDto);
  }

  // ------------------------------------------------------------------
  // REFRESH TOKEN
  // ------------------------------------------------------------------
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshAccessToken(dto.refreshToken);
  }

  // ------------------------------------------------------------------
  // LOGOUT (single or all sessions)
  // ------------------------------------------------------------------
  @Auth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout' })
  @ApiBody({
    required: false,
    schema: {
      type: 'object',
      properties: {
        refreshToken: { type: 'string' },
      },
    },
  })
  async logout(@CurrentUser('sub') userId: string, @Body('refreshToken') refreshToken?: string) {
    return this.authService.logout(userId, refreshToken);
  }

  // ------------------------------------------------------------------
  // REVOKE ALL TOKENS
  // ------------------------------------------------------------------
  @Auth()
  @Post('revoke-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke all sessions' })
  async revokeAll(@CurrentUser('sub') userId: string) {
    return this.authService.logout(userId);
  }

  // ------------------------------------------------------------------
  // FORCE CHANGE PASSWORD
  // ------------------------------------------------------------------
  @Auth()
  @Post('force-change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Force change password',
    description:
      'Change password when required (e.g., after auto-generated password). User must provide current password and new password.',
  })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @ApiResponse({
    status: 400,
    description: 'Passwords do not match or new password same as current',
  })
  @ApiResponse({ status: 401, description: 'Current password is incorrect' })
  async forceChangePassword(
    @CurrentUser('sub') userId: string,
    @Body() dto: ForceChangePasswordDto,
  ) {
    // Validate passwords match
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    return this.authService.forceChangePassword(
      userId,
      dto.currentPassword,
      dto.newPassword,
      dto.confirmPassword,
    );
  }

  // ------------------------------------------------------------------
  // CURRENT AUTH CONTEXT
  // ------------------------------------------------------------------
  @Auth({ schoolScoped: false })
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current auth context',
    description: 'Returns decoded JWT context (roles, personas, activePersona)',
  })
  async me(@CurrentUser() user: AuthUserContext) {
    return { user };
  }

  // ------------------------------------------------------------------
  // SWITCH ACTIVE PERSONA
  // ------------------------------------------------------------------
  @Auth()
  @Post('switch-persona')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Switch active persona' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['persona'],
      properties: {
        persona: {
          type: 'string',
          example: 'Teacher',
        },
      },
    },
  })
  async switchPersona(@CurrentUser() user: AuthUserContext, @Body('persona') persona: string) {
    return this.authService.switchPersona(user, persona);
  }

  // ------------------------------------------------------------------
  // ACTIVE SESSIONS
  // ------------------------------------------------------------------
  @Auth()
  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active sessions' })
  async getActiveSessions(@CurrentUser('sub') userId: string) {
    const sessions = await this.authService.getActiveSessions(userId);
    return { sessions };
  }

  // ------------------------------------------------------------------
  // TERMINATE SESSION
  // ------------------------------------------------------------------
  @Auth()
  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Terminate session' })
  @ApiParam({ name: 'sessionId', type: 'string' })
  async terminateSession(
    @CurrentUser('sub') userId: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.terminateSession(userId, sessionId);
  }

  // ------------------------------------------------------------------
  // HEALTH CHECK
  // ------------------------------------------------------------------
  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Health check' })
  async healthCheck() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
