import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  CopyDayStructureDto,
  CreateDayStructureDto,
  CreateRoomDto,
  DayPeriodDto,
  UpdateDayStructureDto,
  UpdateRoomDto,
} from '../dto/timetable-editor.dto';
import { DAY_NAMES_AR, timeToMinutes } from './timetable-grid';

/**
 * Day structures (هيكل اليوم) and rooms (القاعات) for the timetable
 * grid editor. Everything is bound to the authenticated school;
 * foreign ids read as 404. A structure referenced by an approved /
 * published / archived version cannot have its days or periods
 * changed in place — copying it is the supported path, so a published
 * grid never silently changes meaning.
 */
@Injectable()
export class DayStructureService {
  constructor(private readonly prisma: PrismaService) {}

  // ------------------------------------------------------------------
  // Validation
  // ------------------------------------------------------------------

  private validateWorkingDays(workingDays: string[]): string[] {
    const unique = [...new Set(workingDays)];
    if (unique.length === 0) {
      throw new BadRequestException('اختر يوم عمل واحدًا على الأقل لهيكل اليوم');
    }
    // Keep a stable Sunday-first display order regardless of input order.
    const order = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return unique.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  private validatePeriods(periods: DayPeriodDto[]): DayPeriodDto[] {
    const sorted = [...periods].sort((a, b) => a.order - b.order);
    const orders = new Set<number>();
    for (const period of sorted) {
      if (orders.has(period.order)) {
        throw new BadRequestException(`ترتيب الحصة ${period.order} مكرر في هيكل اليوم`);
      }
      orders.add(period.order);
      if (timeToMinutes(period.startTime) >= timeToMinutes(period.endTime)) {
        throw new BadRequestException(
          `الحصة ${period.order}: وقت البداية (${period.startTime}) يجب أن يكون قبل وقت النهاية (${period.endTime})`,
        );
      }
    }
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const current = sorted[i];
      if (timeToMinutes(current.startTime) < timeToMinutes(prev.endTime)) {
        throw new BadRequestException(
          `الحصة ${current.order} (${current.startTime}–${current.endTime}) تتداخل زمنيًا مع الحصة ${prev.order} (${prev.startTime}–${prev.endTime}) — رتّب الحصص والفسح بلا تداخل`,
        );
      }
    }
    if (!sorted.some((period) => !period.isBreak)) {
      throw new BadRequestException('هيكل اليوم يحتاج حصة تدريس واحدة على الأقل، لا فسحًا فقط');
    }
    return sorted;
  }

  private serialize(structure: any) {
    return {
      id: structure.id,
      name: structure.name,
      // Contract field name; there is no stage entity in the schema,
      // the value is the GradeLevels.stage enum.
      stageId: structure.stage ?? null,
      stage: structure.stage ?? null,
      workingDays: structure.workingDays,
      workingDaysAr: (structure.workingDays as string[]).map((day) => DAY_NAMES_AR[day] ?? day),
      isDefault: structure.isDefault,
      periods: [...(structure.periods ?? [])]
        .sort((a: any, b: any) => a.order - b.order)
        .map((period: any) => ({
          order: period.order,
          label: period.label ?? null,
          startTime: period.startTime,
          endTime: period.endTime,
          isBreak: period.isBreak,
        })),
      createdAt: structure.createdAt,
      updatedAt: structure.updatedAt,
    };
  }

  private async loadStructure(schoolId: string, id: string) {
    const structure = await this.prisma.timetableDayStructures.findFirst({
      where: { id, schoolId },
      include: { periods: { orderBy: { order: 'asc' } } },
    });
    if (!structure) {
      throw new NotFoundException('هيكل اليوم غير موجود في هذه المدرسة');
    }
    return structure;
  }

  // ------------------------------------------------------------------
  // Day structures CRUD
  // ------------------------------------------------------------------

