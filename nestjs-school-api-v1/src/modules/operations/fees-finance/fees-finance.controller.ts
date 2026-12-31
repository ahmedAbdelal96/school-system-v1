import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser, Public } from '../../platform/auth/decorators';
import { FeesFinanceService } from './fees-finance.service';
import { SiblingPolicyService } from './services/sibling-policy.service';
import { DigitalTuitionCheckoutService } from './services/digital-tuition-checkout.service';
import { PaymentPlanService } from './services/payment-plan.service';
import { PaymentChannelsService } from './services/payment-channels.service';
import { CollectionOverviewService } from './services/collection-overview.service';
import { AccountantDeskService } from './services/accountant-desk.service';
import { TaxService } from '../../platform/printing/services/tax.service';
import {
  CreateAdjustmentDto,
  CloseDayDto,
  CreateFeeStructureDto,
  GenerateInvoicesDto,
  InvoiceActionDto,
  MergeInstallmentsDto,
  MoveInstallmentDueDateDto,
  PostPaymentDto,
  QueryFinanceExceptionsDto,
  QueryDayCloseDto,
  QueryFeeInvoicesDto,
  QueryFeeStructuresDto,
  QueryReminderCandidatesDto,
  QueryStudentLedgerDto,
  ReallocatePaymentDto,
  RecalculateOverdueDto,
  RegenerateInstallmentsDto,
  ReversePaymentDto,
  SplitInstallmentDto,
  WaiveInvoiceBalanceDto,
  UpdateSiblingPolicyDto,
  PreviewSiblingDiscountsDto,
  CreateDigitalCheckoutSessionDto,
  DigitalTuitionWebhookDto,
  CreateFeePaymentPolicyDto,
  QueryFeePaymentPoliciesDto,
  UpdateFeePaymentPolicyDto,
} from './dto';

@ApiTags('Fees Finance')
@ApiBearerAuth()
@Controller('fees-finance')
@Auth({
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'PARENT'],
  requireSchoolAccess: true,
})
export class FeesFinanceController {
  constructor(
    private readonly service: FeesFinanceService,
    private readonly siblingPolicyService: SiblingPolicyService,
    private readonly digitalTuitionCheckoutService: DigitalTuitionCheckoutService,
    private readonly paymentPlanService: PaymentPlanService,
    private readonly paymentChannelsService: PaymentChannelsService,
    private readonly collectionOverviewService: CollectionOverviewService,
    private readonly accountantDeskService: AccountantDeskService,
    private readonly taxService: TaxService,
  ) {}

  @Get('sibling-policy')
  @ApiOperation({ summary: 'Get school sibling discount policy' })
  getSiblingPolicy(@CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.siblingPolicyService.getPolicy(scopedSchoolId);
  }

  @Put('sibling-policy')
  @ApiOperation({ summary: 'Update school sibling discount policy' })
  updateSiblingPolicy(
    @Body() dto: UpdateSiblingPolicyDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    this.service.requireControlRole(user);
    return this.siblingPolicyService.updatePolicy(scopedSchoolId, dto, user);
  }

  @Post('sibling-policy/preview')
  @ApiOperation({ summary: 'Dry-run preview sibling discounts for cohort' })
  async previewSiblingDiscounts(
    @Body() dto: PreviewSiblingDiscountsDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    const structure = await this.service.getValidatedStructure(
      dto.structureId || '',
      scopedSchoolId,
      dto.academicYearId,
    );
    return this.siblingPolicyService.previewSiblingDiscounts(scopedSchoolId, dto, structure);
  }

  @Post('structures')
  @ApiOperation({ summary: 'Create fee structure' })
  createStructure(
    @Body() dto: CreateFeeStructureDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.createStructure(dto, user, schoolId);
  }

  @Get('structures')
  @ApiOperation({ summary: 'List fee structures' })
  listStructures(
    @Query() query: QueryFeeStructuresDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.listStructures(query, user, schoolId);
  }

