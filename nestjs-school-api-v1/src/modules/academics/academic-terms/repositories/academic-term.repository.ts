import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AcademicTermRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.AcademicTermsCreateInput, tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    return client.academicTerms.create({ data });
  }

  async update(id: string, data: Prisma.AcademicTermsUpdateInput, tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    return client.academicTerms.update({
      where: { id },
      data,
    });
  }

  async findById(id: string) {
    return this.prisma.academicTerms.findUnique({
      where: { id },
    });
  }

  async findAllByYear(academicYearId: string, schoolId?: string) {
    return this.prisma.academicTerms.findMany({
      where: {
        academicYearId,
        isDeleted: false,
        ...(schoolId ? { schoolId } : {}),
      },
      orderBy: { startDate: 'asc' },
    });
  }

  async findCurrentByYear(academicYearId: string, schoolId: string) {
    const now = new Date();
    return this.prisma.academicTerms.findFirst({
      where: {
        academicYearId,
        schoolId,
        status: 'active',
        isDeleted: false,
        startDate: { lte: now },
        endDate: { gte: now },
      },
      orderBy: { startDate: 'asc' },
    });
  }

  async softDelete(id: string, deletedBy: string, tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    return client.academicTerms.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy,
      },
    });
  }
}
