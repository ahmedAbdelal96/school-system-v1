import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { Server } from 'socket.io';
import { AuthenticatedSocket, WsJwtGuard } from '../../platform/auth/guards/ws-jwt.guard';
import { TenantAuthorizationService } from '../../../common/tenant/tenant-authorization.service';

@WebSocketGateway({
  namespace: 'transport',
  cors: { origin: '*', credentials: true },
})
export class TransportGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TransportGateway.name);

  constructor(
    private readonly wsJwtGuard: WsJwtGuard,
    private readonly tenantAuthorization: TenantAuthorizationService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    const user = await this.wsJwtGuard.authenticateSocket(client);
    if (!user) {
      client.emit('error', { message: 'Authentication required' });
      client.disconnect();
      return;
    }
    this.logger.log(`Client connected: ${client.id} user=${user.sub}`);
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @UseGuards(WsJwtGuard)
  @SubscribeMessage('joinTrip')
  handleJoinTrip(
    @MessageBody() data: { tripId?: string; schoolId?: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    const tripId = data?.tripId?.trim();
    if (!tripId || !client.user) return { event: 'error', message: 'Invalid trip context' };

    let schoolId: string;
    try {
      schoolId = this.tenantAuthorization.resolveSocketSchool(client.user, data.schoolId);
    } catch {
      return { event: 'error', message: 'Invalid school context' };
    }

    const room = `school:${schoolId}:trip:${tripId}`;
    void client.join(room);
    this.logger.log(`Client ${client.id} joined ${room}`);
    return { event: 'joined', tripId, schoolId };
  }

  @UseGuards(WsJwtGuard)
  @SubscribeMessage('leaveTrip')
  handleLeaveTrip(
    @MessageBody() data: { tripId?: string; schoolId?: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    const tripId = data?.tripId?.trim();
    if (!tripId || !client.user) return { event: 'error', message: 'Invalid trip context' };

    let schoolId: string;
    try {
      schoolId = this.tenantAuthorization.resolveSocketSchool(client.user, data.schoolId);
    } catch {
      return { event: 'error', message: 'Invalid school context' };
    }

    const room = `school:${schoolId}:trip:${tripId}`;
    void client.leave(room);
    return { event: 'left', tripId, schoolId };
  }

  @UseGuards(WsJwtGuard)
  @SubscribeMessage('updateLocation')
  handleLocationUpdate(
    @MessageBody() data: { tripId?: string; schoolId?: string; lat: number; lng: number; speed?: number },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    const tripId = data?.tripId?.trim();
    if (!tripId || !client.user) return { event: 'error', message: 'Invalid trip context' };

    let schoolId: string;
    try {
      schoolId = this.tenantAuthorization.resolveSocketSchool(client.user, data.schoolId);
    } catch {
      return { event: 'error', message: 'Invalid school context' };
    }

    const room = `school:${schoolId}:trip:${tripId}`;
    this.server.to(room).emit('locationUpdate', { ...data, tripId, schoolId });
    return { event: 'locationUpdated', tripId, schoolId };
  }
}
