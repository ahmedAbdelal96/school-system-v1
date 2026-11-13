import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { CreateClassDto, QueryClassesDto, UpdateClassDto } from './dto';
import { ClassService } from './services/class.service';
import { ClassQueryService } from './services/class-query.service';
import {
  ApiCreateClass,
  ApiGetClasses,
  ApiGetClass,
  ApiUpdateClass,
  ApiDeleteClass,
  ApiRestoreClass,
  ApiGetClassesBySchool,
  ApiGetClassesByGradeLevel,
  ApiCheckClassCapacity,
  ApiCanAcceptStudents,
  ApiCheckClassAccess,
} from './decorators/class-swagger.decorator';

/**
 * ============================================================================
 * CLASSES CONTROLLER
 * ============================================================================
 *
 * **Purpose**: HTTP routing layer ONLY
 *
 * **Responsibilities**:
 * - Route HTTP requests to appropriate services
 * - Extract parameters from request
 * - Format success responses
 * - Apply Swagger documentation
 * - NO business logic (delegated to services)
 *
 * **Benefits of Simplified Controller**:
 * ✅ Routing only (~200 lines vs 250+ lines)
 * ✅ Clean separation of concerns
 * ✅ Easy to test
 * ✅ Swagger docs centralized in decorators
 * ✅ Service layer handles all logic
 *
 * **Architecture**:
 * - ClassService → CRUD operations (Create, Update, Delete, Restore)
 * - ClassQueryService → Read operations (Find, Search, List, Capacity checks)
 * - ClassBulkService → Bulk operations (future)
 *
 * **Authorization**:
 * - All endpoints require authentication
 * - Admin/Superadmin/ITSupport roles
 * - School-level access control
 *
 * ============================================================================
 */

@ApiTags('Classes')
@ApiBearerAuth()
@Controller('classes')
export class ClassesController {
  constructor(
    private readonly classService: ClassService,
    private readonly queryService: ClassQueryService,
  ) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiCreateClass()
  async create(@Body() createDto: CreateClassDto, @CurrentSchool() schoolId?: string) {
    if (schoolId && createDto.schoolId && createDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    const classEntity = await this.classService.create({
      ...createDto,
      schoolId: schoolId ?? createDto.schoolId,
    });
    return {
      success: true,
      data: classEntity,
      message: 'Class created successfully',
    };
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
  })
  @ApiGetClasses()
  async findAll(@Query() query: QueryClassesDto, @CurrentSchool() schoolId?: string) {
    const result = await this.queryService.findAll({
      ...query,
      schoolId,
    });
    return {
      success: true,
      data: result.data,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      message: 'Classes retrieved successfully',
    };
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiGetClass()
  async findOne(@Param('id') id: string) {
    const classEntity = await this.queryService.findOne(id, true);
    return {
      success: true,
      data: classEntity,
      message: 'Class retrieved successfully',
    };
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiUpdateClass()
  async update(@Param('id') id: string, @Body() updateDto: UpdateClassDto) {
    const classEntity = await this.classService.update(id, updateDto);
    return {
      success: true,
      data: classEntity,
      message: 'Class updated successfully',
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiDeleteClass()
  async remove(@Param('id') id: string, @Request() req: any) {
    const deletedBy = req.user?.id;
    const result = await this.classService.remove(id, deletedBy);
    return {
      success: true,
      message: result.message,
    };
  }

  @Post(':id/restore')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiRestoreClass()
  async restore(@Param('id') id: string) {
    const classEntity = await this.classService.restore(id);
    return {
      success: true,
      data: classEntity,
      message: 'Class restored successfully',
    };
  }

  // =========================================================================
  // QUERY OPERATIONS (Helper Endpoints)
  // =========================================================================

  @Get('school')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiGetClassesBySchool()
  async findBySchool(@CurrentSchool() schoolId: string) {
    const classes = await this.queryService.findBySchool(schoolId);
    return {
      success: true,
      data: classes,
      message: 'Classes retrieved successfully',
    };
  }

  @Get('grade-level/:gradeLevelId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiGetClassesByGradeLevel()
  async findByGradeLevel(@Param('gradeLevelId') gradeLevelId: string) {
    const classes = await this.queryService.findByGradeLevel(gradeLevelId);
    return {
      success: true,
      data: classes,
      message: 'Classes retrieved successfully',
    };
  }

  // =========================================================================
  // CAPACITY OPERATIONS
  // =========================================================================

  @Get(':id/capacity')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiCheckClassCapacity()
  async checkCapacity(@Param('id') id: string) {
    const capacity = await this.queryService.checkCapacity(id);
    return {
      success: true,
      data: capacity,
      message: 'Capacity information retrieved successfully',
    };
  }

  @Get(':id/can-accept-students')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiCanAcceptStudents()
  async canAcceptStudents(@Param('id') id: string, @Query('count') count?: number) {
    const additionalStudents = count ? parseInt(count.toString(), 10) : 1;
    const canAccept = await this.queryService.canAcceptStudents(id, additionalStudents);
    return {
      success: true,
      data: { canAccept },
      message: canAccept
        ? `Class can accept ${additionalStudents} more student(s)`
        : `Class cannot accept ${additionalStudents} more student(s)`,
    };
  }

  // =========================================================================
  // ACCESS CHECK
  // =========================================================================

  @Get(':id/check-access')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiCheckClassAccess()
  async checkAccess(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    const hasAccess = await this.queryService.checkAccess(id, schoolId);
    return {
      success: true,
      data: { hasAccess },
      message: hasAccess
        ? 'User has access to this class'
        : 'User does not have access to this class',
    };
  }
}
