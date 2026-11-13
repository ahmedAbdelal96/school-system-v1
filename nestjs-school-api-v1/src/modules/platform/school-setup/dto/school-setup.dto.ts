import { IsIn, IsObject, IsOptional, IsString } from 'class-validator';

export const SCHOOL_SETUP_STEPS = [
  'identity',
  'calendar',
  'structure',
  'grading',
  'modules',
  'review',
] as const;

export type SchoolSetupStep = (typeof SCHOOL_SETUP_STEPS)[number];

export class SaveSchoolSetupDto {
  @IsIn(SCHOOL_SETUP_STEPS)
  step!: SchoolSetupStep;

  @IsObject()
  data!: Record<string, unknown>;
}

export class CompleteSchoolSetupDto {
  @IsOptional()
  @IsString()
  locale?: string;
}
