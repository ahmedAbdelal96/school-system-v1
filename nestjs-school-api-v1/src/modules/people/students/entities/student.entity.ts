import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StudentStatus } from '@prisma/client';
import { Exclude } from 'class-transformer';

export class StudentEntity {
  @ApiProperty({ description: 'Student ID' })
  id: string;

  @ApiProperty({ description: 'User ID' })
  userId: string;

  @ApiProperty({ description: 'School ID' })
  schoolId: string;

  @ApiProperty({ description: 'Stable student code unique within the school' })
  studentCode: string;

  @ApiPropertyOptional({ description: 'Grade Level ID' })
  gradeLevelId: string | null;

  @ApiProperty({ description: 'Class ID' })
  classId: string | null;

  @ApiPropertyOptional({ enum: ['assigned', 'pending', 'unassigned'] })
  currentPlacementStatus?: 'assigned' | 'pending' | 'unassigned';

  @ApiProperty({ description: 'Student status', enum: StudentStatus })
  status: StudentStatus;

  @ApiProperty({ description: 'Is deleted' })
  @Exclude()
  isDeleted: boolean;

  @ApiProperty({ description: 'Created at' })
  createdAt: Date;

  @ApiProperty({ description: 'Updated at' })
  updatedAt: Date;

  @ApiProperty({ description: 'Deleted at' })
  @Exclude()
  deletedAt: Date | null;

  @ApiProperty({ description: 'Deleted by' })
  @Exclude()
  deletedBy: string | null;

  // Relations (optional, loaded when needed)
  @ApiProperty({ description: 'User information', required: false })
  user?: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    avatar: string | null;
  };

  @ApiProperty({ description: 'School information', required: false })
  school?: {
    id: string;
    name: string;
    nameAr: string | null;
  };

  @ApiProperty({ description: 'Class information', required: false })
  class?: {
    id: string;
    name: string;
    nameAr: string | null;
  };

  @ApiProperty({ description: 'Grade level information', required: false })
  gradeLevel?: {
    id: string;
    name: string;
    nameAr: string | null;
  };

  constructor(partial: Partial<StudentEntity>) {
    Object.assign(this, partial);
  }
}
