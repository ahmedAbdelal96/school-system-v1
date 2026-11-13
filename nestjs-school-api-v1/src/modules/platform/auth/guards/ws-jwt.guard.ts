import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';
import { UserQueryService } from '../../users/services/user-query.service';
import { AuthUserContext } from '../interface/auth-user-context.interface';

export interface AuthenticatedSocket extends Socket {
  user?: AuthUserContext;
}

@Injectable()
export class WsJwtGuard implements CanActivate {
  private readonly logger = new Logger(WsJwtGuard.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly userQueryService: UserQueryService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<AuthenticatedSocket>();
    return Boolean(await this.authenticateSocket(client));
  }

  async authenticateSocket(client: AuthenticatedSocket): Promise<AuthUserContext | null> {
    try {
      const token = this.extractToken(client);
      const secret = this.config.get<string>('jwt.accessSecret');
      if (!token || !secret) return null;

      const payload = await this.jwtService.verifyAsync<{ sub: string; tokenVersion: number }>(
        token,
        { secret },
      );
      if (!payload?.sub) return null;

      const snapshot = await this.userQueryService.getAuthSnapshot(payload.sub);
      if (!snapshot || payload.tokenVersion !== snapshot.tokenVersion) return null;

      client.user = snapshot;
      return snapshot;
    } catch {
      this.logger.warn('WebSocket authentication failed');
      return null;
    }
  }

  private extractToken(client: Socket): string | undefined {
    const authToken = client.handshake.auth?.token;
    const queryToken = client.handshake.query?.token;
    const header = client.handshake.headers.authorization;
    const candidate = authToken || queryToken || (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
    return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : undefined;
  }
}
