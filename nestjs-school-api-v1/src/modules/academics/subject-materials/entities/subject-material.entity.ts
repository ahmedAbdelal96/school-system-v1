import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MaterialType } from '../../../../shared/constants/material-types.enum';

export class SubjectMaterialEntity {
  @ApiProperty({
    description: 'Material ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  subjectId?: string;

  @ApiPropertyOptional({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  teacherId?: string;

  @ApiProperty({
    description: 'Material title',
    example: 'Introduction to Algebra',
  })
  title: string;

  @ApiPropertyOptional({
    description: 'Material title in Arabic',
    example: 'مقدمة في الجبر',
  })
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'Material description',
    example: 'Comprehensive guide to basic algebraic concepts',
  })
  description?: string;

  @ApiProperty({
    description: 'Material type',
    enum: MaterialType,
    example: MaterialType.PDF,
  })
  materialType: MaterialType;

  @ApiPropertyOptional({
    description: 'File URL for uploaded materials',
    example: '/uploads/materials/algebra-guide.pdf',
  })
  fileUrl?: string;

  @ApiPropertyOptional({
    description: 'External URL for links',
    example: 'https://youtube.com/watch?v=example',
  })
  externalUrl?: string;

  @ApiPropertyOptional({
    description: 'File size in bytes',
    example: 2048576,
  })
  fileSize?: number;

  @ApiPropertyOptional({
    description: 'View count',
    example: 150,
    default: 0,
  })
  viewCount?: number;

  @ApiPropertyOptional({
    description: 'Download count',
    example: 45,
    default: 0,
  })
  downloadCount?: number;

  @ApiPropertyOptional({
    description: 'Whether the material is visible to students',
    example: true,
  })
  isVisible?: boolean;

  @ApiPropertyOptional({
    description: 'Upload timestamp',
    example: '2024-11-17T10:30:00Z',
  })
  uploadedAt?: Date;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-11-17T10:30:00Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-11-17T10:30:00Z',
  })
  updatedAt?: Date;

  // Related data
  @ApiPropertyOptional({
    description: 'Subject name',
    example: 'Mathematics',
  })
  subjectName?: string;

  @ApiPropertyOptional({
    description: 'Subject name in Arabic',
    example: 'الرياضيات',
  })
  subjectNameAr?: string;

  @ApiPropertyOptional({
    description: 'Teacher name',
    example: 'Dr. Ahmed Mohamed',
  })
  teacherName?: string;

  @ApiPropertyOptional({
    description: 'Teacher name in Arabic',
    example: 'د. أحمد محمد',
  })
  teacherNameAr?: string;

  constructor(partial?: Partial<SubjectMaterialEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}

export class SubjectMaterialsListResponse {
  @ApiProperty({
    type: [SubjectMaterialEntity],
    description: 'List of subject materials',
  })
  data: SubjectMaterialEntity[];

  @ApiProperty({
    description: 'Total number of materials',
    example: 150,
  })
  total: number;

  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  limit: number;
}

export class SubjectMaterialStatsEntity {
  @ApiProperty({
    description: 'Total materials count',
    example: 25,
  })
  totalMaterials: number;

  @ApiProperty({
    description: 'Visible materials count',
    example: 20,
  })
  visibleMaterials: number;

  @ApiProperty({
    description: 'Hidden materials count',
    example: 5,
  })
  hiddenMaterials: number;

  @ApiProperty({
    description: 'Total views across all materials',
    example: 1250,
  })
  totalViews: number;

  @ApiProperty({
    description: 'Total downloads across all materials',
    example: 340,
  })
  totalDownloads: number;

  @ApiProperty({
    description: 'Materials by type',
    example: {
      PDF: 10,
      Video: 8,
      Link: 5,
      Image: 2,
    },
  })
  materialsByType: Record<string, number>;

  @ApiProperty({
    description: 'Recently uploaded materials',
    type: [SubjectMaterialEntity],
  })
  recentUploads: SubjectMaterialEntity[];
}
