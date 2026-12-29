import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import {
  AssignNfcTagDto,
  CreateNfcTagDto,
  QueryAssignableNfcStudentsDto,
  QueryNfcCardHistoryDto,
  QueryNfcTagsDto,
  QueryNfcUsageDto,
  ReplaceNfcTagDto,
  UpdateNfcTagDto,
} from './dto';
import {
  NfcCardHistoryResponseEntity,
  NfcUsageTimelineResponseEntity,
  NfcTagEntity,
  NfcTagReplacementResponseEntity,
} from './entities';
import { NfcService } from './nfc.service';

@ApiTags('NFC')
@ApiBearerAuth()
@Controller('nfc/tags')
export class NfcController {
  constructor(private readonly nfcService: NfcService) {}

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'List NFC tags for the current school' })
  @ApiResponse({ status: 200, type: [NfcTagEntity] })
  listTags(
    @CurrentSchool() schoolId?: string | null,
    @Query() query?: QueryNfcTagsDto,
  ): Promise<NfcTagEntity[]> {
    return this.nfcService.listTags(this.requireSchoolId(schoolId), query ?? {});
  }

  @Get('lookup/:uid')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Lookup an NFC tag by UID within the current school' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  lookupTag(
    @Param('uid') uid: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcTagEntity> {
    return this.nfcService.getTagByUid(this.requireSchoolId(schoolId), uid);
  }

  @Get('assignable-students')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Search school students eligible for NFC card assignment' })
  @ApiResponse({ status: 200, description: 'Paginated students belonging to the current school' })
  listAssignableStudents(
    @CurrentSchool() schoolId?: string | null,
    @Query() query?: QueryAssignableNfcStudentsDto,
  ) {
    return this.nfcService.listAssignableStudents(
      this.requireSchoolId(schoolId),
      query ?? new QueryAssignableNfcStudentsDto(),
    );
  }

  @Get(':id/history')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get lifecycle history for an NFC tag' })
  @ApiResponse({ status: 200, type: NfcCardHistoryResponseEntity })
  getTagHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryNfcCardHistoryDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcCardHistoryResponseEntity> {
    return this.nfcService.getTagLifecycleHistory(this.requireSchoolId(schoolId), id, query ?? {});
  }

  @Get(':id/usage')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get usage logs for an NFC tag' })
  @ApiResponse({ status: 200, type: NfcUsageTimelineResponseEntity })
  getTagUsage(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryNfcUsageDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcUsageTimelineResponseEntity> {
    return this.nfcService.getTagUsageLogs(this.requireSchoolId(schoolId), id, query ?? {});
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get an NFC tag by ID' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  getTag(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcTagEntity> {
    return this.nfcService.getTagById(this.requireSchoolId(schoolId), id);
  }

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Register a new NFC tag' })
  @ApiResponse({ status: 201, type: NfcTagEntity })
  createTag(
    @Body() dto: CreateNfcTagDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.createTag(this.requireSchoolId(schoolId), userId, dto);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update an NFC tag' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  updateTag(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNfcTagDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.updateTag(this.requireSchoolId(schoolId), id, dto, userId);
  }

  @Patch(':id/assign')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Assign an NFC tag to a student' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  assignTag(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignNfcTagDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.assignTag(this.requireSchoolId(schoolId), id, dto, userId);
  }

  @Patch(':id/unassign')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Unassign an NFC tag from a student' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  unassignTag(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.unassignTag(this.requireSchoolId(schoolId), id, userId);
  }

  @Patch(':id/activate')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Activate an NFC tag' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  activateTag(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.activateTag(this.requireSchoolId(schoolId), id, userId);
  }

  @Patch(':id/deactivate')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Deactivate an NFC tag' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  deactivateTag(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.deactivateTag(this.requireSchoolId(schoolId), id, userId);
  }

  @Patch(':id/lost')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Mark an NFC tag as lost' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  markLost(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.markLost(this.requireSchoolId(schoolId), id, userId);
  }

  @Patch(':id/stolen')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Mark an NFC tag as stolen' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  markStolen(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.markStolen(this.requireSchoolId(schoolId), id, userId);
  }

  @Patch(':id/broken')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Mark an NFC tag as broken or damaged' })
  @ApiResponse({ status: 200, type: NfcTagEntity })
  markBroken(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagEntity> {
    return this.nfcService.markBroken(this.requireSchoolId(schoolId), id, userId);
  }

  @Post(':id/replace')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Replace an NFC tag with a new tag' })
  @ApiResponse({ status: 200, type: NfcTagReplacementResponseEntity })
  replaceTag(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceNfcTagDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcTagReplacementResponseEntity> {
    return this.nfcService.replaceTag(this.requireSchoolId(schoolId), id, dto, userId);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
