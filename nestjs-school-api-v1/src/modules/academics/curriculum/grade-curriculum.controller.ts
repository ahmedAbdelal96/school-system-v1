import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import {
  BulkSaveCurriculumDto,
  CopyCurriculumDto,
  CreateCurriculumDto,
  QueryCurriculumDto,
  UpdateCurriculumDto,
} from './dto/curriculum.dto';
import { CurriculumScopeService } from './services/curriculum-scope.service';
import { GradeCurriculumService } from './services/grade-curriculum.service';

const ADMIN = {
  roles: ['Superadmin', 'ITSupport', 'Admin'],
  requireSchoolAccess: true,
};

/**
 * Grade curriculum (منهج صف) administration. Every route is bound to the
 * authenticated school context; ids from another school read as 404.
 */
@ApiTags('Grade Curriculum')
@ApiBearerAuth()
@Controller('grade-level-curriculum')
export class GradeCurriculumController {
  constructor(
    private readonly curriculum: GradeCurriculumService,
    private readonly scope: CurriculumScopeService,
  ) {}

  @Get()
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Curriculum of a grade level for an academic year' })
  list(@Query() query: QueryCurriculumDto, @CurrentSchool() schoolId?: string) {
    return this.curriculum.list(
      this.scope.requireSchool(schoolId),
      query.gradeLevelId,
      query.academicYearId,
    );
  }

  @Post()
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Add one subject to a grade curriculum' })
  create(@Body() dto: CreateCurriculumDto, @CurrentSchool() schoolId?: string) {
    return this.curriculum.create(this.scope.requireSchool(schoolId), dto);
  }

  @Post('bulk')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Save the whole curriculum grid of a grade/year (upsert)' })
  bulkSave(@Body() dto: BulkSaveCurriculumDto, @CurrentSchool() schoolId?: string) {
    return this.curriculum.bulkSave(this.scope.requireSchool(schoolId), dto);
  }

  @Post('copy')
  @Auth(ADMIN)
  @ApiOperation({
    summary: 'Copy curriculum from another grade/year (preview | skip | overwrite)',
  })
  copy(@Body() dto: CopyCurriculumDto, @CurrentSchool() schoolId?: string) {
    return this.curriculum.copy(this.scope.requireSchool(schoolId), dto);
  }

  @Patch(':id')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Update one curriculum row' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCurriculumDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.curriculum.update(this.scope.requireSchool(schoolId), id, dto);
  }

  @Delete(':id')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Remove one subject from a grade curriculum' })
  remove(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    return this.curriculum.remove(this.scope.requireSchool(schoolId), id);
  }
}
