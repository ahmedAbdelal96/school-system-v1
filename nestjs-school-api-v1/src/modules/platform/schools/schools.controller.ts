import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { UploadFileInterceptor } from '../../operations/uploads/upload-file.interceptor';
import { SchoolsService } from './schools.service';
import {
  CreateSchoolDto,
  QuerySchoolsDto,
  ReplaceSchoolEmailDomainsDto,
  UpdateEmailDomainPolicyDto,
  UpdateSchoolDto,
} from './dto';
import { SchoolEntity } from './entities/school.entity';
import { UploadsService } from '../../operations/uploads/uploads.service';
import { FileCategory, FileAccessLevel } from '../../operations/uploads/dto/upload-file.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Auth } from '../auth/decorators/auth.decorator';
import { AuthUserContext, isCompanyLevelUser } from '../auth/interface/auth-user-context.interface';

/**
 * =================================================================
 * @desc Schools Controller
 * @access Super Admin only
 * @note This controller manages all endpoints related to schools
 * @example http://localhost:3000/schools
 * =================================================================
 */
@ApiTags('Schools')
@Controller('schools')
@ApiBearerAuth()
export class SchoolsController {
  constructor(
    private readonly schoolsService: SchoolsService,
    private readonly uploadsService: UploadsService,
  ) {}

  private assertSchoolAccess(actor: AuthUserContext, schoolId: string): void {
    if (!actor || (!isCompanyLevelUser(actor) && (!actor.schoolId || actor.schoolId !== schoolId))) {
      throw new ForbiddenException('School scope mismatch');
    }
  }

