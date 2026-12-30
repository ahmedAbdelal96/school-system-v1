import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Request,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AcademicYearService } from './services/academic-year.service';
import { AcademicYearQueryService } from './services/academic-year-query.service';
import {
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
  QueryAcademicYearsDto,
  CloseAcademicYearDto,
} from './dto';
import { YearCloseService } from './services/year-close.service';
import { actorFromRequest } from '../assessment/services/assessment-actor';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import {
  ApiCreateAcademicYear,
  ApiFindAllAcademicYears,
  ApiFindOneAcademicYear,
  ApiUpdateAcademicYear,
  ApiDeleteAcademicYear,
  ApiGetCurrentAcademicYear,
} from './decorators/academic-year-swagger.decorator';

/**
 * Academic Years Controller (Clean Version)
 *
 * **Architectural Improvements**:
 * ✅ Swagger decorators extracted to separate file
 * ✅ Services split into CRUD and Query services
 * ✅ Controller is THIN (only routing logic)
 *
 * **Responsibilities**:
 * - Route HTTP requests to appropriate services
 * - Apply authentication/authorization decorators
 * - Extract request parameters
 *
 * **NOT Responsible For**:
 * - ❌ Business logic → Services
 * - ❌ Validation → ValidationService
 * - ❌ Documentation → Swagger decorators
 *
 * **Benefits**:
 * - Controller file is ~100 lines (was ~255 lines)
 * - Easy to read and understand
 * - Swagger docs are reusable
 */
@ApiTags('Academic Years')
@ApiBearerAuth('JWT-auth')
@Controller('academic-years')
export class AcademicYearsController {
  constructor(
    private readonly academicYearService: AcademicYearService,
    private readonly queryService: AcademicYearQueryService,
    private readonly yearCloseService: YearCloseService,
  ) {}

  /**
   * Create new academic year
   */
  @Post()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateAcademicYear()
  create(@Body() createDto: CreateAcademicYearDto, @CurrentSchool() schoolId?: string) {
    if (schoolId && createDto.schoolId && createDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.academicYearService.create({
      ...createDto,
      schoolId: schoolId ?? createDto.schoolId,
    });
  }

  /**
   * Get all academic years with filtering and pagination
   */
  @Get()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'] })
  @ApiFindAllAcademicYears()
  findAll(@Query() query: QueryAcademicYearsDto, @CurrentSchool() schoolId?: string) {
    return this.queryService.findAll({
      ...query,
      schoolId,
    });
  }

  /**
   * Get current academic year for a school
   */
  @Get('current')
  @Auth()
  @ApiGetCurrentAcademicYear()
  getCurrentYear(@CurrentSchool() schoolId: string) {
    return this.queryService.getCurrentYear(schoolId);
  }

  /**
   * Get single academic year by ID
   */
  @Get(':id')
  @Auth()
  @ApiFindOneAcademicYear()
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.queryService.findOne(id, user);
  }

  /**
   * Update academic year
   */
  @Patch(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiUpdateAcademicYear()
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateAcademicYearDto,
    @CurrentSchool() schoolId?: string,
  ) {
    if (schoolId && updateDto.schoolId && updateDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }
    return this.academicYearService.update(
      id,
      { ...updateDto, schoolId: schoolId ?? updateDto.schoolId },
      schoolId,
    );
  }

  /**
   * Delete academic year (Soft Delete)
   *
   * **Important**: This performs a SOFT delete (marks as deleted, doesn't remove)
   * - Data is preserved for recovery
   * - Audit trail is maintained
   */
  @Delete(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  @HttpCode(HttpStatus.OK)
  @ApiDeleteAcademicYear()
  remove(@Param('id') id: string, @CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    return this.academicYearService.remove(id, user.id, schoolId);
  }

  /**
   * Restore soft-deleted academic year
   *
   * **Admin Feature**: Recover accidentally deleted academic year
   */
  @Post(':id/restore')
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  @HttpCode(HttpStatus.OK)
  restore(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    return this.academicYearService.restore(id, schoolId);
  }

  // ---- Year close + promotion (إغلاق سنة وترحيل) ---------------------
  // Admin-only, school-scoped; Arabic errors. Route order matters:
  // these literal sub-routes sit before ':id' handlers below them in
  // Nest matching only by path shape, so they never clash with GET :id.

  @Get(':id/close-checks')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], requireSchoolAccess: true })
  closeChecks(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.yearCloseService.closeChecks(
      this.yearCloseService.requireSchool(schoolId),
      actorFromRequest(req),
      id,
    );
  }

  @Get(':id/promotion-preview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], requireSchoolAccess: true })
  promotionPreview(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.yearCloseService.promotionPreview(
      this.yearCloseService.requireSchool(schoolId),
      actorFromRequest(req),
      id,
    );
  }

  @Post(':id/close')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.OK)
  closeYear(
    @Param('id') id: string,
    @Body() dto: CloseAcademicYearDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.yearCloseService.close(
      this.yearCloseService.requireSchool(schoolId),
      actorFromRequest(req),
      id,
      dto,
    );
  }

  @Get(':id/close-record')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], requireSchoolAccess: true })
  closeRecord(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.yearCloseService.closeRecord(
      this.yearCloseService.requireSchool(schoolId),
      actorFromRequest(req),
      id,
    );
  }
}
