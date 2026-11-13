import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool } from '../../platform/auth/decorators';
import {
  ConfirmAudiencePaymentIntentDto,
  CreateAudiencePaymentIntentDto,
  CreateDigitalCheckoutSessionDto,
} from '../../operations/fees-finance/dto';
import { FeesFinanceService } from '../../operations/fees-finance/fees-finance.service';
import { DigitalTuitionCheckoutService } from '../../operations/fees-finance/services/digital-tuition-checkout.service';
import {
  CreateParentDto,
  CreateParentWithUserDto,
  LinkStudentDto,
  QueryParentsDto,
  UpdateParentDto,
} from './dto';
import {
  PaginatedParentsResponse,
  ParentStudentLinkEntity,
  ParentWithStudentsEntity,
  ParentWithUserEntity,
  ParentWithPasswordResponse,
} from './entities/parent.entity';
import { ParentService } from './services/parent.service';
import { ParentQueryService } from './services/parent-query.service';
import { ParentLinkService } from './services/parent-link.service';
import { FamilyIntelligenceService } from './services/family-intelligence.service';
import { FamilyIntelligenceResponseDto } from './dto';

@ApiTags('Parents')
@ApiBearerAuth()
@Controller('parents')
export class ParentsController {
  constructor(
    private readonly parentService: ParentService,
    private readonly queryService: ParentQueryService,
    private readonly linkService: ParentLinkService,
    private readonly feesFinanceService: FeesFinanceService,
    private readonly digitalTuitionCheckoutService: DigitalTuitionCheckoutService,
    private readonly familyIntelligenceService: FamilyIntelligenceService,
  ) {}


