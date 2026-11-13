import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { BusArrivingParams, StudentBoardedBusParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * TRANSPORT NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all transport-related notifications:
 * - Bus arriving at stop
 * - Student boarded/exited bus
 *
 * Recipients: Parents only (safety-critical notifications)
 * ============================================================================
 */

@Injectable()
export class TransportNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(TransportNotificationHandler.name);
  }

  /**
   * Send notification when bus is arriving at a stop
   */
  async onBusArriving(params: BusArrivingParams): Promise<void> {
    await this.safeExecute('bus_arriving', async () => {
      const { routeId, busNumber, stopName, estimatedArrival } = params;

      // Get students on this route
      const studentsOnRoute = await this.getStudentsOnBusRoute(routeId);

      const title = 'Bus Arriving Soon';
      const titleAr = 'الباص في الطريق';
      const formattedTime = this.formatTime(estimatedArrival);
      const body = `Bus ${busNumber} is arriving at ${stopName} at approximately ${formattedTime}`;

      for (const student of studentsOnRoute) {
        const parentUserIds = await this.getParentUserIds(student.id);

        if (parentUserIds.length > 0) {
          await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Alert, title, body, {
            titleAr,
            priority: NotificationPriority.High,
            data: {
              routeId,
              busNumber,
              studentId: student.id,
              type: 'bus_arriving',
            },
            actionUrl: `/parent/children/${student.id}/transport`,
          });
        }
      }

      this.logger.log(`Bus arriving notification sent for route ${routeId}`, 'onBusArriving');
    });
  }

  /**
   * Send notification when student boards or exits the bus
   */
  async onStudentBoardedBus(params: StudentBoardedBusParams): Promise<void> {
    await this.safeExecute('student_boarded_bus', async () => {
      const { studentId, studentName, busNumber, action, timestamp } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onStudentBoardedBus');
        return;
      }

      const isBoarding = action === 'boarded';
      const title = isBoarding ? 'Student Boarded Bus' : 'Student Exited Bus';
      const titleAr = isBoarding ? 'الطالب صعد الباص' : 'الطالب نزل من الباص';
      const formattedTime = this.formatTime(timestamp);
      const actionText = isBoarding ? 'boarded' : 'exited';
      const body = `${studentName} ${actionText} bus ${busNumber} at ${formattedTime}`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Alert, title, body, {
        titleAr,
        priority: NotificationPriority.High,
        data: { studentId, busNumber, action, type: 'student_boarded_bus' },
        actionUrl: `/parent/children/${studentId}/transport`,
      });

      this.logger.log(
        `Bus ${actionText} notification sent for student ${studentId}`,
        'onStudentBoardedBus',
      );
    });
  }

  /**
   * Get students assigned to a specific bus route
   */
  private async getStudentsOnBusRoute(
    routeId: string,
  ): Promise<Array<{ id: string; userId: string; name: string }>> {
    const assignments = await this.prisma.studentBusRoutes.findMany({
      where: {
        busRouteId: routeId,
        isDeleted: false,
      },
      include: {
        students: {
          include: {
            users: {
              select: { id: true, fullName: true },
            },
          },
        },
      },
    });

    return assignments
      .filter((a) => a.students && a.students.users)
      .map((a) => ({
        id: a.students?.id || '',
        userId: a.students?.users?.id || '',
        name: a.students?.users?.fullName || '',
      }));
  }
}
