import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserQueryService } from '../../users/services/user-query.service';
import { AuthUserContext } from '../interface/auth-user-context.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly config: ConfigService,
    private readonly userQueryService: UserQueryService,
  ) {
    const secret = config.get<string>('jwt.accessSecret');
    if (!secret) {
      throw new InternalServerErrorException('JWT access secret is not configured');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: any): Promise<AuthUserContext> {
    if (!payload?.sub) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const snapshot = await this.userQueryService.getAuthSnapshot(payload.sub);
    if (!snapshot) {
      throw new UnauthorizedException('User is inactive, deleted, or no longer exists');
    }

    if (payload.tokenVersion !== snapshot.tokenVersion) {
      throw new UnauthorizedException('Token has been revoked');
    }

    return snapshot;
  }
}
