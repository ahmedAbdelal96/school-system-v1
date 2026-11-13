import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { ComplaintsService } from './complaints.service';
import {
  ChangeComplaintStatusDto,
  CreateComplaintDto,
  CreateInternalNoteDto,
  CreatePublicResponseDto,
  QueryComplaintsDto,
  QueryMyComplaintsDto,
} from './dto/complaint.dto';

@ApiTags('Complaints')
@ApiBearerAuth()
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly service: ComplaintsService) {}

  @Get('categories')
  @Auth({ permissions: ['complaints:create'], requireSchoolAccess: true })
  categories(@CurrentSchool() schoolId: string) {
    return this.service.categories(schoolId);
  }

  @Post()
  @Auth({ permissions: ['complaints:create'], requireSchoolAccess: true })
  create(
    @Body() dto: CreateComplaintDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.create(dto, user, schoolId);
  }

  @Get('my')
  @Auth({ permissions: ['complaints:view-own'], requireSchoolAccess: true })
  listMine(
    @Query() query: QueryMyComplaintsDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.listMine(query, user.sub, schoolId);
  }

  @Get('my/:id')
  @Auth({ permissions: ['complaints:view-own'], requireSchoolAccess: true })
  getMine(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.getMine(id, user.sub, schoolId);
  }

  @Get()
  @Auth({ permissions: ['complaints:view'], requireSchoolAccess: true })
  listManagement(@Query() query: QueryComplaintsDto, @CurrentSchool() schoolId: string) {
    return this.service.listManagement(query, schoolId);
  }

  @Get(':id')
  @Auth({ permissions: ['complaints:view'], requireSchoolAccess: true })
  getManagement(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.getManagementDetail(id, schoolId);
  }

  @Patch(':id/status')
  @Auth({ permissions: ['complaints:manage'], requireSchoolAccess: true })
  changeStatus(
    @Param('id') id: string,
    @Body() dto: ChangeComplaintStatusDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.changeStatus(id, dto, user, schoolId);
  }

  @Post(':id/responses')
  @Auth({ permissions: ['complaints:respond'], requireSchoolAccess: true })
  addResponse(
    @Param('id') id: string,
    @Body() dto: CreatePublicResponseDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.addPublicResponse(id, dto, user, schoolId);
  }

  @Post(':id/internal-notes')
  @Auth({ permissions: ['complaints:internal-note'], requireSchoolAccess: true })
  addNote(
    @Param('id') id: string,
    @Body() dto: CreateInternalNoteDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.addInternalNote(id, dto, user, schoolId);
  }
}
