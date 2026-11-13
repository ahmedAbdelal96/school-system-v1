import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, LibraryBooks } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';

// Transaction type extracted from Prisma's $transaction callback
export type PrismaTransaction = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class LibraryBookRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(LibraryBookRepository.name);
  }

  // -------------------------------------------------------
  // Default includes for book queries
  // -------------------------------------------------------
  private defaultIncludes(): Prisma.LibraryBooksInclude {
    return {
      schools: { select: { id: true, name: true, nameAr: true } },
    };
  }

  private withBorrowRecords(): Prisma.LibraryBooksInclude {
    return {
      ...this.defaultIncludes(),
      borrowRecords: {
        orderBy: { borrowDate: 'desc' as const },
        include: {
          students: {
            include: {
              users: {
                select: { fullName: true, nameAr: true, avatar: true },
              },
              gradeLevels: { select: { name: true, nameAr: true } },
              classes: { select: { name: true, nameAr: true } },
            },
          },
        },
      },
      _count: { select: { borrowRecords: true } },
    };
  }

  // -------------------------------------------------------
  // CREATE
  // -------------------------------------------------------
  async create(
    data: Prisma.LibraryBooksCreateInput,
    tx?: PrismaTransaction,
  ): Promise<LibraryBooks> {
    const client = tx || this.prisma;
    return client.libraryBooks.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  async createMany(
    data: Prisma.LibraryBooksCreateManyInput[],
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.libraryBooks.createMany({
      data,
      skipDuplicates: true,
    });
  }

  // -------------------------------------------------------
  // READ - Single
  // -------------------------------------------------------
  async findById(id: string): Promise<LibraryBooks | null> {
    return this.prisma.libraryBooks.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async findByIdAndSchool(id: string, schoolId: string): Promise<LibraryBooks | null> {
    return this.prisma.libraryBooks.findFirst({
      where: { id, schoolId },
      include: this.defaultIncludes(),
    });
  }

  async findByIdWithDetails(id: string, schoolId: string): Promise<LibraryBooks | null> {
    return this.prisma.libraryBooks.findFirst({
      where: { id, schoolId },
      include: this.withBorrowRecords(),
    });
  }

  async findByIsbn(isbn: string, schoolId: string): Promise<LibraryBooks | null> {
    return this.prisma.libraryBooks.findFirst({
      where: { isbn, schoolId },
    });
  }

  // -------------------------------------------------------
  // READ - Multiple
  // -------------------------------------------------------
  async findMany(
    where: Prisma.LibraryBooksWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.LibraryBooksOrderByWithRelationInput,
    includeCount = false,
  ): Promise<LibraryBooks[]> {
    return this.prisma.libraryBooks.findMany({
      where,
      skip,
      take,
      orderBy,
      include: {
        ...this.defaultIncludes(),
        ...(includeCount && { _count: { select: { borrowRecords: true } } }),
      },
    });
  }

  async count(where: Prisma.LibraryBooksWhereInput): Promise<number> {
    return this.prisma.libraryBooks.count({ where });
  }

  // -------------------------------------------------------
  // UPDATE
  // -------------------------------------------------------
  async update(
    id: string,
    data: Prisma.LibraryBooksUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<LibraryBooks> {
    const client = tx || this.prisma;
    return client.libraryBooks.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  // -------------------------------------------------------
  // DELETE (hard delete - no soft delete fields in schema)
  // -------------------------------------------------------
  async delete(id: string, tx?: PrismaTransaction): Promise<LibraryBooks> {
    const client = tx || this.prisma;
    return client.libraryBooks.delete({
      where: { id },
    });
  }

  async deleteMany(
    where: Prisma.LibraryBooksWhereInput,
    tx?: PrismaTransaction,
  ): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.libraryBooks.deleteMany({ where });
  }
}