  @Post()
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Create a new parent (link user to school)' })
  @ApiResponse({
    status: 201,
    description: 'Parent created successfully',
    type: ParentWithUserEntity,
  })
  @ApiResponse({ status: 400, description: 'User does not have PARENT role' })
  @ApiResponse({ status: 404, description: 'School or user not found' })
  @ApiResponse({ status: 409, description: 'User is already a parent at this school' })
  async create(
    @Body() createParentDto: CreateParentDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<ParentWithUserEntity> {
    if (schoolId && createParentDto.schoolId && createParentDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    const parent = await this.parentService.create({
      ...createParentDto,
      schoolId: schoolId ?? createParentDto.schoolId,
    });
    return new ParentWithUserEntity(parent);
  }

  @Post('with-user')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({
    summary: 'Create a parent WITH a new user account',
    description:
      'Creates both a User account and Parent profile in one transaction. ' +
      'Password is auto-generated if not provided and returned in response.',
  })
  @ApiResponse({
    status: 201,
    description: 'Parent and user created successfully',
    type: ParentWithPasswordResponse,
  })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  async createWithUser(
    @Body() dto: CreateParentWithUserDto,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ParentWithPasswordResponse> {
    if (schoolId && dto.schoolId && dto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.parentService.createWithUser(
      {
        ...dto,
        schoolId: schoolId ?? dto.schoolId,
      },
      req.user.id,
    );
  }

  @Get()
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Get all parents with pagination and filtering' })
  @ApiResponse({
    status: 200,
    description: 'Parents retrieved successfully',
    type: PaginatedParentsResponse,
  })
  async findAll(
    @Query() query: QueryParentsDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedParentsResponse> {
    return this.queryService.findAll(query, schoolId);
  }

  @Get('school/current')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Get all parents for current school' })
  @ApiResponse({
    status: 200,
    description: 'Parents retrieved successfully',
    type: [ParentWithUserEntity],
  })
  async findBySchool(@CurrentSchool() schoolId: string): Promise<ParentWithUserEntity[]> {
    const results = await this.queryService.findBySchool(schoolId);
    return results.map((p) => new ParentWithUserEntity(p));
  }

  @Get('user/:userId')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT'] })
  @ApiOperation({ summary: 'Get all parent records for a specific user (across schools)' })
  @ApiResponse({
    status: 200,
    description: 'Parent records retrieved successfully',
    type: [ParentWithUserEntity],
  })
  async findByUserId(
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<ParentWithUserEntity[]> {
    const results = await this.queryService.findByUserId(userId, schoolId);
    return results.map((p) => new ParentWithUserEntity(p));
  }

  @Get('user/:userId/is-parent')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT'] })
  @ApiOperation({ summary: 'Check if user is a parent at any school' })
  @ApiResponse({
    status: 200,
    description: 'Parent status check result',
  })
  async isParent(@Param('userId', ParseUUIDPipe) userId: string): Promise<{ isParent: boolean }> {
    const isParent = await this.queryService.isParent(userId);
    return { isParent };
  }

  @Get('student/:studentId/parents')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Get all parents for a specific student' })
  @ApiResponse({
    status: 200,
    description: 'Parents retrieved successfully',
    type: [ParentWithUserEntity],
  })
  async getParentsForStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<ParentWithUserEntity[]> {
    const results = await this.queryService.getParentsForStudent(studentId, schoolId);
    return results.map((p) => new ParentWithUserEntity(p));
  }

  @Get(':id/intelligence')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER'] })
  @ApiOperation({
    summary: 'Get Family 360 Account Intelligence',
    description:
      'Aggregates family identity, linked children network, consolidated finances, sibling discounts, actionable risks, and multi-domain activity timeline.',
  })
  @ApiResponse({
    status: 200,
    description: 'Family intelligence profile retrieved successfully',
    type: FamilyIntelligenceResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Parent profile not found' })
  async getFamilyIntelligence(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
    @CurrentSchool() schoolId: string,
  ): Promise<FamilyIntelligenceResponseDto> {
    const userRoles = req.user?.roles || (req.user?.role ? [req.user.role] : []);
    return this.familyIntelligenceService.getFamilyIntelligence(id, schoolId, userRoles);
  }

  @Get(':id')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT'] })
  @ApiOperation({ summary: 'Get a parent by ID with user information and linked students' })
  @ApiResponse({
    status: 200,
    description: 'Parent retrieved successfully',
    type: ParentWithStudentsEntity,
  })
  @ApiResponse({ status: 404, description: 'Parent not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId: string,
  ): Promise<ParentWithStudentsEntity> {
    return this.queryService.findOne(id, schoolId, true);
  }


  @Get(':id/check-access')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Check if user has access to a parent via school' })
  @ApiResponse({
    status: 200,
    description: 'Access check result',
  })
  @ApiResponse({ status: 404, description: 'Parent not found' })
  async checkAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId: string,
  ): Promise<{ hasAccess: boolean }> {
    const hasAccess = await this.queryService.checkAccess(id, schoolId);
    return { hasAccess };
  }

  @Get(':parentId/students')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT'] })
  @ApiOperation({ summary: 'Get all students linked to a parent' })
  @ApiResponse({
    status: 200,
    description: 'Students retrieved successfully',
  })
  async getStudents(
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<any[]> {
    return this.queryService.getStudents(parentId, schoolId);
  }

  @Patch(':id')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Update a parent' })
  @ApiResponse({
    status: 200,
    description: 'Parent updated successfully',
    type: ParentWithUserEntity,
  })
  @ApiResponse({ status: 404, description: 'Parent not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateParentDto: UpdateParentDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<ParentWithUserEntity> {
    await this.parentService.assertParentScopedToSchool(id, schoolId);
    const parent = await this.parentService.update(id, updateParentDto);
    return new ParentWithUserEntity(parent);
  }

  @Delete(':id')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Soft delete a parent' })
  @ApiResponse({
    status: 200,
    description: 'Parent deleted successfully',
    type: ParentWithUserEntity,
  })
  @ApiResponse({ status: 400, description: 'Parent has linked students' })
  @ApiResponse({ status: 404, description: 'Parent not found' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ParentWithUserEntity> {
    await this.parentService.assertParentScopedToSchool(id, schoolId || req.user?.schoolId);
    const parent = await this.parentService.remove(id, req.user.id);
    return new ParentWithUserEntity(parent);
  }

  @Post(':id/restore')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Restore a soft-deleted parent' })
  @ApiResponse({
    status: 200,
    description: 'Parent restored successfully',
    type: ParentWithUserEntity,
  })
  @ApiResponse({ status: 400, description: 'Parent is not deleted' })
  @ApiResponse({ status: 404, description: 'Parent, user, or school not found' })
  @ApiResponse({ status: 409, description: 'User is already a parent at this school' })
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ParentWithUserEntity> {
    await this.parentService.assertParentScopedToSchool(id, schoolId);
    const parent = await this.parentService.restore(id);
    return new ParentWithUserEntity(parent);
  }

  @Post('link-student')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Link parent to student' })
  @ApiResponse({
    status: 201,
    description: 'Parent linked to student successfully',
    type: ParentStudentLinkEntity,
  })
  @ApiResponse({ status: 404, description: 'Parent or student not found' })
  @ApiResponse({ status: 409, description: 'Parent already linked to this student' })
  async linkStudent(
    @Body() linkStudentDto: LinkStudentDto,
    @CurrentSchool() schoolId: string,
  ): Promise<ParentStudentLinkEntity> {
    if (linkStudentDto.schoolId && linkStudentDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.linkService.linkStudent({
      ...linkStudentDto,
      schoolId,
    });
  }

  @Delete('unlink-student/:parentId/:studentId')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Unlink parent from student' })
  @ApiResponse({
    status: 200,
    description: 'Parent unlinked from student successfully',
  })
  @ApiResponse({ status: 404, description: 'Link not found' })
  async unlinkStudent(
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<{ message: string }> {
    await this.parentService.assertParentScopedToSchool(parentId, schoolId);
    return this.linkService.unlinkStudent(parentId, studentId);
  }

  @Post('finance/payment-intents')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Create payment intent for linked child finance account' })
  async createFinancePaymentIntent(
    @Body() dto: CreateAudiencePaymentIntentDto,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || req.user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.feesFinanceService.createParentPaymentIntent(req.user.id, scopedSchoolId, dto);
  }

  @Get('finance/payment-intents/:id')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get payment intent for linked child finance account' })
  async getFinancePaymentIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || req.user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.feesFinanceService.getParentPaymentIntent(req.user.id, scopedSchoolId, intentId);
  }

  @Post('finance/payment-intents/:id/confirm')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Confirm payment intent for linked child finance account' })
  async confirmFinancePaymentIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @Body() dto: ConfirmAudiencePaymentIntentDto,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || req.user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.feesFinanceService.confirmParentPaymentIntent(
      req.user.id,
      scopedSchoolId,
      intentId,
      dto,
    );
  }

  @Post('finance/checkout-session')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Create 1-click digital checkout session for linked child tuition' })
  async createDigitalCheckoutSession(
    @Body() dto: CreateDigitalCheckoutSessionDto,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || req.user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.digitalTuitionCheckoutService.createCheckoutSession(req.user.id, scopedSchoolId, dto);
  }

  @Get('finance/checkout-session/:id')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get digital checkout session status and receipt' })
  async getDigitalCheckoutSession(
    @Param('id', ParseUUIDPipe) intentId: string,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || req.user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.digitalTuitionCheckoutService.getCheckoutSession(intentId, scopedSchoolId, req.user.id);
  }
}
