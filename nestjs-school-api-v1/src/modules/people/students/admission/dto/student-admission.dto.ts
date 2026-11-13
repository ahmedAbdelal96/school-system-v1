import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const STUDENT_ADMISSION_STATUSES = [
  'draft',
  'pending_documents',
  'enrolled',
  'withdrawn',
  'graduated',
] as const;
export type StudentAdmissionStatus = (typeof STUDENT_ADMISSION_STATUSES)[number];

export class InlineGuardianDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  nameAr?: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

export class StudentAdmissionGuardianDto {
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InlineGuardianDto)
  create?: InlineGuardianDto;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  relationship?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class CreateStudentAdmissionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  nameAr?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  nationality?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  nationalId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  admissionNumber?: string;

  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @IsOptional()
  @IsUUID()
  classId?: string;

  @IsOptional()
  @IsIn(STUDENT_ADMISSION_STATUSES)
  admissionStatus?: StudentAdmissionStatus;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  admissionKey?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StudentAdmissionGuardianDto)
  guardians?: StudentAdmissionGuardianDto[];
}

export class CheckStudentAdmissionDuplicatesDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  nationalId?: string;

  @IsOptional()
  @IsString()
  admissionNumber?: string;
}

export class UpdateStudentAdmissionStatusDto {
  @IsIn(STUDENT_ADMISSION_STATUSES)
  status!: StudentAdmissionStatus;
}