  /**
   * =================================================================
   * @desc Create a new school
   * @access Super Admin only
   * @note This endpoint creates a new school in the system
   * @example http://localhost:3000/schools
   * =================================================================
   *  */
  @Post()
  @Auth({ roles: ['Superadmin', 'ITSupport'], schoolScoped: false })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create School',
    description: 'Only Super Admin can create a new school in the system',
  })
  @ApiResponse({
    status: 201,
    description: 'School created successfully',
    type: SchoolEntity,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid data',
  })
  @ApiResponse({
    status: 409,
    description: 'School already exists',
  })
  create(@Body() createSchoolDto: CreateSchoolDto): Promise<SchoolEntity> {
    return this.schoolsService.create(createSchoolDto);
  }

  /**
   * =================================================================
   * @desc Create a new school with logo
   * @access Super Admin only
   * @note This endpoint creates a new school with a logo
   * @example http://localhost:3000/schools/with-logo
   * =================================================================
   */
  @Post('with-logo')
  @Auth({ roles: ['Superadmin', 'ITSupport'], schoolScoped: false })
  @UseInterceptors(UploadFileInterceptor('logo'))
  @HttpCode(HttpStatus.CREATED)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'create school with logo ',
    description: 'create a new school with a logo',
  })
  @ApiBody({
    description: 'school data with logo',
    schema: {
      type: 'object',
      required: ['name', 'nameAr'],
      properties: {
        logo: {
          type: 'string',
          format: 'binary',
          description: 'school logo (PNG, JPG, JPEG - max size 5MB)',
        },
        name: {
          type: 'string',
          description: 'school name in English',
          example: 'International School of Cairo',
        },
        nameAr: {
          type: 'string',
          description: 'school name in Arabic',
          example: 'المدرسة الدولية بالقاهرة',
        },
        type: {
          type: 'string',
          enum: ['Public', 'Private', 'International'],
          description: 'school type',
        },
        address: {
          type: 'string',
          description: 'address',
        },
        phone: {
          type: 'string',
          description: 'phone number',
        },
        email: {
          type: 'string',
          description: 'email',
        },
        website: {
          type: 'string',
          description: 'website',
        },
        currency: {
          type: 'string',
          description: 'currency',
          example: 'SAR',
        },
        status: {
          type: 'string',
          enum: ['Active', 'Inactive', 'Deleted'],
          description: 'school status (Active, Inactive, Deleted)',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'school created successfully',
    type: SchoolEntity,
  })
  @ApiResponse({
    status: 400,
    description: 'invalid data or unsupported file',
  })
  async createWithLogo(
    @UploadedFile() logo: Express.Multer.File,
    @Body() createSchoolDto: CreateSchoolDto,
    @CurrentUser() actor: any,
  ): Promise<SchoolEntity> {
    // Step 1: Create the school first (without logo)
    // If this fails (duplicate name, validation error, etc.), no file is uploaded ✅
    const school = await this.schoolsService.create(createSchoolDto);

    // Step 2: If school creation succeeded, upload the logo
    if (logo) {
      try {
        const uploadResult = await this.uploadsService.uploadFile(
          logo,
          {
            category: FileCategory.Logo,
            accessLevel: FileAccessLevel.Public,
            relatedEntity: 'schools',
            relatedEntityId: school.id,
            generateThumbnail: true,
            compress: true,
          },
          actor.sub,
          school.id, // Now we have the school ID ✅
          actor,
        );

        // Step 3: Update school with logo URL
        const updatedSchool = await this.schoolsService.update(school.id, {
          logo: uploadResult.url,
        });

        return updatedSchool;
      } catch (uploadError) {
        // If upload fails, school is already created
        // Log the error but return the school anyway
        console.error('Logo upload failed:', uploadError);
        return school; // Return school without logo
      }
    }

    // No logo provided, return school as is
    return school;
  }

  /**
   * =================================================================
   * @desc Get schools list
   * @access Super Admin + Admin + Principal
   * @note This endpoint returns the list of schools with search, filter and pagination
   * @example http://localhost:3000/schools?search=School&filter=Active&page=1&limit=10
   * =================================================================
   */
  @Get()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], schoolScoped: false })
  @ApiOperation({
    summary: 'Get Schools List',
    description: 'Get Schools List with search, filter and pagination',
  })
  @ApiQuery({ type: QuerySchoolsDto })
  @ApiResponse({
    status: 200,
    description: 'Schools List',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: { $ref: '#/components/schemas/SchoolEntity' },
        },
        meta: {
          type: 'object',
          properties: {
            total: { type: 'number' },
            page: { type: 'number' },
            limit: { type: 'number' },
            totalPages: { type: 'number' },
            hasNextPage: { type: 'boolean' },
            hasPreviousPage: { type: 'boolean' },
          },
        },
      },
    },
  })
  findAll(@Query() query: QuerySchoolsDto, @CurrentUser() actor: AuthUserContext) {
    if (!actor || (!isCompanyLevelUser(actor) && !actor.schoolId)) {
      throw new ForbiddenException('School scope required');
    }
    return this.schoolsService.findAll(query, isCompanyLevelUser(actor) ? undefined : actor.schoolId!);
  }

  /**
   * =================================================================
   * @desc Get a single school
   * @access Super Admin, Admin, Manager
   * =================================================================
   */
  @Get(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], schoolScoped: false })
  @ApiOperation({
    summary: 'Get School Details',
    description: 'Get School Details by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'School Details',
    type: SchoolEntity,
  })
  @ApiResponse({
    status: 404,
    description: 'School not found',
  })
  @ApiResponse({
    status: 403,
    description: 'Not allowed - only Super Admin, Admin, Manager can get school details',
  })
  findOne(@Param('id') id: string, @CurrentUser() actor: AuthUserContext): Promise<SchoolEntity> {
    this.assertSchoolAccess(actor, id);
    return this.schoolsService.findOne(id);
  }

  /**
   * =================================================================
   * @desc Update school logo
   * @access School Admin or Super Admin only
   * @note must be before Patch(':id')
   * @example http://localhost:3000/schools/123e4567-e89b-12d3-a456-426614174000/logo
   * =================================================================
   */
  @Patch(':id/logo')
  @Auth({ roles: ['Superadmin', 'Admin'] })
  @UseInterceptors(UploadFileInterceptor('logo'))
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'update school logo',
    description:
      'School Admin or Super Admin can update the school logo. The old logo will be deleted automatically',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiBody({
    description: 'new logo file',
    schema: {
      type: 'object',
      required: ['logo'],
      properties: {
        logo: {
          type: 'string',
          format: 'binary',
          description: 'new logo file (PNG, JPG, JPEG - max size 5MB)',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'logo updated successfully',
    type: SchoolEntity,
  })
  @ApiResponse({
    status: 400,
    description: 'invalid file or unsupported file',
  })
  @ApiResponse({
    status: 403,
    description: 'not allowed - only School Admin or Super Admin can update the logo',
  })
  async updateSchoolLogo(
    @Param('id') schoolId: string,
    @UploadedFile() logo: Express.Multer.File,
    @CurrentUser() actor: any,
  ): Promise<SchoolEntity> {
    if (!logo) {
      throw new BadRequestException('Logo file is required');
    }

    // check permissions: Super Admin can update any school, School Admin can only update their own school
    const isSuperadmin = Array.isArray(actor.roles) && actor.roles.includes('Superadmin');
    if (!isSuperadmin && actor.schoolId !== schoolId) {
      throw new ForbiddenException('You can only update the logo of your own school');
    }

    // Get current school to find old logo
    const currentSchool = await this.schoolsService.findOne(schoolId);
    const oldLogoUrl = currentSchool.logo;

    // Upload new logo
    const uploadResult = await this.uploadsService.uploadFile(
      logo,
      {
        category: FileCategory.Logo,
        accessLevel: FileAccessLevel.Public,
        relatedEntity: 'schools',
        relatedEntityId: schoolId,
        generateThumbnail: true,
        compress: true,
      },
      actor.sub,
      schoolId,
      actor,
    );

    // Update school with new logo URL
    const updatedSchool = await this.schoolsService.update(schoolId, {
      logo: uploadResult.url,
    });

    // Delete old logo file if exists
    if (oldLogoUrl) {
      try {
        await this.uploadsService.deleteFileByUrl(oldLogoUrl, actor, schoolId);
      } catch (error) {
        console.warn('Failed to delete old logo:', error);
      }
    }

    return updatedSchool;
  }

  /**
   * =================================================================
   * @desc Update a school by ID
   * @access Super Admin only
   * =================================================================
   */
  @Patch(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport'], schoolScoped: false })
  @ApiOperation({
    summary: 'Update School Data',
    description: 'Only Super Admin can update school data',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'School updated successfully',
    type: SchoolEntity,
  })
  @ApiResponse({
    status: 404,
    description: 'School not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Data conflict (duplicate name)',
  })
  update(@Param('id') id: string, @Body() updateSchoolDto: UpdateSchoolDto): Promise<SchoolEntity> {
    return this.schoolsService.update(id, updateSchoolDto);
  }

  /**
   * =================================================================
   * @desc Delete a school by ID (Soft Delete)
   * @access Super Admin only
   * =================================================================
   */
  @Delete(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport'], schoolScoped: false })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Deactivate School',
    description: 'Deactivate School (Soft Delete) instead of permanently deleting it',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'School deactivated successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'School deactivated successfully' },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'School not found',
  })
  remove(@Param('id') id: string) {
    return this.schoolsService.remove(id);
  }

  /**
   * =================================================================
   * @desc Restore a soft-deleted school
   * @access Super Admin only
   * =================================================================
   */
  @Patch(':id/restore')
  @Auth({ roles: ['Superadmin', 'ITSupport'], schoolScoped: false })
  @ApiOperation({
    summary: 'Restore School',
    description: 'Restore a soft-deleted school. Only Super Admin can restore schools.',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'School restored successfully',
    type: SchoolEntity,
  })
  @ApiResponse({
    status: 404,
    description: 'School not found',
  })
  @ApiResponse({
    status: 409,
    description: 'School is not deleted',
  })
  restore(@Param('id') id: string): Promise<SchoolEntity> {
    return this.schoolsService.restore(id);
  }

  /**
   * =================================================================
   * @desc Get a school's statistics
   * @access Super Admin, Admin, Manager
   * =================================================================
   */
  @Get(':id/stats')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], schoolScoped: false })
  @ApiOperation({
    summary: 'School Statistics',
    description:
      'Get comprehensive statistics about the school (number of students, teachers, classes, etc)',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'School Statistics',
    schema: {
      type: 'object',
      properties: {
        schoolId: { type: 'string' },
        stats: {
          type: 'object',
          properties: {
            totalStudents: { type: 'number' },
            totalTeachers: { type: 'number' },
            totalClasses: { type: 'number' },
            totalUsers: { type: 'number' },
          },
        },
      },
    },
  })
  getStats(@Param('id') id: string, @CurrentUser() actor: AuthUserContext) {
    this.assertSchoolAccess(actor, id);
    return this.schoolsService.getStats(id);
  }

  @Get(':id/email-domain-policy')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'] })
  @ApiOperation({
    summary: 'Get school email-domain policy',
    description: 'Returns effective email-domain policy and active allowed domains for a school.',
  })
  @ApiParam({
    name: 'id',
    description: 'School ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'School email-domain policy',
  })
  async getEmailDomainPolicy(
    @Param('id') schoolId: string,
    @CurrentUser('schoolId') userSchoolId: string,
    @CurrentUser('roles') roles: string[],
  ) {
    const isElevated =
      Array.isArray(roles) && (roles.includes('Superadmin') || roles.includes('ITSupport'));
    if (!isElevated && userSchoolId !== schoolId) {
      throw new ForbiddenException('You can only view the policy of your own school');
    }

    return this.schoolsService.getEmailDomainPolicy(schoolId);
  }

  @Patch(':id/email-domain-policy')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'] })
  @ApiOperation({
    summary: 'Update school email-domain policy',
    description: 'Updates the school email policy mode and enforce flag.',
  })
  async updateEmailDomainPolicy(
    @Param('id') schoolId: string,
    @Body() dto: UpdateEmailDomainPolicyDto,
    @CurrentUser('schoolId') userSchoolId: string,
    @CurrentUser('roles') roles: string[],
  ) {
    const isElevated =
      Array.isArray(roles) && (roles.includes('Superadmin') || roles.includes('ITSupport'));
    if (!isElevated && userSchoolId !== schoolId) {
      throw new ForbiddenException('You can only update the policy of your own school');
    }

    return this.schoolsService.updateEmailDomainPolicy(schoolId, dto);
  }

  @Patch(':id/email-domains')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'] })
  @ApiOperation({
    summary: 'Replace school allowed email domains',
    description: 'Replaces the school allowed domain list with the provided payload.',
  })
  async replaceSchoolEmailDomains(
    @Param('id') schoolId: string,
    @Body() dto: ReplaceSchoolEmailDomainsDto,
    @CurrentUser('schoolId') userSchoolId: string,
    @CurrentUser('roles') roles: string[],
  ) {
    const isElevated =
      Array.isArray(roles) && (roles.includes('Superadmin') || roles.includes('ITSupport'));
    if (!isElevated && userSchoolId !== schoolId) {
      throw new ForbiddenException('You can only update domains for your own school');
    }

    return this.schoolsService.replaceSchoolEmailDomains(schoolId, dto);
  }
}
