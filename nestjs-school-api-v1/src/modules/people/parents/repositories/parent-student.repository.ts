import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, ParentStudents } from '@prisma/client';
import { PrismaTransaction } from './parent.repository';

export interface ParentStudentWithDetails extends ParentStudents {
  students?: {
    id: string;
    userId: string;
    studentCode: string;
    classId: string | null;
    gradeLevelId: string | null;
    status: string;
    users?: {
      fullName: string;
      nameAr: string | null;
      avatar: string | null;
      email: string | null;
      phone: string | null;
    } | null;
    classes?: {
      id: string;
      name: string;
      nameAr: string | null;
    } | null;
    gradeLevels?: {
      id: string;
      name: string;
      nameAr: string | null;
    } | null;
  } | null;
  users?: {
    id: string;
    fullName: string;
    nameAr: string | null;
    email: string | null;
    phone: string | null;
  } | null;
}

@Injectable()
export class ParentStudentRepository {
  private readonly includeStudentDetails = {
    students: {
      select: {
        id: true,
        userId: true,
        studentCode: true,
        classId: true,
        gradeLevelId: true,
        status: true,
        users: {
          select: {
            fullName: true,
            nameAr: true,
            avatar: true,
            email: true,
            phone: true,
          },
        },
        classes: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        gradeLevels: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
    },
  };

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a parent-student link
   */
  async create(
    data: Prisma.ParentStudentsUncheckedCreateInput,
    tx?: PrismaTransaction,
  ): Promise<ParentStudents> {
    const client = tx || this.prisma;
    return client.parentStudents.create({ data });
  }

  /**
   * Find link by parent and student
   */
  async findByParentAndStudent(
    parentId: string,
    studentId: string,
    schoolId?: string,
  ): Promise<ParentStudents | null> {
    return this.prisma.parentStudents.findFirst({
      where: { parentId, studentId, schoolId },
    });
  }

  /**
   * Find all students for a parent
   */
  async findStudentsByParentId(
    parentId: string,
    schoolId?: string,
  ): Promise<ParentStudentWithDetails[]> {
    return this.prisma.parentStudents.findMany({
      where: { parentId, schoolId },
      include: this.includeStudentDetails,
    });
  }

  /**
   * Find all parents for a student
   */
  async findParentsByStudentId(studentId: string): Promise<ParentStudentWithDetails[]> {
    return this.prisma.parentStudents.findMany({
      where: { studentId },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            phone: true,
          },
        },
      },
    });
  }

  /**
   * Find all guardian links for a student in a school.
   * Relationship matching is normalized by the validation service so legacy
   * values such as "Father" and new values such as "FATHER" are equivalent.
   */
  async findByStudentAndSchool(
    studentId: string,
    schoolId: string,
  ): Promise<Pick<ParentStudents, 'id' | 'relationship'>[]> {
    return this.prisma.parentStudents.findMany({
      where: { studentId, schoolId },
      select: { id: true, relationship: true },
    });
  }

  /**
   * Count linked students for a parent
   */
  async countByParentId(parentId: string, schoolId?: string): Promise<number> {
    return this.prisma.parentStudents.count({
      where: { parentId, schoolId },
    });
  }

  /**
   * Delete a parent-student link
   */
  async delete(id: string, tx?: PrismaTransaction): Promise<void> {
    const client = tx || this.prisma;
    await client.parentStudents.delete({
      where: { id },
    });
  }

  /**
   * Delete by parent and student IDs
   */
  async deleteByParentAndStudent(
    parentId: string,
    studentId: string,
    tx?: PrismaTransaction,
  ): Promise<void> {
    const client = tx || this.prisma;
    const link = await this.findByParentAndStudent(parentId, studentId);
    if (link) {
      await client.parentStudents.delete({
        where: { id: link.id },
      });
    }
  }

  /**
   * Check if student exists and belongs to school
   */
  async getStudent(studentId: string): Promise<{
    id: string;
    schoolId: string;
    isDeleted: boolean;
  } | null> {
    return this.prisma.students.findUnique({
      where: { id: studentId },
      select: { id: true, schoolId: true, isDeleted: true },
    });
  }

  /**
   * Get student IDs for a parent (simple list)
   */
  async getStudentIds(parentId: string, schoolId?: string): Promise<string[]> {
    const links = await this.prisma.parentStudents.findMany({
      where: { parentId, schoolId },
      select: { studentId: true },
    });
    return links.map((l) => l.studentId).filter((id): id is string => id !== null);
  }

  /**
   * Get parent IDs for a student (simple list)
   */
  async getParentUserIds(studentId: string, schoolId?: string): Promise<string[]> {
    const links = await this.prisma.parentStudents.findMany({
      where: { studentId, schoolId },
      select: { parentId: true },
    });
    return links.map((l) => l.parentId).filter((id): id is string => id !== null);
  }
}