  @Get('payment-plans')
  @ApiOperation({ summary: 'List school payment plans' })
  listPaymentPlans(
    @Query() query: QueryFeePaymentPoliciesDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.paymentPlanService.listPolicies(scopedSchoolId, query);
  }

  @Post('payment-plans')
  @ApiOperation({ summary: 'Create a draft school payment plan' })
  createPaymentPlan(
    @Body() dto: CreateFeePaymentPolicyDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    this.service.requireControlRole(user);
    return this.paymentPlanService.createPolicy(scopedSchoolId, dto, user?.id);
  }

  @Put('payment-plans/:id')
  @ApiOperation({ summary: 'Update a draft school payment plan' })
  updatePaymentPlan(
    @Param('id') id: string,
    @Body() dto: UpdateFeePaymentPolicyDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    this.service.requireControlRole(user);
    return this.paymentPlanService.updatePolicy(scopedSchoolId, id, dto, user?.id);
  }

  @Post('payment-plans/:id/activate')
  @ApiOperation({ summary: 'Activate a complete school payment plan' })
  activatePaymentPlan(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    this.service.requireControlRole(user);
    return this.paymentPlanService.activatePolicy(scopedSchoolId, id, user?.id);
  }

  @Post('payment-plans/:id/archive')
  @ApiOperation({ summary: 'Archive a school payment plan' })
  archivePaymentPlan(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    this.service.requireControlRole(user);
    return this.paymentPlanService.archivePolicy(scopedSchoolId, id, user?.id);
  }

  @Delete('structures/:id')
  @ApiOperation({ summary: 'Deactivate fee structure' })
  deactivateStructure(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.deactivateStructure(id, user, schoolId);
  }

  @Get('structures/fee-types')
  @ApiOperation({ summary: 'Distinct fee types already used by active structures in this school' })
  listFeeTypes(@CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    return this.service.listFeeTypes(user, schoolId);
  }

  @Post('invoices/generate/preview')
  @ApiOperation({ summary: 'Preview invoice generation counts and totals without writing' })
  previewGenerateInvoices(
    @Body() dto: GenerateInvoicesDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.previewGenerateInvoices(dto, user, schoolId);
  }

  @Post('invoices/generate')
  @ApiOperation({ summary: 'Generate invoices and installments for scoped students' })
  generateInvoices(
    @Body() dto: GenerateInvoicesDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.generateInvoices(dto, user, schoolId);
  }

  @Get('invoices')
  @ApiOperation({ summary: 'List invoices' })
  listInvoices(
    @Query() query: QueryFeeInvoicesDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.listInvoices(query, user, schoolId);
  }

  @Get('invoices/:id')
  @ApiOperation({ summary: 'Get invoice details' })
  getInvoice(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getInvoice(id, user, schoolId);
  }

