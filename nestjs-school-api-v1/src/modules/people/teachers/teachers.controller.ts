import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CreateTeacherDto, QueryTeachersDto, CreateTeacherWithUserDto } from './dto';
import { TeacherService } from './services/teacher.service';
import { TeacherQueryService } from './services/teacher-query.service';
import { ClassSubjectsService } from '../../academics/class-subjects/class-subjects.service';
import { StudentEntity } from '../students/entities/student.entity';
import {
  ApiCreateTeacher,
  ApiGetTeachers,
  ApiGetTeacher,
  ApiDeleteTeacher,
  ApiRestoreTeacher,
  ApiGetTeachersBySchool,
  ApiGetTeachersByUser,
  ApiCheckIsTeacher,
  ApiGetTeacherByUserAndSchool,
  ApiCheckTeacherAccess,
} from './decorators/teacher-swagger.decorator';
import { UserEntity } from '../../platform/users/entities/user.entity';
import { StudentCurrentPlacementService } from '../students/services/student-current-placement.service';

/**
 * ============================================================================
 * TEACHERS CONTROLLER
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
 * ✅ Routing only (~160 lines vs 226 lines)
 * ✅ Clean separation of concerns
 * ✅ Easy to test
 * ✅ Swagger docs centralized in decorators
 * ✅ Service layer handles all logic
 *
 * **Architecture**:
 * - TeacherService → CRUD operations (Create, Delete, Restore)
 * - TeacherQueryService → Read operations (Find, Search, List)
 * - TeacherBulkService → Bulk operations (future)
 *
 * **Authorization**:
 * - All endpoints require authentication
 * - Admin/Superadmin/ITSupport roles
 * - School-level access control
 *
 * ============================================================================
 */

