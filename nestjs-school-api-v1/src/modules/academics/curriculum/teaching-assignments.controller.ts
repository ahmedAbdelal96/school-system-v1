import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import {
  BulkSaveAssignmentsDto,
  QueryCompletenessDto,
  QueryMatrixDto,
  QueryWorkloadDto,
} from './dto/curriculum.dto';
import { CurriculumScopeService } from './services/curriculum-scope.service';
import { TeachingAssignmentsService } from './services/teaching-assignments.service';

const ADMIN = {
  roles: ['Superadmin', 'ITSupport', 'Admin'],
  requireSchoolAccess: true,
};

/**
 * Teaching assignment administration: matrix, bulk save with warnings,
 * teacher weekly load, and class timetable completeness. Bound to the
 * authenticated school context; foreign ids read as 404.
 */
@ApiTags('Teaching Assignments')
@ApiBearerAuth()
@Controller('teaching-assignments')
export class TeachingAssignmentsController {
  constructor(
    private readonly assignments: TeachingAssignmentsService,
    private readonly scope: CurriculumScopeService,
  ) {}

  @Get('matrix')
  @Auth(ADMIN)
  @ApiOperation({
    summary: 'Assignment matrix: sections x curriculum subjects x current teacher/load',
  })
  matrix(@Query() query: QueryMatrixDto, @CurrentSchool() schoolId?: string) {
    return this.assignments.matrix(
      this.scope.requireSchool(schoolId),
      query.academicYearId,
      query.termId,
      query.gradeLevelId,
    );
  }

  @Post('bulk')
  @Auth(ADMIN)
  @ApiOperation({
    summary: 'Save matrix cells; teacherId=null removes. Returns warnings, never blocks on them',
  })
  bulkSave(@Body() dto: BulkSaveAssignmentsDto, @CurrentSchool() schoolId?: string) {
    return this.assignments.bulkSave(this.scope.requireSchool(schoolId), dto);
  }

  @Get('workload')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Weekly assigned load per teacher against the school limit' })
  workload(@Query() query: QueryWorkloadDto, @CurrentSchool() schoolId?: string) {
    return this.assignments.workload(
      this.scope.requireSchool(schoolId),
      query.academicYearId,
      query.termId,
      query.maxWeeklyPeriods,
    );
  }

  @Get('completeness/:classId')
  @Auth(ADMIN)
  @ApiOperation({
    summary: 'Class timetable completeness vs grade curriculum (required/scheduled/missing)',
  })
  completeness(
    @Param('classId') classId: string,
    @Query() query: QueryCompletenessDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.assignments.completeness(
      this.scope.requireSchool(schoolId),
      classId,
      query.academicYearId,
      query.termId,
    );
  }
}
