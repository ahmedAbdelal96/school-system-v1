import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AttendanceQueryService } from '../services/attendance-query.service';
import { Attendance, AttendanceLocationType } from '@prisma/client';
import { AuthUserContext } from '../../../platform/auth/interface/auth-user-context.interface';
import { TenantAuthorizationService } from '../../../../common/tenant/tenant-authorization.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';

interface AuthenticatedSocket extends Socket {
  auth?: AuthUserContext;
  userId?: string;
  schoolId?: string | null;
  roles?: string[];
}

@WebSocketGateway({
  namespace: 'attendance',
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class AttendanceRealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AttendanceRealtimeGateway.name);

  private roomConnections = new Map<string, Set<string>>();
  private lastUpdateTime = new Map<string, number>();
  private readonly UPDATE_THROTTLE_MS = 1000;

  constructor(
    private readonly queryService: AttendanceQueryService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly tenantAuthorization: TenantAuthorizationService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {}

  private runSchool<T>(schoolId: string, callback: () => Promise<T>): Promise<T> {
    return this.tenantContext ? this.tenantContext.run(schoolId, callback) : callback();
  }

  private runSystem<T>(callback: () => Promise<T>, reason: string): Promise<T> {
    return this.tenantContext ? this.tenantContext.runAsSystem(callback, reason) : callback();
  }

  afterInit(server: Server) {
    this.logger.log('Attendance WebSocket Gateway initialized');
    this.logger.log('Listening on namespace: /attendance');

    // Horizontal scaling adapter can be wired here when Redis adapter is enabled.
    // server.adapter(redisAdapter)
  }

  async handleConnection(client: AuthenticatedSocket) {
    const token = this.extractAccessToken(client);

    if (!token) {
      this.rejectConnection(client, 'No token provided');
      return;
    }

    const auth = await this.validateAccessToken(token);

    if (!auth) {
      this.rejectConnection(client, 'Invalid or expired token');
      return;
    }

    client.auth = auth;
    client.userId = auth.sub;
    client.schoolId = auth.schoolId;
    client.roles = auth.roles ?? [];

    this.logger.log(
      `Client connected: ${client.id} user=${auth.sub} school=${auth.schoolId ?? 'company'}`,
    );

    client.emit('connection:success', {
      message: 'Connected to Attendance WebSocket',
      clientId: client.id,
      timestamp: new Date().toISOString(),
    });
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);

    this.roomConnections.forEach((clients, room) => {
      clients.delete(client.id);
      if (clients.size === 0) {
        this.roomConnections.delete(room);
      }
    });
  }

  @SubscribeMessage('school:subscribe')
  async handleSchoolSubscribe(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { schoolId: string },
  ) {
    const schoolId = data?.schoolId?.trim();

    if (!schoolId) {
      client.emit('error', { message: 'schoolId is required' });
      return;
    }

    if (!this.canAccessSchool(client, schoolId)) {
      this.logger.warn(`Unauthorized school subscription attempt by ${client.id}`);
      client.emit('error', { message: 'You do not have access to this school' });
      return;
    }

    const room = `school:${schoolId}`;
    await client.join(room);
    this.trackRoomConnection(room, client.id);

    this.logger.log(`Client ${client.id} subscribed to ${room}`);

    try {
      const dashboard = await this.runSchool(schoolId, () =>
        this.queryService.getDashboardData(schoolId),
      );
      client.emit('school:initial-data', dashboard);
    } catch (error: any) {
      this.logger.error(`Error fetching initial school data: ${error.message}`);
    }

    client.emit('school:subscribed', {
      schoolId,
      room,
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('class:subscribe')
  async handleClassSubscribe(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { classId: string },
  ) {
    const classId = data?.classId?.trim();

    if (!classId) {
      client.emit('error', { message: 'classId is required' });
      return;
    }

    if (!client.schoolId) {
      // Company-level users must subscribe via school room first and consume aggregated views there.
      client.emit('error', { message: 'School context is required for class subscription' });
      return;
    }

    const classRecord = await this.runSchool(client.schoolId, () =>
      this.prisma.classes.findFirst({
        where: { id: classId, schoolId: client.schoolId!, isDeleted: false },
        select: { id: true },
      }),
    );
    if (!classRecord) {
      client.emit('error', { message: 'Class is not available in your school' });
      return;
    }

    const room = `class:${classId}`;
    await client.join(room);
    this.trackRoomConnection(room, client.id);

    this.logger.log(`Client ${client.id} subscribed to ${room}`);

    try {
      const activeSessions = await this.runSchool(client.schoolId, () =>
        this.queryService.getActiveSessions(client.schoolId!, AttendanceLocationType.Class),
      );

      const classStudents = activeSessions.filter((session) => session.locationId === classId);

      client.emit('class:initial-data', {
        classId,
        activeStudents: classStudents.length,
        students: classStudents,
      });
    } catch (error: any) {
      this.logger.error(`Error fetching class data: ${error.message}`);
    }

    client.emit('class:subscribed', {
      classId,
      room,
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('student:subscribe')
  async handleStudentSubscribe(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { studentId: string },
  ) {
    const studentId = data?.studentId?.trim();

    if (!studentId) {
      client.emit('error', { message: 'studentId is required' });
      return;
    }

    const allowed = client.schoolId
      ? await this.runSchool(client.schoolId, () => this.canSubscribeToStudent(client, studentId))
      : await this.canSubscribeToStudent(client, studentId);

    if (!allowed) {
      this.logger.warn(`Unauthorized student subscription attempt by ${client.id}`);
      client.emit('error', { message: 'You do not have access to this student' });
      return;
    }

    const room = `student:${studentId}`;
    await client.join(room);
    this.trackRoomConnection(room, client.id);

    this.logger.log(`Client ${client.id} subscribed to ${room}`);

    if (!client.schoolId) {
      client.emit('student:subscribed', {
        studentId,
        room,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    try {
      const location = await this.runSchool(client.schoolId, () =>
        this.queryService.getStudentCurrentLocation(studentId, client.schoolId!),
      );

      client.emit('student:initial-data', {
        studentId,
        currentLocation: location,
        isCheckedIn: !!location,
      });
    } catch (error: any) {
      this.logger.error(`Error fetching student data: ${error.message}`);
    }

    client.emit('student:subscribed', {
      studentId,
      room,
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('unsubscribe')
  async handleUnsubscribe(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { room: string },
  ) {
    const room = data?.room?.trim();
    if (!room) {
      client.emit('error', { message: 'room is required' });
      return;
    }

    await client.leave(room);

    const roomSet = this.roomConnections.get(room);
    if (roomSet) {
      roomSet.delete(client.id);
      if (roomSet.size === 0) {
        this.roomConnections.delete(room);
      }
    }

    this.logger.log(`Client ${client.id} unsubscribed from ${room}`);
    client.emit('unsubscribed', { room, timestamp: new Date().toISOString() });
  }

  @SubscribeMessage('dashboard:request')
  async handleDashboardRequest(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { schoolId: string },
  ) {
    const schoolId = data?.schoolId?.trim();

    if (!schoolId) {
      client.emit('error', { message: 'schoolId is required' });
      return;
    }

    if (!this.canAccessSchool(client, schoolId)) {
      client.emit('error', { message: 'You do not have access to this school' });
      return;
    }

    try {
      const dashboard = await this.runSchool(schoolId, () =>
        this.queryService.getDashboardData(schoolId),
      );
      client.emit('dashboard:data', dashboard);
    } catch (error: any) {
      this.logger.error(`Error fetching dashboard data: ${error.message}`);
      client.emit('error', { message: 'Failed to fetch dashboard data' });
    }
  }

  broadcastCheckIn(attendance: Attendance) {
    const schoolRoom = `school:${attendance.schoolId}`;
    const studentRoom = `student:${attendance.studentId}`;

    if (!this.shouldBroadcast(schoolRoom)) {
      this.logger.debug(`Throttled broadcast for ${schoolRoom}`);
      return;
    }

    const payload = {
      event: 'check-in',
      attendance: {
        id: attendance.id,
        sessionId: attendance.sessionId,
        studentId: attendance.studentId,
        locationType: attendance.locationType,
        locationId: attendance.locationId,
        timestamp: attendance.timestamp,
        method: attendance.method,
      },
      timestamp: new Date().toISOString(),
    };

    this.server.to(schoolRoom).emit('student:checked-in', payload);
    this.server.to(studentRoom).emit('student:checked-in', payload);

    if (attendance.locationType === AttendanceLocationType.Class && attendance.locationId) {
      const classRoom = `class:${attendance.locationId}`;
      this.server.to(classRoom).emit('student:checked-in', payload);
    }

    this.broadcastLocationStatsUpdate(attendance.schoolId);
  }

  broadcastCheckOut(attendance: Attendance) {
    const schoolRoom = `school:${attendance.schoolId}`;
    const studentRoom = `student:${attendance.studentId}`;

    if (!this.shouldBroadcast(schoolRoom)) {
      return;
    }

    const payload = {
      event: 'check-out',
      attendance: {
        id: attendance.id,
        sessionId: attendance.sessionId,
        studentId: attendance.studentId,
        locationType: attendance.locationType,
        timestamp: attendance.timestamp,
      },
      timestamp: new Date().toISOString(),
    };

    this.server.to(schoolRoom).emit('student:checked-out', payload);
    this.server.to(studentRoom).emit('student:checked-out', payload);

    if (attendance.locationType === AttendanceLocationType.Class && attendance.locationId) {
      const classRoom = `class:${attendance.locationId}`;
      this.server.to(classRoom).emit('student:checked-out', payload);
    }

    this.broadcastLocationStatsUpdate(attendance.schoolId);
  }

  async broadcastLocationStatsUpdate(schoolId: string) {
    const room = `school:${schoolId}`;

    if (!this.shouldBroadcast(room)) {
      return;
    }

    try {
      const locationStats = await this.queryService.getLocationStatistics(schoolId);

      this.server.to(room).emit('location:stats-updated', {
        schoolId,
        locationStats,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      this.logger.error(`Error broadcasting location stats: ${error.message}`);
    }
  }

  broadcastDashboardRefresh(schoolId: string) {
    const room = `school:${schoolId}`;

    this.server.to(room).emit('dashboard:refresh', {
      schoolId,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Triggered dashboard refresh for ${room}`);
  }

  broadcastStudentLocationChange(
    studentId: string,
    schoolId: string,
    oldLocation: AttendanceLocationType | null,
    newLocation: AttendanceLocationType,
  ) {
    const studentRoom = `student:${studentId}`;
    const schoolRoom = `school:${schoolId}`;

    const payload = {
      studentId,
      oldLocation,
      newLocation,
      timestamp: new Date().toISOString(),
    };

    this.server.to(studentRoom).emit('student:location-changed', payload);
    this.server.to(schoolRoom).emit('student:location-changed', payload);
  }

  private shouldBroadcast(room: string): boolean {
    const now = Date.now();
    const lastUpdate = this.lastUpdateTime.get(room) || 0;

    if (now - lastUpdate < this.UPDATE_THROTTLE_MS) {
      return false;
    }

    this.lastUpdateTime.set(room, now);
    return true;
  }

  getConnectionStats() {
    return {
      totalConnections: this.server.sockets.sockets.size,
      totalRooms: this.roomConnections.size,
      rooms: Array.from(this.roomConnections.entries()).map(([room, clients]) => ({
        room,
        connections: clients.size,
      })),
    };
  }

  sendToClient(clientId: string, event: string, data: any) {
    this.server.to(clientId).emit(event, data);
  }

  sendToRoom(room: string, event: string, data: any) {
    this.server.to(room).emit(event, data);
  }

  private trackRoomConnection(room: string, clientId: string) {
    if (!this.roomConnections.has(room)) {
      this.roomConnections.set(room, new Set());
    }
    this.roomConnections.get(room)!.add(clientId);
  }

  private rejectConnection(client: Socket, reason: string) {
    this.logger.warn(`Connection rejected (${client.id}): ${reason}`);
    client.emit('error', { message: reason });
    client.disconnect();
  }

  private extractAccessToken(client: Socket): string | null {
    const fromQuery = client.handshake.query?.token;
    const fromAuth = client.handshake.auth?.token;
    const fromHeader = client.handshake.headers.authorization;

    const tokenCandidate = Array.isArray(fromQuery)
      ? fromQuery[0]
      : fromQuery || fromAuth || fromHeader;

    if (typeof tokenCandidate !== 'string') {
      return null;
    }

    const token = tokenCandidate.startsWith('Bearer ')
      ? tokenCandidate.slice('Bearer '.length)
      : tokenCandidate;

    return token.trim().length > 0 ? token.trim() : null;
  }

  private async validateAccessToken(token: string): Promise<AuthUserContext | null> {
    const accessSecret = this.configService.get<string>('jwt.accessSecret');
    if (!accessSecret) {
      this.logger.error('JWT access secret is not configured for WebSocket auth');
      return null;
    }

    try {
      const payload = await this.jwtService.verifyAsync<AuthUserContext>(token, {
        secret: accessSecret,
      });

      if (!payload?.sub) {
        return null;
      }

      const currentUser = await this.runSystem(
        () =>
          this.prisma.users.findUnique({
            where: { id: payload.sub },
            select: { tokenVersion: true, status: true, schoolId: true },
          }),
        'attendance gateway token validation by verified JWT subject',
      );
      if (
        !currentUser ||
        currentUser.status !== 'Active' ||
        currentUser.tokenVersion !== payload.tokenVersion ||
        (payload.schoolId && currentUser.schoolId !== payload.schoolId)
      ) {
        return null;
      }

      return {
        sub: payload.sub,
        schoolId: payload.schoolId ?? null,
        roles: payload.roles ?? [],
        personas: payload.personas ?? [],
        activePersona: payload.activePersona,
        permissions: payload.permissions ?? [],
        tokenVersion: payload.tokenVersion,
      };
    } catch {
      return null;
    }
  }

  private canAccessSchool(client: AuthenticatedSocket, schoolId: string): boolean {
    try {
      this.tenantAuthorization.resolveSocketSchool(client.auth!, schoolId);
      return true;
    } catch {
      return false;
    }
  }

  private async canSubscribeToStudent(
    client: AuthenticatedSocket,
    studentId: string,
  ): Promise<boolean> {
    if (!client.auth?.sub) {
      return false;
    }

    if (this.hasAnyRole(client, ['Superadmin', 'ITSupport'])) {
      return true;
    }

    if (!client.schoolId) {
      return false;
    }

    if (this.hasAnyRole(client, ['Parent'])) {
      const linked = await this.prisma.parentStudents.findFirst({
        where: {
          parentId: client.auth.sub,
          studentId,
          schoolId: client.schoolId,
        },
        select: { id: true },
      });

      return !!linked;
    }

    if (this.hasAnyRole(client, ['Student'])) {
      const ownRecord = await this.prisma.students.findFirst({
        where: {
          id: studentId,
          userId: client.auth.sub,
          schoolId: client.schoolId,
          isDeleted: false,
        },
        select: { id: true },
      });

      return !!ownRecord;
    }

    // School staff roles are allowed only for students of their own school.
    const studentInSchool = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        schoolId: client.schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    return !!studentInSchool;
  }

  private hasAnyRole(client: AuthenticatedSocket, roles: string[]): boolean {
    const userRoles = client.roles ?? [];
    if (userRoles.length === 0) return false;

    const userRolesUpper = userRoles.map((r) => r.toUpperCase());
    const requiredUpper = roles.map((r) => r.toUpperCase());
    return requiredUpper.some((r) => userRolesUpper.includes(r));
  }
}
