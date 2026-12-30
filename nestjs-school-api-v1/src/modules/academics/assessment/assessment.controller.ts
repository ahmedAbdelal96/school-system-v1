import { Body, Controller, Get, Param, Post, Put, Query, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import {
  BulkWorkflowDto,
  ControlScoreDto,
  CopyPolicyDto,
  CreateControlBatchDto,
  CreatePolicyDto,
  FromTemplateDto,
  MatrixQueryDto,
  PublishCertificatesDto,
  QueryControlBatchesDto,
  QueryPoliciesDto,
  ResolveControlEntryDto,
  ResultsQueryDto,
  SaveMatrixDto,
  SubmitMatrixDto,
  UpdatePolicyDto,
} from './dto/assessment.dto';
import { actorFromRequest } from './services/assessment-actor';
import { AssessmentScopeService } from './services/assessment-scope.service';
import { CertificatesService } from './services/certificates.service';
import { ControlService } from './services/control.service';
import { MatrixService } from './services/matrix.service';
import { PoliciesService } from './services/policies.service';

const ADMIN = {
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
  requireSchoolAccess: true,
};
const ADMIN_OR_TEACHER = {
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager', 'Teacher'],
  requireSchoolAccess: true,
};
const CERTIFICATE_READERS = {
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager', 'Parent', 'Student'],
  requireSchoolAccess: true,
};

/**
 * Assessment policy, grade matrix, results, certificates and control
 * (سياسة تقييم ودرجات وشهادات وكنترول). Responses follow the frontend
 * contract literally (no wrapper). Teachers record only their own
 * assignments; admins configure/approve/publish/run control; families
 * read only their own published certificate.
 */
@ApiTags('Assessment')
@ApiBearerAuth()
@Controller('assessment')
export class AssessmentController {
  constructor(
    private readonly scope: AssessmentScopeService,
    private readonly policies: PoliciesService,
    private readonly matrix: MatrixService,
    private readonly certificates: CertificatesService,
    private readonly control: ControlService,
  ) {}

  // ---- Policies ----------------------------------------------------

  @Get('policy-templates')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Starter policy templates (editable data, not official)' })
  policyTemplates() {
    return this.policies.templates();
  }

  @Get('policies')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'List assessment policies' })
  listPolicies(@Query() query: QueryPoliciesDto, @CurrentSchool() schoolId?: string) {
    return this.policies.list(this.scope.requireSchool(schoolId), query);
  }

  @Post('policies')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Create an assessment policy (archives previous active)' })
  createPolicy(
    @Body() dto: CreatePolicyDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.policies.create(this.scope.requireSchool(schoolId), actorFromRequest(req), dto);
  }

  @Post('policies/from-template')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Create a policy from a starter template' })
  policyFromTemplate(
    @Body() dto: FromTemplateDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.policies.fromTemplate(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      dto,
    );
  }

  @Get('policies/:id')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'One assessment policy' })
  getPolicy(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    return this.policies.get(this.scope.requireSchool(schoolId), id);
  }

  @Put('policies/:id')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Update an assessment policy (component ids stay stable)' })
  updatePolicy(
    @Param('id') id: string,
    @Body() dto: UpdatePolicyDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.policies.update(this.scope.requireSchool(schoolId), actorFromRequest(req), id, dto);
  }

  @Post('policies/:id/copy')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Copy a policy to another year/term/grade scope' })
  copyPolicy(
    @Param('id') id: string,
    @Body() dto: CopyPolicyDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.policies.copy(this.scope.requireSchool(schoolId), actorFromRequest(req), id, dto);
  }

  // ---- Matrix + workflow -------------------------------------------

  @Get('matrix')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Grade matrix for class × subject × term' })
  getMatrix(
    @Query() query: MatrixQueryDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.matrix.getMatrix(this.scope.requireSchool(schoolId), actorFromRequest(req), query);
  }

  @Put('matrix')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Atomic draft save of the grade matrix' })
  saveMatrix(@Body() dto: SaveMatrixDto, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.matrix.saveMatrix(this.scope.requireSchool(schoolId), actorFromRequest(req), dto);
  }

  @Post('matrix/submit')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Submit matrix for approval (missing blocks unless force)' })
  submitMatrix(
    @Body() dto: SubmitMatrixDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.matrix.submitMatrix(this.scope.requireSchool(schoolId), actorFromRequest(req), dto);
  }

  @Post('approve')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Bulk approve submitted grades' })
  approve(@Body() dto: BulkWorkflowDto, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.matrix.approve(this.scope.requireSchool(schoolId), actorFromRequest(req), dto);
  }

  @Post('publish')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Bulk publish approved grades (family visibility gate)' })
  publish(@Body() dto: BulkWorkflowDto, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.matrix.publish(this.scope.requireSchool(schoolId), actorFromRequest(req), dto);
  }

  @Get('results')
  @Auth(ADMIN_OR_TEACHER)
  @ApiOperation({ summary: 'Term results for a class' })
  results(@Query() query: ResultsQueryDto, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.matrix.results(this.scope.requireSchool(schoolId), actorFromRequest(req), query);
  }

  // ---- Certificates --------------------------------------------------

  @Post('certificates/publish')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Publish certificate snapshots for a class term' })
  publishCertificates(
    @Body() dto: PublishCertificatesDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.certificates.publish(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      dto,
    );
  }

  @Get('certificates')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Current published certificates of a class term' })
  listCertificates(
    @Query() query: ResultsQueryDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.certificates.list(this.scope.requireSchool(schoolId), actorFromRequest(req), query);
  }

  @Get('certificates/:id')
  @Auth(CERTIFICATE_READERS)
  @ApiOperation({ summary: 'One certificate snapshot (family: own published only)' })
  getCertificate(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.certificates.get(this.scope.requireSchool(schoolId), actorFromRequest(req), id);
  }

  // ---- Control (كنترول) ----------------------------------------------

  @Post('control/batches')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Create a control batch' })
  createControlBatch(
    @Body() dto: CreateControlBatchDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.control.createBatch(this.scope.requireSchool(schoolId), actorFromRequest(req), dto);
  }

  @Get('control/batches')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'List control batches' })
  listControlBatches(
    @Query() query: QueryControlBatchesDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.control.listBatches(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      query,
    );
  }

  @Get('control/batches/:id')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Control batch detail (secret numbers, no names)' })
  getControlBatch(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.control.getBatch(this.scope.requireSchool(schoolId), actorFromRequest(req), id);
  }

  @Post('control/batches/:id/generate-secrets')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Generate shuffled secret numbers for the class' })
  generateSecrets(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.control.generateSecrets(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      id,
    );
  }

  @Put('control/batches/:id/entries/:entryId/first')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'First entry of a control paper' })
  enterFirst(
    @Param('id') id: string,
    @Param('entryId') entryId: string,
    @Body() dto: ControlScoreDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.control.enterFirst(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      id,
      entryId,
      dto,
    );
  }

  @Put('control/batches/:id/entries/:entryId/second')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Second entry (must be a different person)' })
  enterSecond(
    @Param('id') id: string,
    @Param('entryId') entryId: string,
    @Body() dto: ControlScoreDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.control.enterSecond(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      id,
      entryId,
      dto,
    );
  }

  @Post('control/batches/:id/entries/:entryId/resolve')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Resolve a first/second mismatch with a note' })
  resolveEntry(
    @Param('id') id: string,
    @Param('entryId') entryId: string,
    @Body() dto: ResolveControlEntryDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.control.resolveEntry(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      id,
      entryId,
      dto,
    );
  }

  @Post('control/batches/:id/apply-grace')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Apply grace (رأفة) within graceMax' })
  applyGrace(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.control.applyGraceToBatch(
      this.scope.requireSchool(schoolId),
      actorFromRequest(req),
      id,
    );
  }

  @Post('control/batches/:id/finalize')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Finalize control into component grades' })
  finalizeControl(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.control.finalize(this.scope.requireSchool(schoolId), actorFromRequest(req), id);
  }

  @Get('control/batches/:id/sheet')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Recording sheet by secret number (no names)' })
  controlSheet(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.control.sheet(this.scope.requireSchool(schoolId), actorFromRequest(req), id);
  }

  @Get('control/batches/:id/mapping')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Secret number → student mapping (top admin only)' })
  controlMapping(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.control.mapping(this.scope.requireSchool(schoolId), actorFromRequest(req), id);
  }
}
