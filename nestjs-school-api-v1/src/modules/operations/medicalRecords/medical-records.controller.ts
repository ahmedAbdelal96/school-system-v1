import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Query,
  Param,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { MedicalRecordsService } from './medical-records.service';
import { CreateMedicalRecordDto, UpdateMedicalRecordDto, QueryMedicalRecordsDto } from './dto';
import {
  MedicalRecordEntity,
  PaginatedMedicalRecordsResponse,
  MedicalStatsEntity,
  StudentMedicalSummaryEntity,
} from './entities';
import { Auth, CurrentUser } from '../../platform/auth/decorators';

@ApiTags('Medical Records')
@Controller('medical')
@ApiBearerAuth()
export class MedicalRecordsController {
  constructor(private readonly medicalRecordsService: MedicalRecordsService) {}

  // ===============================
  // MEDICAL RECORDS APIs
  // ===============================
  /**
   * @desc Create a new medical record
   * @param createDto - The data for creating the medical record
   * @param schoolId - The ID of the school
   * @returns The created medical record
   */
  @Post('records')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:records:create'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create a new medical record',
    description: 'Add a new medical record for a student in the school',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Medical record created successfully',
    type: MedicalRecordEntity,
  })
  async createMedicalRecord(
    @Body() createDto: CreateMedicalRecordDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<MedicalRecordEntity> {
    return this.medicalRecordsService.createMedicalRecord(createDto, schoolId);
  }

  /**
   * @desc Get all medical records
   * @param query - The query parameters
   * @param schoolId - The ID of the school
   * @returns The medical records
   */
  @Get('records')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:records:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Search in medical records',
    description: 'Search in medical records with filtering and sorting',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical records retrieved successfully',
    type: PaginatedMedicalRecordsResponse,
  })
  @ApiOperation({
    summary: 'Search in medical records',
    description: 'Search in medical records with filtering and sorting',
  })
  async findMedicalRecords(
    @Query() query: QueryMedicalRecordsDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<PaginatedMedicalRecordsResponse> {
    return this.medicalRecordsService.findMedicalRecords(query, schoolId);
  }

  /**
   * @desc Get details of a specific medical record
   * @param recordId - The ID of the medical record
   * @param schoolId - The ID of the school
   * @returns The medical record
   */
  @Get('records/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:records:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get details of a specific medical record',
    description: 'Get details of a specific medical record with student information',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical record retrieved successfully',
    type: MedicalRecordEntity,
  })
  async findMedicalRecordById(
    @Param('id') recordId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<MedicalRecordEntity> {
    return this.medicalRecordsService.findMedicalRecordById(recordId, schoolId, true);
  }

  /**
   * @desc Update a medical record
   * @param recordId - The ID of the medical record
   * @param updateDto - The data for updating the medical record
   * @param schoolId - The ID of the school
   * @returns The updated medical record
   */
  @Put('records/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //  permissions: ['medical:records:update'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update a medical record',
    description: 'Update the details of a specific medical record',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical record updated successfully',
    type: MedicalRecordEntity,
  })
  async updateMedicalRecord(
    @Param('id') recordId: string,
    @Body() updateDto: UpdateMedicalRecordDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<MedicalRecordEntity> {
    return this.medicalRecordsService.updateMedicalRecord(recordId, updateDto, schoolId);
  }

  /**
   * @desc Delete a medical record
   * @param recordId - The ID of the medical record
   * @param schoolId - The ID of the school
   * @returns The deleted medical record
   */
  @Delete('records/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:records:delete'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a medical record',
    description: 'Delete a medical record from the system',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Medical record deleted successfully',
  })
  async deleteMedicalRecord(
    @Param('id') recordId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<void> {
    await this.medicalRecordsService.deleteMedicalRecord(recordId, schoolId);
  }

  // ===============================
  // STUDENT APIs
  // ===============================

  /**
   * @desc Get all medical records for a student
   * @param studentId - The ID of the student
   * @param schoolId - The ID of the school
   * @returns The medical records
   */
  @Get('students/:studentId/records')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:records:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get all medical records for a student',
    description: 'Get all medical records for a specific student',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical records retrieved successfully',
    type: PaginatedMedicalRecordsResponse,
  })
  async getStudentMedicalRecords(
    @Param('studentId') studentId: string,
    @CurrentUser('schoolId') schoolId: string,
    @Query() query: QueryMedicalRecordsDto,
  ): Promise<PaginatedMedicalRecordsResponse> {
    return this.medicalRecordsService.getStudentMedicalRecords(studentId, schoolId, query);
  }

  /**
   * @desc Get a medical summary for a student
   * @param studentId - The ID of the student
   * @param schoolId - The ID of the school
   * @returns The medical summary
   */
  @Get('students/:studentId/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:records:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get a medical summary for a student',
    description: 'Get a medical summary for a specific student',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical summary retrieved successfully',
    type: StudentMedicalSummaryEntity,
  })
  async getStudentMedicalSummary(
    @Param('studentId') studentId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<StudentMedicalSummaryEntity> {
    return this.medicalRecordsService.getStudentMedicalSummary(studentId, schoolId);
  }

  // ===============================
  // PARENT APIs
  // ===============================

  /**
   * @desc Get all medical records for a child
   * @param childId - The ID of the child
   * @param schoolId - The ID of the school
   * @param parentId - The ID of the parent
   * @returns The medical records
   */
  @Get('my-children/:childId/records')
  @Auth({
    roles: ['Parent'],
    //permissions: ['medical:records:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get all medical records for a child',
    description: 'Get all medical records for a specific child',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical records retrieved successfully',
    type: PaginatedMedicalRecordsResponse,
  })
  async getMyChildMedicalRecords(
    @Param('childId', ParseUUIDPipe) childId: string,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') parentId: string,
    @Query() query: QueryMedicalRecordsDto,
  ): Promise<PaginatedMedicalRecordsResponse> {
    const studentId = await this.medicalRecordsService.assertParentCanAccessChild(
      parentId,
      childId,
      schoolId,
    );
    return this.medicalRecordsService.getStudentMedicalRecords(studentId, schoolId, query);
  }

  /**
   * @desc Get a medical summary for a child
   * @param childId - The ID of the child
   * @param schoolId - The ID of the school
   * @param parentId - The ID of the parent
   * @returns The medical summary
   */
  @Get('my-children/:childId/summary')
  @Auth({
    roles: ['Parent'],
    //permissions: ['medical:records:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get a medical summary for a child',
    description: 'Get a medical summary for a specific child',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical summary retrieved successfully',
    type: StudentMedicalSummaryEntity,
  })
  async getMyChildMedicalSummary(
    @Param('childId', ParseUUIDPipe) childId: string,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') parentId: string,
  ): Promise<StudentMedicalSummaryEntity> {
    const studentId = await this.medicalRecordsService.assertParentCanAccessChild(
      parentId,
      childId,
      schoolId,
    );
    return this.medicalRecordsService.getStudentMedicalSummary(studentId, schoolId);
  }

  // ===============================
  // ADMIN APIs
  // ===============================

  /**
   * @desc Get medical statistics
   * @param schoolId - The ID of the school
   * @returns The medical statistics
   */
  @Get('stats')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:stats:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get medical statistics',
    description: 'Get comprehensive statistics about the medical records in the school',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Medical statistics retrieved successfully',
    type: MedicalStatsEntity,
  })
  async getMedicalStats(@CurrentUser('schoolId') schoolId: string): Promise<MedicalStatsEntity> {
    return this.medicalRecordsService.getMedicalStats(schoolId);
  }

  // ===============================
  // EMERGENCY APIs (Future Enhancement)
  // ===============================

  /**
   * @desc Get emergency information for a student
   * @param studentId - The ID of the student
   * @param schoolId - The ID of the school
   * @returns The emergency information
   */
  @Get('emergency/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:emergency:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get emergency information for a student',
    description: 'Get emergency information for a specific student',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Emergency information retrieved successfully',
  })
  async getStudentEmergencyInfo(
    @Param('studentId') studentId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<any> {
    throw new ServiceUnavailableException('Emergency information is not available');
  }

  /**
   * @desc Create an emergency alert
   * @param emergencyDto - The data for creating the emergency alert
   * @param schoolId - The ID of the school
   * @returns The created emergency alert
   */
  @Post('emergency')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['medical:emergency:create'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create an emergency alert',
    description: 'Create an emergency alert for a specific student',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Emergency alert created successfully',
  })
  async createEmergencyAlert(
    @Body() emergencyDto: any,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<any> {
    throw new ServiceUnavailableException('Emergency alerts are not available');
  }
}