  @Get('invoices/:id/tax-invoice')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'فاتورة ضريبية مبسطة مع QR ZATCA ومستند ETA الداخلي' })
  getTaxInvoice(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    const roles: string[] =
      user?.roles ?? (user?.role ? [user.role] : user?.activePersona ? [user.activePersona] : []);
    return this.taxService.taxInvoice(scopedSchoolId, { userId: user?.id ?? user?.sub, roles }, id);
  }

  @Post('invoices/:id/lock')
  @ApiOperation({ summary: 'Lock invoice' })
  lockInvoice(
    @Param('id') id: string,
    @Body() dto: InvoiceActionDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.lockInvoice(id, dto, user, schoolId);
  }

  @Post('invoices/:id/unlock')
  @ApiOperation({ summary: 'Unlock invoice' })
  unlockInvoice(
    @Param('id') id: string,
    @Body() dto: InvoiceActionDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.unlockInvoice(id, dto, user, schoolId);
  }

  @Post('invoices/:id/cancel')
  @ApiOperation({ summary: 'Cancel/Void invoice' })
  cancelInvoice(
    @Param('id') id: string,
    @Body() dto: InvoiceActionDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.cancelInvoice(id, dto, user, schoolId);
  }

  @Post('invoices/:id/reopen')
  @ApiOperation({ summary: 'Reopen cancelled invoice' })
  reopenInvoice(
    @Param('id') id: string,
    @Body() dto: InvoiceActionDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.reopenInvoice(id, dto, user, schoolId);
  }

  @Post('invoices/:id/waive')
  @ApiOperation({ summary: 'Waive full/partial invoice remaining balance' })
  waiveBalance(
    @Param('id') id: string,
    @Body() dto: WaiveInvoiceBalanceDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.waiveInvoiceBalance(id, dto, user, schoolId);
  }

  @Post('installments/regenerate')
  @ApiOperation({ summary: 'Regenerate pending installment schedule for unpaid balance' })
  regenerateInstallments(
    @Body() dto: RegenerateInstallmentsDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.regenerateInstallments(dto, user, schoolId);
  }

  @Post('installments/:id/move-due-date')
  @ApiOperation({ summary: 'Move pending installment due date' })
  moveInstallmentDueDate(
    @Param('id') id: string,
    @Body() dto: MoveInstallmentDueDateDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.moveInstallmentDueDate(id, dto, user, schoolId);
  }

  @Post('installments/:id/split')
  @ApiOperation({ summary: 'Split a pending installment' })
  splitInstallment(
    @Param('id') id: string,
    @Body() dto: SplitInstallmentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.splitInstallment(id, dto, user, schoolId);
  }

  @Post('installments/merge')
  @ApiOperation({ summary: 'Merge pending installments' })
  mergeInstallments(
    @Body() dto: MergeInstallmentsDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.mergeInstallments(dto, user, schoolId);
  }

  @Post('payments')
  @ApiOperation({ summary: 'Post payment (idempotent)' })
  postPayment(
    @Body() dto: PostPaymentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.postPayment(dto, user, schoolId);
  }

  @Get('payments/:id/receipt')
  @ApiOperation({ summary: 'Get payment receipt by payment id' })
  getReceipt(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getReceipt(id, user, schoolId);
  }

  @Post('payments/:id/reverse')
  @ApiOperation({ summary: 'Reverse/refund payment amount' })
  reversePayment(
    @Param('id') id: string,
    @Body() dto: ReversePaymentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.reversePayment(id, dto, user, schoolId);
  }

  @Post('payments/:id/reallocate')
  @ApiOperation({ summary: 'Correct payment allocations' })
  reallocatePayment(
    @Param('id') id: string,
    @Body() dto: ReallocatePaymentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.reallocatePayment(id, dto, user, schoolId);
  }

  @Post('adjustments')
  @ApiOperation({ summary: 'Create debit/credit adjustment' })
  createAdjustment(
    @Body() dto: CreateAdjustmentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.createAdjustment(dto, user, schoolId);
  }

  @Post('operations/recalculate-overdue')
  @ApiOperation({ summary: 'Deterministic overdue recalculation' })
  recalculateOverdue(
    @Body() dto: RecalculateOverdueDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.recalculateOverdue(dto, user, schoolId);
  }

  @Get('operations/reminder-candidates')
  @ApiOperation({ summary: 'Reminder candidate list for overdue invoices' })
  reminderCandidates(
    @Query() query: QueryReminderCandidatesDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getReminderCandidates(query, user, schoolId);
  }

  @Get('operations/day-close')
  @ApiOperation({ summary: 'Cashier/day-close operational summary' })
  getDayCloseSummary(
    @Query() query: QueryDayCloseDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getDayCloseSummary(query, user, schoolId);
  }

  @Post('operations/day-close/close')
  @ApiOperation({ summary: 'Close day and enforce hard guardrails' })
  closeDay(@Body() dto: CloseDayDto, @CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    return this.service.closeDay(dto, user, schoolId);
  }

  @Get('operations/exceptions')
  @ApiOperation({ summary: 'Finance corrective exceptions queue' })
  getExceptions(
    @Query() query: QueryFinanceExceptionsDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getExceptions(query, user, schoolId);
  }

  @Get('invoices/:id/timeline')
  @ApiOperation({ summary: 'Invoice operational finance timeline' })
  getInvoiceTimeline(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getInvoiceTimeline(id, user, schoolId);
  }

  @Get('ledger/:studentId')
  @ApiOperation({ summary: 'Get student finance ledger' })
  getStudentLedger(
    @Param('studentId') studentId: string,
    @Query() query: QueryStudentLedgerDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.getStudentLedger(studentId, query, user, schoolId);
  }

  /** Country payment channels with honest per-channel state. */
  @Get('payment-channels')
  @ApiOperation({ summary: 'قنوات دفع البلد وحالة تفعيلها' })
  getPaymentChannels(@CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.paymentChannelsService.statusForSchool(scopedSchoolId);
  }

  @Patch('payment-channels')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تفعيل/إيقاف قنوات دفع المدرسة' })
  updatePaymentChannels(
    @Body() dto: { enabledChannels: string[] },
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.paymentChannelsService.updateEnabled(scopedSchoolId, dto?.enabledChannels ?? []);
  }

  @Get('collection-overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'نظرة تحصيل: اليوم والشهر بالقناة والمتأخرات' })
  getCollectionOverview(@CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.collectionOverviewService.overview(scopedSchoolId);
  }


  /** مكتب المحاسب — شاشة واحدة: نظرة اليوم والطابور وإغلاقي. */
  @Get('desk/today')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'مكتب المحاسب: تحصيل اليوم والمتأخرات ومستحق اليوم ومصاريف اليوم ومتوقع إغلاقي' })
  getDeskToday(@CurrentUser() user: any, @CurrentSchool() schoolId?: string) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.accountantDeskService.today(scopedSchoolId, user);
  }

  @Get('desk/students')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'مكتب المحاسب: بحث طالب بالاسم أو الكود أو الفصل' })
  searchDeskStudents(
    @Query('search') search: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.accountantDeskService.searchStudents(scopedSchoolId, search || '');
  }

  @Get('desk/student/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'مكتب المحاسب: مستحقات الطالب وفواتيره وأقساطه وإخوته ومحفظته ورصيده الدائن' })
  getDeskStudent(
    @Param('studentId') studentId: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.accountantDeskService.student(scopedSchoolId, studentId);
  }

  @Post('desk/student/:studentId/apply-credit')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'تطبيق رصيد الطالب الدائن على فاتورة بقيد دفتري موثق' })
  applyDeskCredit(
    @Param('studentId') studentId: string,
    @Body() dto: { invoiceId: string; amount?: number; idempotencyKey?: string },
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.accountantDeskService.applyCredit(scopedSchoolId, studentId, dto, user);
  }

  @Post('checkout-session')
  @ApiOperation({ summary: 'Create 1-click digital checkout session for tuition settlement' })
  createCheckoutSession(
    @Body() dto: CreateDigitalCheckoutSessionDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.digitalTuitionCheckoutService.createCheckoutSession(user.id, scopedSchoolId, dto, user.roles || []);
  }

  @Get('checkout-session/:id')
  @ApiOperation({ summary: 'Get checkout session status and receipt' })
  getCheckoutSession(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = this.service.resolveSchoolScope(user, schoolId);
    return this.digitalTuitionCheckoutService.getCheckoutSession(id, scopedSchoolId, user.id);
  }

  @Public()
  @Post('webhooks/digital-tuition')
  @ApiOperation({ summary: 'Process gateway webhook callback with HMAC signature verification' })
  processGatewayWebhook(
    @Headers() headers: Record<string, any>,
    @Body() payload: DigitalTuitionWebhookDto,
    @Headers('x-gateway-signature') signature?: string,
  ) {
    return this.digitalTuitionCheckoutService.processGatewayWebhook(headers, payload, signature);
  }

  @Public()
  @Post('webhooks/moyasar')
  @ApiOperation({ summary: 'Moyasar webhook with shared-secret verification and payment re-fetch' })
  processMoyasarWebhook(@Body() payload: any) {
    return this.digitalTuitionCheckoutService.processMoyasarWebhook(payload);
  }
}