@ApiTags('Teachers')
@ApiBearerAuth()
@Controller('teachers')
export class TeachersController {
  constructor(
    private readonly teacherService: TeacherService,
    private readonly queryService: TeacherQueryService,
    private readonly classSubjectsService: ClassSubjectsService,
    private readonly prisma: PrismaService,
    private readonly currentPlacement: StudentCurrentPlacementService,
  ) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiCreateTeacher()
  async create(@Body() createDto: CreateTeacherDto, @CurrentSchool() schoolId?: string) {
    if (schoolId && createDto.schoolId && createDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    const teacher = await this.teacherService.create({
      ...createDto,
      schoolId: schoolId ?? createDto.schoolId,
    });
    return {
      success: true,
      data: teacher,
      message: 'Teacher created successfully',
    };
  }

  /**
   * Create teacher WITH a new user account
   */
  @Post('with-user')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create teacher with new user account',
    description: `
Creates a teacher profile AND a user account in one transaction.

**Use Case**: For teachers who need system access (login capability).

**Flow**:
1. Creates User account with provided credentials
2. Creates Teacher profile linked to the new User
3. Returns the complete teacher record
    `,
  })
  async createWithUser(
    @Body() dto: CreateTeacherWithUserDto,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    if (schoolId && dto.schoolId && dto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    const createdBy = req.user?.sub || req.user?.id;
    const teacher = await this.teacherService.createWithUser(
      {
        ...dto,
        schoolId: schoolId ?? dto.schoolId,
      },
      createdBy,
    );
    return {
      success: true,
      data: teacher,
      message: 'Teacher created with user account successfully',
    };
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
  })
  @ApiGetTeachers()
  async findAll(@Query() query: QueryTeachersDto, @CurrentUser() currentUser: UserEntity) {
    const result = await this.queryService.findAll(query, currentUser.schoolId ?? undefined);
    return {
      success: true,
      data: result.data,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      message: 'Teachers retrieved successfully',
    };
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
    requireSchoolAccess: true,
  })
  @ApiGetTeacher()
  async findOne(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    const teacher = await this.queryService.findOne(id);
    this.assertScopedTeacherAccess(teacher, schoolId);
    return {
      success: true,
      data: teacher,
      message: 'Teacher retrieved successfully',
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiDeleteTeacher()
  async remove(@Param('id') id: string, @Request() req: any, @CurrentSchool() schoolId?: string) {
    const existing = await this.queryService.findOne(id);
    this.assertScopedTeacherAccess(existing, schoolId || req.user?.schoolId);
    const deletedBy = req.user?.id;
    const result = await this.teacherService.remove(id, deletedBy);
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
  @ApiRestoreTeacher()
  async restore(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    const existing = await this.queryService.findOne(id);
    this.assertScopedTeacherAccess(existing, schoolId);
    const teacher = await this.teacherService.restore(id);
    return {
      success: true,
      data: teacher,
      message: 'Teacher restored successfully',
    };
  }

  // =========================================================================
  // QUERY OPERATIONS (Helper Endpoints)
  // =========================================================================

  @Get('school/current')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
    requireSchoolAccess: true,
  })
  @ApiGetTeachersBySchool()
  async findBySchool(@CurrentSchool() schoolId: string) {
    const teachers = await this.queryService.findBySchool(schoolId);
    return {
      success: true,
      data: teachers,
      message: 'Teachers retrieved successfully',
    };
  }

  @Get('me/classes/:classId/students')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get students for a class assigned to the authenticated teacher' })
  async getMyClassStudents(
    @Param('classId') classId: string,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId: string,
  ) {
    const teacher = await this.queryService.findByUserAndSchool(teacherUserId, schoolId);

    if (!teacher) {
      throw new NotFoundException(`Teacher record not found for current user in this school`);
    }

    await this.classSubjectsService.assertTeacherOwnsClass(teacherUserId, classId, schoolId);

    const currentAcademicYearId = await this.currentPlacement.getCurrentAcademicYearId(schoolId);
    if (!currentAcademicYearId) {
      return {
        success: true,
        data: [],
        meta: { total: 0, page: 1, limit: 1, totalPages: 0 },
        message: 'Class roster retrieved successfully',
      };
    }

    const students = await this.prisma.students.findMany({
      where: {
        schoolId,
        studentAcademicYears: {
          some: {
            academicYearId: currentAcademicYearId,
            classId,
            status: { in: ['Active', 'Inactive', 'Suspended'] },
          },
        },
        isDeleted: false,
      },
      include: {
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
        schools: {
          select: {
            id: true,
            name: true,
            nameAr: true,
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
        studentAcademicYears: {
          where: {
            academicYearId: currentAcademicYearId,
            status: { in: ['Active', 'Inactive', 'Suspended'] },
          },
          take: 1,
          include: {
            gradeLevels: { select: { id: true, name: true, nameAr: true } },
            classes: { select: { id: true, name: true, nameAr: true } },
          },
        },
      },
      orderBy: {
        users: {
          fullName: 'asc',
        },
      },
    });

    const data = students.map((student) => {
      const { studentAcademicYears: currentEnrollments, ...studentData } = student as any;
      const placement = currentEnrollments?.[0];
      return new StudentEntity({
        ...studentData,
        gradeLevelId: placement?.gradeLevelId ?? null,
        classId: placement?.classId ?? null,
        currentPlacementStatus: placement?.classId ? 'assigned' : 'pending',
        user: student.users ?? undefined,
        school: student.schools ?? undefined,
        class: placement?.classes ?? undefined,
        gradeLevel: placement?.gradeLevels ?? undefined,
      });
    });

    return {
      success: true,
      data,
      meta: {
        total: data.length,
        page: 1,
        limit: data.length || 1,
        totalPages: data.length > 0 ? 1 : 0,
      },
      message: 'Class roster retrieved successfully',
    };
  }

  @Get('user/:userId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
    requireSchoolAccess: true,
  })
  @ApiGetTeachersByUser()
  async findByUserId(@Param('userId') userId: string) {
    const teachers = await this.queryService.findByUserId(userId);
    return {
      success: true,
      data: teachers,
      message: 'Teacher records retrieved successfully',
    };
  }

  @Get('user/:userId/is-teacher')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
    requireSchoolAccess: true,
  })
  @ApiCheckIsTeacher()
  async isTeacher(@Param('userId') userId: string) {
    const isTeacher = await this.queryService.isTeacher(userId);
    return {
      success: true,
      data: { isTeacher },
      message: isTeacher ? 'User is a teacher' : 'User is not a teacher',
    };
  }

  @Get('user/:userId/school/current')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
    requireSchoolAccess: true,
  })
  @ApiGetTeacherByUserAndSchool()
  async findByUserAndSchool(@Param('userId') userId: string, @CurrentSchool() schoolId: string) {
    const teacher = await this.queryService.findByUserAndSchool(userId, schoolId);

    if (!teacher) {
      throw new NotFoundException(
        `Teacher record not found for user "${userId}" at school "${schoolId}"`,
      );
    }

    return {
      success: true,
      data: teacher,
      message: 'Teacher record retrieved successfully',
    };
  }

  @Get(':id/check-access')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'HR'],
    requireSchoolAccess: true,
  })
  @ApiCheckTeacherAccess()
  async checkAccess(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    const teacher = await this.queryService.findOne(id);

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${id}" not found`);
    }

    const hasAccess = teacher.schoolId === schoolId;

    return {
      success: true,
      data: { hasAccess },
      message: hasAccess
        ? 'User has access to this teacher'
        : 'User does not have access to this teacher',
    };
  }

  private assertScopedTeacherAccess(teacher: any, schoolId?: string) {
    if (!teacher) return;
    if (schoolId && teacher.schoolId && teacher.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant teacher access is not allowed');
    }
  }
}
