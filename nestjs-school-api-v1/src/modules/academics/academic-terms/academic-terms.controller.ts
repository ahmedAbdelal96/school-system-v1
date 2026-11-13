import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AcademicTermsService } from './services/academic-terms.service';
import { CreateAcademicTermDto, UpdateAcademicTermDto } from './dto';
import { AcademicTermEntity } from './entities/academic-term.entity';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';

@ApiTags('Academic Terms')
@ApiBearerAuth()
@Controller('academic-terms')
export class AcademicTermsController {
  constructor(private readonly academicTermsService: AcademicTermsService) {}

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new academic term' })
  @ApiResponse({ status: 201, type: AcademicTermEntity })
  create(@Body() createDto: CreateAcademicTermDto, @CurrentSchool() schoolId?: string) {
    if (schoolId && createDto.schoolId && createDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.academicTermsService.create(
      {
        ...createDto,
        schoolId: schoolId ?? createDto.schoolId,
      },
      schoolId,
    );
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all terms for an academic year' })
  @ApiResponse({ status: 200, type: [AcademicTermEntity] })
  findAll(@Query('academicYearId') academicYearId: string, @CurrentSchool() schoolId?: string) {
    return this.academicTermsService.findAll(academicYearId, schoolId);
  }

  @Get('current')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get the current term for an academic year' })
  @ApiResponse({ status: 200, type: AcademicTermEntity, description: 'Current term or null' })
  findCurrent(@Query('academicYearId') academicYearId: string, @CurrentSchool() schoolId: string) {
    return this.academicTermsService.findCurrent(academicYearId, schoolId);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update an academic term' })
  @ApiResponse({ status: 200, type: AcademicTermEntity })
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateAcademicTermDto,
    @CurrentSchool() schoolId?: string,
  ) {
    if (schoolId && updateDto.schoolId && updateDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.academicTermsService.update(id, updateDto, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Delete an academic term' })
  @ApiResponse({ status: 200, description: 'Term deleted successfully' })
  remove(@Param('id') id: string, @Req() req, @CurrentSchool() schoolId?: string) {
    return this.academicTermsService.remove(id, req.user?.id, schoolId);
  }
}
