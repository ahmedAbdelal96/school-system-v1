import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';

export type NotificationPolicy = {
  notificationInAppEnabled: boolean;
  notificationPushEnabled: boolean;
  notificationEmailEnabled: boolean;
  notificationSmsEnabled: boolean;
};

const select = {
  notificationInAppEnabled: true,
  notificationPushEnabled: true,
  notificationEmailEnabled: true,
  notificationSmsEnabled: true,
} as const;

@Injectable()
export class NotificationPolicyService {
  private readonly cache = new Map<string, { expires: number; value: NotificationPolicy }>();
  constructor(private readonly prisma: PrismaService) {}

  async get(schoolId: string): Promise<NotificationPolicy> {
    const cached = this.cache.get(schoolId);
    if (cached && cached.expires > Date.now()) return cached.value;
    const value = await this.prisma.schoolSettings.findUnique({ where: { schoolId }, select });
    if (!value) throw new NotFoundException('School settings not found');
    // Bound the process-local cache; other processes refresh within five seconds.
    if (this.cache.size >= 500) this.cache.clear();
    this.cache.set(schoolId, { value, expires: Date.now() + 5000 });
    return value;
  }

  async update(schoolId: string, values: Partial<NotificationPolicy>): Promise<NotificationPolicy> {
    const updated = await this.prisma.schoolSettings.updateMany({ where: { schoolId }, data: values });
    if (!updated.count) throw new NotFoundException('School settings not found');
    this.cache.delete(schoolId);
    return this.get(schoolId);
  }
}
