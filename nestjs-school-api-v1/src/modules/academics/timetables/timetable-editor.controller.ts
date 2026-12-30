import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { CurriculumScopeService } from '../curriculum/services/curriculum-scope.service';
import {
  CopyDayStructureDto,
  CreateDayStructureDto,
  CreateDraftDto,
  CreateRoomDto,
  EditorQueryDto,
  GenerateGridDto,
  OptionsQueryDto,
  QueryDayStructuresDto,
  QueryVersionsDto,
  SaveGridEntriesDto,
  UpdateDayStructureDto,
  UpdateRoomDto,
  ViewQueryDto,
} from './dto/timetable-editor.dto';
import { DayStructureService } from './services/day-structure.service';
import { TimetableEditorService } from './services/timetable-editor.service';

const ADMIN = {
  roles: ['Superadmin', 'ITSupport', 'Admin'],
  requireSchoolAccess: true,
};
const ADMIN_OR_TEACHER = {
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
  requireSchoolAccess: true,
};

/**
 * Timetable grid editor (محرر الجدول الشبكي) API.
 *
 * Registered BEFORE TimetablesController in the module so these
 * literal routes win over its `:id` catch-all. schoolId always comes
 * from the authenticated context; every id is re-checked against
 * that school in the services (foreign ids read as 404).
 */
@ApiTags('Timetable Editor')
@ApiBearerAuth('JWT-auth')
@Controller('timetables')
export class TimetableEditorController {
  constructor(
    private readonly editor: TimetableEditorService,
    private readonly dayStructures: DayStructureService,
    private readonly scope: CurriculumScopeService,
  ) {}

  // ------------------------------------------------------------------
  // Day structures (هيكل اليوم)
  // ------------------------------------------------------------------

