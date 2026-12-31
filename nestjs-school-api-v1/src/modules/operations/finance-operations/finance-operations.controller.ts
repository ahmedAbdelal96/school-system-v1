import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import {
  CreateExpenseDto,
  CreatePurchaseDto,
  CreateSupplierDto,
  GeneratePayrollRunDto,
  PatchPayrollItemDto,
  PayPayrollRunDto,
  PayPurchaseDto,
  QueryExpensesDto,
  QueryIncomeStatementDto,
  QueryPurchasesDto,
  QuerySuppliersDto,
  ReturnPurchaseDto,
  ReverseFinanceDto,
  UpsertSalaryStructureDto,
} from './finance-operations.dto';
import { FinanceOperationsService } from './finance-operations.service';

/**
 * Role policy (actual RoleType names in the schema):
 *  - expenses / purchases / income statement: Admin, Manager, Accountant
 *  - salary structures / payroll runs / employees: Admin, Manager, HR
 *  - my payslips: any authenticated school user, own rows only
 * Superadmin/ITSupport bypass role checks in RoleGuard by design.
 */
const FINANCE_ROLES = ['Admin', 'Manager', 'Accountant'];
const PAYROLL_ROLES = ['Admin', 'Manager', 'HR'];

@ApiTags('Finance Operations')
@ApiBearerAuth()
@Controller('finance')
export class FinanceOperationsController {
  constructor(private readonly finance: FinanceOperationsService) {}

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('يجب اختيار مدرسة للوصول إلى المالية');
    }
    return schoolId;
  }

  private requireUserId(user: { id?: string; sub?: string } | undefined): string {
    const userId = user?.id ?? user?.sub;
    if (!userId) {
      throw new ForbiddenException('المستخدم غير مسجل الدخول');
    }
    return userId;
  }

  // Expenses -----------------------------------------------------------

  @Get('expenses')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'List school expenses with totals' })
  listExpenses(@Query() query: QueryExpensesDto, @CurrentSchool() schoolId?: string) {
    return this.finance.listExpenses(this.requireSchoolId(schoolId), query);
  }

  @Post('expenses')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Create an expense (posted immediately unless approval is required)' })
  createExpense(
    @Body() dto: CreateExpenseDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.createExpense(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      dto,
    );
  }

  @Post('expenses/:id/approve')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Approve a pending expense and post its journal' })
  approveExpense(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.approveExpense(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      id,
    );
  }

  @Post('expenses/:id/reverse')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Reverse a posted expense with a documented reversal journal' })
  reverseExpense(
    @Param('id') id: string,
    @Body() dto: ReverseFinanceDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.reverseExpense(this.requireSchoolId(schoolId), this.requireUserId(user), id, dto);
  }

  @Post('expenses/:id/reject')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Reject a pending expense' })
  rejectExpense(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.rejectExpense(this.requireSchoolId(schoolId), this.requireUserId(user), id);
  }

  @Delete('expenses/:id')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Delete a pending (draft) expense only' })
  deleteExpense(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    return this.finance.deleteExpense(this.requireSchoolId(schoolId), id);
  }

  @Get('expense-categories')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Preset expense categories plus categories already in use' })
  listExpenseCategories(@CurrentSchool() schoolId?: string) {
    return this.finance.listExpenseCategories(this.requireSchoolId(schoolId));
  }

  // Salary structures ----------------------------------------------------

  @Get('salary-structures')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'List salary structures for the school' })
  listSalaryStructures(@CurrentSchool() schoolId?: string) {
    return this.finance.listSalaryStructures(this.requireSchoolId(schoolId));
  }

  @Put('salary-structures/:employeeUserId')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Create or update an employee salary structure' })
  upsertSalaryStructure(
    @Param('employeeUserId') employeeUserId: string,
    @Body() dto: UpsertSalaryStructureDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.upsertSalaryStructure(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      employeeUserId,
      dto,
    );
  }

  @Get('employees')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'School employees eligible for a salary structure' })
  listEmployees(@CurrentSchool() schoolId?: string) {
    return this.finance.listEmployees(this.requireSchoolId(schoolId));
  }

  // Payroll runs ---------------------------------------------------------

  @Post('payroll-runs/generate')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Generate (or regenerate a draft) payroll run for a month' })
  generatePayrollRun(
    @Body() dto: GeneratePayrollRunDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.generatePayrollRun(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      dto,
    );
  }

  @Patch('payroll-runs/:id/items/:itemId')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Adjust one employee in a draft run without touching the structure' })
  patchPayrollItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: PatchPayrollItemDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.finance.patchPayrollItem(this.requireSchoolId(schoolId), id, itemId, dto);
  }

  @Post('payroll-runs/:id/approve')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Approve a draft payroll run' })
  approvePayrollRun(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.approvePayrollRun(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      id,
    );
  }

  @Post('payroll-runs/:id/reverse')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Reverse an approved or paid payroll run' })
  reversePayrollRun(
    @Param('id') id: string,
    @Body() dto: ReverseFinanceDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.reversePayrollRun(this.requireSchoolId(schoolId), this.requireUserId(user), id, dto);
  }

  @Post('payroll-runs/:id/pay')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Pay an approved payroll run and post its journal' })
  payPayrollRun(
    @Param('id') id: string,
    @Body() dto: PayPayrollRunDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.payPayrollRun(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      id,
      dto ?? {},
    );
  }

  @Get('payroll-runs')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'List payroll runs' })
  listPayrollRuns(@CurrentSchool() schoolId?: string) {
    return this.finance.listPayrollRuns(this.requireSchoolId(schoolId));
  }

  @Get('payroll-runs/:id')
  @Auth({ roles: PAYROLL_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get one payroll run with its items' })
  getPayrollRun(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    return this.finance.getPayrollRun(this.requireSchoolId(schoolId), id);
  }

  @Get('my-payslips')
  @Auth({ requireSchoolAccess: true })
  @ApiOperation({ summary: "Current employee's own payslips from approved/paid runs" })
  myPayslips(
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.myPayslips(this.requireSchoolId(schoolId), this.requireUserId(user));
  }

  // Suppliers ------------------------------------------------------------

  @Get('suppliers')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Search school suppliers for the purchase combobox' })
  listSuppliers(@Query() query: QuerySuppliersDto, @CurrentSchool() schoolId?: string) {
    return this.finance.listSuppliers(this.requireSchoolId(schoolId), query);
  }

  @Post('suppliers')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Quick-add a supplier (idempotent by name within the school)' })
  createSupplier(
    @Body() dto: CreateSupplierDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.createSupplier(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      dto,
    );
  }

  // Purchases ------------------------------------------------------------

  @Get('purchases')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'List purchases' })
  listPurchases(@Query() query: QueryPurchasesDto, @CurrentSchool() schoolId?: string) {
    return this.finance.listPurchases(this.requireSchoolId(schoolId), query);
  }

  @Post('purchases')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Create a purchase (paid purchases post a journal immediately)' })
  createPurchase(
    @Body() dto: CreatePurchaseDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.createPurchase(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      dto,
    );
  }

  @Post('purchases/:id/receive')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Mark a purchase as received' })
  receivePurchase(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.receivePurchase(this.requireSchoolId(schoolId), id, this.requireUserId(user));
  }

  @Post('purchases/:id/cancel')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Cancel a purchase before receipt or unpaid after receipt' })
  cancelPurchase(
    @Param('id') id: string,
    @Body() dto: ReverseFinanceDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.cancelPurchase(this.requireSchoolId(schoolId), this.requireUserId(user), id, dto);
  }

  @Post('purchases/:id/return')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Return a purchase (full or partial) after receipt' })
  returnPurchase(
    @Param('id') id: string,
    @Body() dto: ReturnPurchaseDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.returnPurchase(this.requireSchoolId(schoolId), this.requireUserId(user), id, dto);
  }

  @Post('purchases/:id/reverse')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Reverse a paid purchase (documented full return)' })
  reversePurchase(
    @Param('id') id: string,
    @Body() dto: ReverseFinanceDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.reversePurchase(this.requireSchoolId(schoolId), this.requireUserId(user), id, dto);
  }

  @Post('purchases/:id/pay')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Pay a purchase and post its journal' })
  payPurchase(
    @Param('id') id: string,
    @Body() dto: PayPurchaseDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { id?: string; sub?: string },
  ) {
    return this.finance.payPurchase(
      this.requireSchoolId(schoolId),
      this.requireUserId(user),
      id,
      dto ?? {},
    );
  }

  // Income statement -----------------------------------------------------

  @Get('income-statement')
  @Auth({ roles: FINANCE_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Income statement with explicit unposted items' })
  incomeStatement(@Query() query: QueryIncomeStatementDto, @CurrentSchool() schoolId?: string) {
    return this.finance.incomeStatement(this.requireSchoolId(schoolId), query);
  }
}