  async listDayStructures(schoolId: string, stageId?: string) {
    const structures = await this.prisma.timetableDayStructures.findMany({
      where: { schoolId, ...(stageId ? { stage: stageId as any } : {}) },
      include: { periods: { orderBy: { order: 'asc' } } },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return structures.map((structure) => this.serialize(structure));
  }

  async createDayStructure(schoolId: string, dto: CreateDayStructureDto) {
    const workingDays = this.validateWorkingDays(dto.workingDays);
    const periods = this.validatePeriods(dto.periods);
    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.timetableDayStructures.updateMany({
          where: { schoolId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.timetableDayStructures.create({
        data: {
          schoolId,
          name: dto.name.trim(),
          stage: (dto.stageId as any) ?? null,
          workingDays,
          isDefault: dto.isDefault ?? false,
          periods: {
            create: periods.map((period) => ({
              schoolId,
              order: period.order,
              label: period.label?.trim() || null,
              startTime: period.startTime,
              endTime: period.endTime,
              isBreak: period.isBreak ?? false,
            })),
          },
        },
        include: { periods: { orderBy: { order: 'asc' } } },
      });
    });
    return this.serialize(created);
  }

  async updateDayStructure(schoolId: string, id: string, dto: UpdateDayStructureDto) {
    const existing = await this.loadStructure(schoolId, id);
    const changesShape = dto.workingDays !== undefined || dto.periods !== undefined;

    if (changesShape) {
      const lockedVersions = await this.prisma.timetableVersions.count({
        where: {
          schoolId,
          dayStructureId: id,
          status: { in: ['approved', 'published', 'archived'] },
        },
      });
      if (lockedVersions > 0) {
        throw new ConflictException(
          'هذا الهيكل مستخدم في نسخة جدول معتمدة/منشورة، فلا تُعدَّل أيامه أو حصصه مباشرة حتى لا يتغير معنى الجدول المنشور — انسخ الهيكل وعدّل النسخة',
        );
      }
    }

    const workingDays =
      dto.workingDays !== undefined ? this.validateWorkingDays(dto.workingDays) : undefined;
    const periods = dto.periods !== undefined ? this.validatePeriods(dto.periods) : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.timetableDayStructures.updateMany({
          where: { schoolId, isDefault: true, NOT: { id } },
          data: { isDefault: false },
        });
      }
      if (periods) {
        await tx.timetableDayPeriods.deleteMany({ where: { schoolId, dayStructureId: id } });
        await tx.timetableDayPeriods.createMany({
          data: periods.map((period) => ({
            schoolId,
            dayStructureId: id,
            order: period.order,
            label: period.label?.trim() || null,
            startTime: period.startTime,
            endTime: period.endTime,
            isBreak: period.isBreak ?? false,
          })),
        });
      }
      return tx.timetableDayStructures.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.stageId !== undefined ? { stage: (dto.stageId as any) ?? null } : {}),
          ...(workingDays !== undefined ? { workingDays } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
        include: { periods: { orderBy: { order: 'asc' } } },
      });
    });

    // Drafts built on the old shape may now hold cells outside it;
    // report them instead of silently keeping an invalid grid.
    let draftEntriesOutsideStructure = 0;
    if (changesShape) {
      const draftEntries = await this.prisma.timetableVersionEntries.findMany({
        where: {
          schoolId,
          versions: { dayStructureId: id, status: 'draft' },
        },
        select: { dayOfWeek: true, periodOrder: true },
      });
      const validDays = new Set(updated.workingDays);
      const validOrders = new Set(
        updated.periods.filter((p: any) => !p.isBreak).map((p: any) => p.order),
      );
      draftEntriesOutsideStructure = draftEntries.filter(
        (entry) => !validDays.has(entry.dayOfWeek) || !validOrders.has(entry.periodOrder),
      ).length;
    }

    return { ...this.serialize(updated), draftEntriesOutsideStructure };
  }

  async copyDayStructure(schoolId: string, id: string, dto: CopyDayStructureDto) {
    const source = await this.loadStructure(schoolId, id);
    const created = await this.prisma.timetableDayStructures.create({
      data: {
        schoolId,
        name: (dto.name?.trim() || `نسخة من ${source.name}`).slice(0, 100),
        stage: dto.stageId !== undefined ? ((dto.stageId as any) ?? null) : source.stage,
        workingDays: source.workingDays,
        isDefault: false,
        periods: {
          create: source.periods.map((period: any) => ({
            schoolId,
            order: period.order,
            label: period.label,
            startTime: period.startTime,
            endTime: period.endTime,
            isBreak: period.isBreak,
          })),
        },
      },
      include: { periods: { orderBy: { order: 'asc' } } },
    });
    return this.serialize(created);
  }

  async deleteDayStructure(schoolId: string, id: string) {
    await this.loadStructure(schoolId, id);
    const versions = await this.prisma.timetableVersions.count({
      where: { schoolId, dayStructureId: id },
    });
    if (versions > 0) {
      throw new ConflictException(
        `هيكل اليوم مستخدم في ${versions} نسخة جدول فلا يُحذف — احذف النسخ أولًا أو اترك الهيكل`,
      );
    }
    await this.prisma.timetableDayStructures.delete({ where: { id } });
    return { deleted: true, id };
  }

  /** Serialized structure or 404; used by the editor service. */
  async getDayStructure(schoolId: string, id: string) {
    return this.serialize(await this.loadStructure(schoolId, id));
  }

  // ------------------------------------------------------------------
  // Rooms CRUD
  // ------------------------------------------------------------------

  private serializeRoom(room: any) {
    return {
      id: room.id,
      name: room.name,
      nameAr: room.nameAr ?? null,
      capacity: room.capacity ?? null,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  async listRooms(schoolId: string) {
    const rooms = await this.prisma.timetableRooms.findMany({
      where: { schoolId, isDeleted: false },
      orderBy: { name: 'asc' },
    });
    return rooms.map((room) => this.serializeRoom(room));
  }

  async createRoom(schoolId: string, dto: CreateRoomDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.timetableRooms.findFirst({
      where: { schoolId, name: { equals: name, mode: 'insensitive' } },
    });
    if (existing && !existing.isDeleted) {
      throw new ConflictException(`توجد قاعة باسم «${name}» أصلًا في هذه المدرسة`);
    }
    if (existing?.isDeleted) {
      const revived = await this.prisma.timetableRooms.update({
        where: { id: existing.id },
        data: {
          isDeleted: false,
          deletedAt: null,
          nameAr: dto.nameAr ?? existing.nameAr,
          capacity: dto.capacity ?? existing.capacity,
        },
      });
      return this.serializeRoom(revived);
    }
    const created = await this.prisma.timetableRooms.create({
      data: { schoolId, name, nameAr: dto.nameAr ?? '', capacity: dto.capacity ?? null },
    });
    return this.serializeRoom(created);
  }

  async updateRoom(schoolId: string, id: string, dto: UpdateRoomDto) {
    const room = await this.prisma.timetableRooms.findFirst({
      where: { id, schoolId, isDeleted: false },
    });
    if (!room) throw new NotFoundException('القاعة غير موجودة في هذه المدرسة');
    if (dto.name !== undefined && dto.name.trim().toLowerCase() !== room.name.toLowerCase()) {
      const clash = await this.prisma.timetableRooms.findFirst({
        where: {
          schoolId,
          NOT: { id },
          name: { equals: dto.name.trim(), mode: 'insensitive' },
        },
      });
      if (clash) throw new ConflictException(`توجد قاعة باسم «${dto.name.trim()}» أصلًا`);
    }
    const updated = await this.prisma.timetableRooms.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.nameAr !== undefined ? { nameAr: dto.nameAr } : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
      },
    });
    return this.serializeRoom(updated);
  }

  async deleteRoom(schoolId: string, id: string) {
    const room = await this.prisma.timetableRooms.findFirst({
      where: { id, schoolId, isDeleted: false },
    });
    if (!room) throw new NotFoundException('القاعة غير موجودة في هذه المدرسة');
    const publishedUse = await this.prisma.timetableVersionEntries.count({
      where: { schoolId, roomId: id, versions: { status: 'published' } },
    });
    if (publishedUse > 0) {
      throw new ConflictException(
        `القاعة «${room.name}» مستخدمة في جدول منشور (${publishedUse} حصة) فلا تُحذف حتى يُنشر جدول لا يستخدمها`,
      );
    }
    await this.prisma.timetableRooms.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });
    return { deleted: true, id };
  }
}
