import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../database/prisma/prisma.service';
import { resolveSchoolCurrency } from '../../../../../common/finance/school-currency';
import { AppLoggerService } from '../../../../../logger/logger.service';
import { NotificationSenderService } from '../../services/notification-sender.service';
import { BaseNotificationHandler } from './base-notification.handler';
import {
  NotificationType,
  NotificationPriority,
} from '../../../../../shared/constants/notification.enums';
import { PaymentDueParams, PaymentReceivedParams } from '../interfaces/event-params.interface';

/**
 * ============================================================================
 * PAYMENT NOTIFICATION HANDLER
 * ============================================================================
 *
 * Handles all payment-related notifications:
 * - Payment due reminder
 * - Payment received confirmation
 *
 * Recipients: Parents (they handle payments)
 * ============================================================================
 */

@Injectable()
export class PaymentNotificationHandler extends BaseNotificationHandler {
  constructor(prisma: PrismaService, sender: NotificationSenderService, logger: AppLoggerService) {
    super(prisma, sender, logger);
    this.logger.setContext(PaymentNotificationHandler.name);
  }

  /**
   * Send notification when payment is due
   */
  async onPaymentDue(params: PaymentDueParams): Promise<void> {
    await this.safeExecute('payment_due', async () => {
      const { studentId, studentName, amount, dueDate, description, paymentId } = params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onPaymentDue');
        return;
      }

      const formattedDate = this.formatDate(dueDate, false);
      const formattedAmount = await this.formatCurrency(amount, studentId);

      const title = 'Payment Due Reminder';
      const titleAr = 'تذكير بموعد الدفع';
      const body = `Payment of ${formattedAmount} for ${studentName} (${description}) is due on ${formattedDate}`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Payment, title, body, {
        titleAr,
        priority: NotificationPriority.High,
        data: { paymentId, studentId, type: 'payment_due' },
        actionUrl: `/payments/${paymentId}`,
      });

      this.logger.log(`Payment due notification sent for student ${studentId}`, 'onPaymentDue');
    });
  }

  /**
   * Send notification when payment is received
   */
  async onPaymentReceived(params: PaymentReceivedParams): Promise<void> {
    await this.safeExecute('payment_received', async () => {
      const { studentId, studentName, amount, paymentDate, description, receiptNumber, paymentId } =
        params;

      const parentUserIds = await this.getParentUserIds(studentId);

      if (parentUserIds.length === 0) {
        this.logger.warn(`No parents found for student ${studentId}`, 'onPaymentReceived');
        return;
      }

      const formattedDate = this.formatDate(paymentDate, false);
      const formattedAmount = await this.formatCurrency(amount, studentId);

      const title = 'Payment Received';
      const titleAr = 'تم استلام الدفعة';
      const receiptText = receiptNumber ? ` Receipt: ${receiptNumber}` : '';
      const body = `Payment of ${formattedAmount} received for ${studentName} (${description}) on ${formattedDate}.${receiptText}`;

      await this.sender.notifyUsersAsync(parentUserIds, NotificationType.Payment, title, body, {
        titleAr,
        priority: NotificationPriority.Low,
        data: { paymentId, studentId, receiptNumber, type: 'payment_received' },
        actionUrl: `/payments/${paymentId}/receipt`,
      });

      this.logger.log(
        `Payment received notification sent for student ${studentId}`,
        'onPaymentReceived',
      );
    });
  }

  /**
   * Format currency amount
   */
  private async formatCurrency(amount: number, studentId: string): Promise<string> {
    const student = await this.prisma.students.findFirstOrThrow({ where: { id: studentId }, select: { schoolId: true } });
    const currency = await resolveSchoolCurrency(this.prisma, student.schoolId);
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
    }).format(amount);
  }
}