  @Get('day-structures')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'List day structures of the school (optional ?stageId=)' })
  listDayStructures(@Query() query: QueryDayStructuresDto, @CurrentSchool() schoolId?: string) {
    return this.dayStructures.listDayStructures(this.scope.requireSchool(schoolId), query.stageId);
  }

  @Post('day-structures')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Create a day structure (working days, periods, breaks)' })
  createDayStructure(@Body() dto: CreateDayStructureDto, @CurrentSchool() schoolId?: string) {
    return this.dayStructures.createDayStructure(this.scope.requireSchool(schoolId), dto);
  }

  @Patch('day-structures/:id')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Update a day structure; shape locked once approved/published' })
  updateDayStructure(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDayStructureDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.dayStructures.updateDayStructure(this.scope.requireSchool(schoolId), id, dto);
  }

  @Post('day-structures/:id/copy')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Copy a day structure (e.g. per stage)' })
  copyDayStructure(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CopyDayStructureDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.dayStructures.copyDayStructure(this.scope.requireSchool(schoolId), id, dto ?? {});
  }

  @Delete('day-structures/:id')
  @Auth(ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an unused day structure' })
  deleteDayStructure(@Param('id', ParseUUIDPipe) id: string, @CurrentSchool() schoolId?: string) {
    return this.dayStructures.deleteDayStructure(this.scope.requireSchool(schoolId), id);
  }

  // ------------------------------------------------------------------
  // Rooms (قاعات)
  // ------------------------------------------------------------------

  @Get('rooms')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'List bookable rooms of the school' })
  listRooms(@CurrentSchool() schoolId?: string) {
    return this.dayStructures.listRooms(this.scope.requireSchool(schoolId));
  }

  @Post('rooms')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Create a room' })
  createRoom(@Body() dto: CreateRoomDto, @CurrentSchool() schoolId?: string) {
    return this.dayStructures.createRoom(this.scope.requireSchool(schoolId), dto);
  }

  @Patch('rooms/:id')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Update a room' })
  updateRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoomDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.dayStructures.updateRoom(this.scope.requireSchool(schoolId), id, dto);
  }

  @Delete('rooms/:id')
  @Auth(ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a room not used by a published timetable' })
  deleteRoom(@Param('id', ParseUUIDPipe) id: string, @CurrentSchool() schoolId?: string) {
    return this.dayStructures.deleteRoom(this.scope.requireSchool(schoolId), id);
  }

  // ------------------------------------------------------------------
  // Editor + versions
  // ------------------------------------------------------------------

  @Get('options')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({
    summary:
      'Combobox-ready picker options (sections/teachers/subjects/rooms/day structures/years/terms), searchable with ?q=',
  })
  options(@Query() query: OptionsQueryDto, @CurrentSchool() schoolId?: string) {
    return this.editor.options(this.scope.requireSchool(schoolId), query.q, query.academicYearId);
  }

  @Get('editor/:sectionId')
  @Auth(ADMIN)
  @ApiOperation({
    summary:
      'Grid editor state for a section: dayStructure, assignments, draft, published, completeness',
  })
  getEditor(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Query() query: EditorQueryDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.editor.getEditor(
      this.scope.requireSchool(schoolId),
      sectionId,
      query.academicYearId,
      query.termId,
    );
  }

  @Post('editor/:sectionId/draft')
  @Auth(ADMIN)
  @ApiOperation({
    summary:
      'Create a draft version (copies the published grid, or copyFromVersionId from any section/year)',
  })
  createDraft(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: CreateDraftDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ) {
    return this.editor.createDraft(this.scope.requireSchool(schoolId), sectionId, dto, user?.sub);
  }

  @Get('versions')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Version history (filter by sectionId/academicYearId/termId/status)' })
  listVersions(@Query() query: QueryVersionsDto, @CurrentSchool() schoolId?: string) {
    return this.editor.listVersions(this.scope.requireSchool(schoolId), query);
  }

  @Put('versions/:id/entries')
  @Auth(ADMIN)
  @ApiOperation({
    summary:
      'Save the whole draft grid atomically with full conflict check (teacher/section/room hard, dated substitutions as warnings)',
  })
  saveEntries(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveGridEntriesDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.editor.saveEntries(this.scope.requireSchool(schoolId), id, dto);
  }

  @Post('versions/:id/generate')
  @Auth(ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Assisted generation: fill missing required periods around existing draft entries',
  })
  generate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GenerateGridDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.editor.generate(this.scope.requireSchool(schoolId), id, dto ?? {});
  }

  @Post('versions/:id/approve')
  @Auth(ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a draft (locks it; conflict-checked)' })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ) {
    return this.editor.approve(this.scope.requireSchool(schoolId), id, user?.sub);
  }

  @Post('versions/:id/publish')
  @Auth(ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish an approved version: materializes live timetable rows, archives the superseded version/rows',
  })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ) {
    return this.editor.publish(this.scope.requireSchool(schoolId), id, user?.sub);
  }

  // ------------------------------------------------------------------
  // Published views
  // ------------------------------------------------------------------

  @Get('views/section/:sectionId')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Published timetable of a section + export/print data' })
  sectionView(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Query() query: ViewQueryDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.editor.sectionView(
      this.scope.requireSchool(schoolId),
      sectionId,
      query.academicYearId,
      query.termId,
    );
  }

  @Get('views/teacher/:teacherId')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Published timetable of a teacher (teachers see only their own)' })
  teacherView(
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Query() query: ViewQueryDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ) {
    const roles = user?.roles ?? [];
    const isAdmin = roles.some((role) => ['Superadmin', 'ITSupport', 'Admin'].includes(role));
    if (!isAdmin && user?.sub !== teacherId) {
      throw new ForbiddenException('المعلم يرى جدوله هو فقط');
    }
    return this.editor.teacherView(
      this.scope.requireSchool(schoolId),
      teacherId,
      query.academicYearId,
      query.termId,
    );
  }

  @Get('views/room/:roomId')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Published timetable of a room + export/print data' })
  roomView(
    @Param('roomId', ParseUUIDPipe) roomId: string,
    @Query() query: ViewQueryDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.editor.roomView(
      this.scope.requireSchool(schoolId),
      roomId,
      query.academicYearId,
      query.termId,
    );
  }
}
