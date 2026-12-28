import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import {
  CreateFinancialPeriodDto,
  CreateLedgerAccountDto,
  CreateManualJournalDto,
  CreateOpeningBalanceDto,
  ApplyReconciliationSafeDto,
  QueryLedgerDto,
  QueryLedgerAccountsDto,
  QueryFinanceCurrencyResolutionDto,
  ResolveFinanceCurrencyDto,
  SetLedgerAccountActiveDto,
  UpdateLedgerAccountDto,
  UpsertFinanceMappingDto,
} from './dto';
import {
  LedgerAccountEntity,
  LedgerAccountTreeEntity,
  LedgerBackfillApplyResponseEntity,
  LedgerJournalEntity,
  LedgerBackfillDryRunResponseEntity,
  LedgerReconciliationSummaryEntity,
  LedgerPostingEntity,
  LedgerSeedAccountsResponseEntity,
  LedgerStudentStatementResponseEntity,
  LedgerTrialBalanceResponseEntity,
  FinanceCurrencyResolutionDryRunEntity,
  FinanceReconciliationApplySafeEntity,
  FinanceReconciliationDryRunEntity,
} from './entities';
import { LedgerService } from './ledger.service';
import { ApplyLedgerBackfillDto } from './dto';

@ApiTags('Ledger')
@ApiBearerAuth()
@Controller('ledger')
@Auth({
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
  requireSchoolAccess: true,
})
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Get('accounts')
  @Auth({ permissions: ['finance:accounts:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'List ledger accounts for the current school' })
  @ApiResponse({ status: 200, type: [LedgerAccountEntity] })
  listAccounts(
    @Query() query: QueryLedgerAccountsDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerAccountEntity[]> {
    return this.ledgerService.listAccounts(this.requireSchoolId(schoolId), query);
  }

  @Get('accounts/tree')
  @Auth({ permissions: ['finance:accounts:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get ledger account tree for the current school' })
  @ApiResponse({ status: 200, type: [LedgerAccountTreeEntity] })
  getAccountsTree(@CurrentSchool() schoolId?: string): Promise<LedgerAccountTreeEntity[]> {
    return this.ledgerService.getAccountsTree(this.requireSchoolId(schoolId));
  }

  @Post('accounts/seed-defaults')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Seed the default ledger chart of accounts for the current school' })
  @ApiResponse({ status: 200, type: LedgerSeedAccountsResponseEntity })
  seedDefaultAccounts(
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ): Promise<LedgerSeedAccountsResponseEntity> {
    return this.ledgerService.seedDefaultAccountsForSchool(
      this.requireSchoolId(schoolId),
      user?.id ?? user?.sub,
    );
  }

  @Get('accounts/:id')
  @Auth({ permissions: ['finance:accounts:read'], requireSchoolAccess: true })
  getAccountDetails(@Param('id') accountId: string, @CurrentSchool() schoolId?: string) {
    return this.ledgerService.getAccountDetails(this.requireSchoolId(schoolId), accountId);
  }

  @Post('journals/manual')
  @Auth({ permissions: ['finance:manual-journals:post'], requireSchoolAccess: true })
  postManualJournal(
    @Body() body: CreateManualJournalDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.postManualJournal(
      this.requireSchoolId(schoolId),
      body,
      user?.id ?? user?.sub,
    );
  }

  @Post('opening-balances')
  @Auth({ permissions: ['finance:opening-balances:post'], requireSchoolAccess: true })
  postOpeningBalance(
    @Body() body: CreateOpeningBalanceDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.postOpeningBalance(
      this.requireSchoolId(schoolId),
      body,
      user?.id ?? user?.sub,
    );
  }

  @Post('accounts')
  @Auth({ permissions: ['finance:accounts:manage'], requireSchoolAccess: true })
  createAccount(
    @Body() body: CreateLedgerAccountDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.createAccount(
      this.requireSchoolId(schoolId),
      body,
      user?.id ?? user?.sub,
    );
  }

  @Patch('accounts/:id')
  @Auth({ permissions: ['finance:accounts:manage'], requireSchoolAccess: true })
  updateAccount(
    @Param('id') accountId: string,
    @Body() body: UpdateLedgerAccountDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.ledgerService.updateAccount(this.requireSchoolId(schoolId), accountId, body);
  }

  @Patch('accounts/:id/active')
  @Auth({ permissions: ['finance:accounts:manage'], requireSchoolAccess: true })
  setAccountActive(
    @Param('id') accountId: string,
    @Body() body: SetLedgerAccountActiveDto,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.ledgerService.setAccountActive(
      this.requireSchoolId(schoolId),
      accountId,
      body.isActive,
    );
  }

  @Get('periods')
  @Auth({ permissions: ['finance:periods:read'], requireSchoolAccess: true })
  listPeriods(@CurrentSchool() schoolId?: string) {
    return this.ledgerService.listFinancialPeriods(this.requireSchoolId(schoolId));
  }

  @Post('periods')
  @Auth({ permissions: ['finance:periods:manage'], requireSchoolAccess: true })
  createPeriod(
    @Body() body: CreateFinancialPeriodDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.createFinancialPeriod(
      this.requireSchoolId(schoolId),
      body,
      user?.id ?? user?.sub,
    );
  }

  @Post('periods/:id/close')
  @Auth({ permissions: ['finance:periods:manage'], requireSchoolAccess: true })
  closePeriod(
    @Param('id') periodId: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.closeFinancialPeriod(
      this.requireSchoolId(schoolId),
      periodId,
      user?.id ?? user?.sub,
    );
  }

  @Post('periods/:id/reopen')
  @Auth({ permissions: ['finance:periods:reopen'], requireSchoolAccess: true })
  reopenPeriod(
    @Param('id') periodId: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.reopenFinancialPeriod(
      this.requireSchoolId(schoolId),
      periodId,
      user?.id ?? user?.sub,
    );
  }

  @Get('mappings')
  @Auth({ permissions: ['finance:mappings:read'], requireSchoolAccess: true })
  listMappings(@CurrentSchool() schoolId?: string) {
    return this.ledgerService.listAccountMappings(this.requireSchoolId(schoolId));
  }

  @Put('mappings')
  @Auth({ permissions: ['finance:mappings:manage'], requireSchoolAccess: true })
  upsertMapping(
    @Body() body: UpsertFinanceMappingDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.upsertAccountMapping(
      this.requireSchoolId(schoolId),
      body.mappingKey,
      body.accountId,
      user?.id ?? user?.sub,
    );
  }

  @Get('readiness')
  @Auth({ permissions: ['finance:readiness:read'], requireSchoolAccess: true })
  getReadiness(@CurrentSchool() schoolId?: string) {
    return this.ledgerService.getFinanceReadiness(this.requireSchoolId(schoolId));
  }

  @Get('journals')
  @Auth({ permissions: ['finance:journals:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'List ledger journals for the current school' })
  @ApiResponse({ status: 200, type: [LedgerJournalEntity] })
  listJournals(
    @Query() query: QueryLedgerDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerJournalEntity[]> {
    return this.ledgerService.listJournals(this.requireSchoolId(schoolId), query);
  }

  @Get('journals/:id')
  @Auth({ permissions: ['finance:journals:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get a ledger journal by id' })
  @ApiResponse({ status: 200, type: LedgerJournalEntity })
  getJournal(
    @Param('id') journalId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerJournalEntity> {
    return this.ledgerService.getJournal(this.requireSchoolId(schoolId), journalId);
  }

  @Get('journals/:id/postings')
  @Auth({ permissions: ['finance:journals:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'List ledger postings for a journal' })
  @ApiResponse({ status: 200, type: [LedgerPostingEntity] })
  getJournalPostings(
    @Param('id') journalId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerPostingEntity[]> {
    return this.ledgerService.getJournalPostings(this.requireSchoolId(schoolId), journalId);
  }

  @Get('students/:studentId/statement')
  @Auth({ roles: ['Admin', 'Manager', 'Accountant'], permissions: ['finance:reports:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get student ledger statement' })
  @ApiResponse({ status: 200, type: LedgerStudentStatementResponseEntity })
  getStudentStatement(
    @Param('studentId') studentId: string,
    @Query() query: QueryLedgerDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerStudentStatementResponseEntity> {
    return this.ledgerService.getStudentStatement(this.requireSchoolId(schoolId), studentId, query);
  }

  @Get('trial-balance')
  @Auth({ permissions: ['finance:reports:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get ledger trial balance' })
  @ApiResponse({ status: 200, type: LedgerTrialBalanceResponseEntity })
  getTrialBalance(
    @Query() query: QueryLedgerDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerTrialBalanceResponseEntity> {
    return this.ledgerService.getTrialBalance(this.requireSchoolId(schoolId), query);
  }

  @Get('reports/profit-and-loss')
  @Auth({ permissions: ['finance:reports:read'], requireSchoolAccess: true })
  getProfitAndLoss(@Query() query: QueryLedgerDto, @CurrentSchool() schoolId?: string) {
    return this.ledgerService.getProfitAndLoss(this.requireSchoolId(schoolId), query);
  }

  @Get('reports/balance-sheet')
  @Auth({ permissions: ['finance:reports:read'], requireSchoolAccess: true })
  getBalanceSheet(@Query() query: QueryLedgerDto, @CurrentSchool() schoolId?: string) {
    return this.ledgerService.getBalanceSheet(this.requireSchoolId(schoolId), query);
  }

  @Get('reconciliation/summary')
  @Auth({ permissions: ['finance:reconciliation:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get reconciliation summary for the current school' })
  @ApiResponse({ status: 200, type: LedgerReconciliationSummaryEntity })
  getReconciliationSummary(
    @Query() query: QueryLedgerDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerReconciliationSummaryEntity> {
    return this.ledgerService.getReconciliationSummary(this.requireSchoolId(schoolId), query);
  }

  @Get('backfill/dry-run')
  @Auth({ permissions: ['finance:reconciliation:read'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Simulate historical ledger backfill without writing data' })
  @ApiResponse({ status: 200, type: LedgerBackfillDryRunResponseEntity })
  getBackfillDryRun(
    @Query() query: QueryLedgerDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<LedgerBackfillDryRunResponseEntity> {
    return this.ledgerService.getBackfillDryRun(this.requireSchoolId(schoolId), query);
  }

  @Get('currency-resolutions/dry-run')
  @Auth({ permissions: ['finance:currency-resolution:read'], requireSchoolAccess: true })
  getCurrencyResolutionDryRun(
    @Query() query: QueryFinanceCurrencyResolutionDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceCurrencyResolutionDryRunEntity> {
    return this.ledgerService.getHistoricalCurrencyDryRun(this.requireSchoolId(schoolId), query);
  }

  @Post('currency-resolutions/apply-deterministic')
  @Auth({ permissions: ['finance:currency-resolution:manage'], requireSchoolAccess: true })
  applyDeterministicCurrencyResolutions(
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.applyDeterministicCurrencyResolutions(
      this.requireSchoolId(schoolId),
      user?.id ?? user?.sub,
    );
  }

  @Post('currency-resolutions/resolve')
  @Auth({ permissions: ['finance:currency-resolution:manage'], requireSchoolAccess: true })
  resolveCurrency(
    @Body() body: ResolveFinanceCurrencyDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.ledgerService.resolveHistoricalCurrency(
      this.requireSchoolId(schoolId),
      body,
      user?.id ?? user?.sub,
    );
  }

  @Get('reconciliation/dry-run')
  @Auth({ permissions: ['finance:reconciliation:read'], requireSchoolAccess: true })
  getReconciliationDryRun(
    @Query() query: QueryLedgerDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceReconciliationDryRunEntity> {
    return this.ledgerService.getReconciliationDryRun(this.requireSchoolId(schoolId), query);
  }

  @Post('reconciliation/apply-safe')
  @Auth({ permissions: ['finance:reconciliation:apply'], requireSchoolAccess: true })
  applySafeReconciliation(
    @Body() body: ApplyReconciliationSafeDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ): Promise<FinanceReconciliationApplySafeEntity> {
    return this.ledgerService.applySafeReconciliation(
      this.requireSchoolId(schoolId),
      body,
      user?.id ?? user?.sub,
    );
  }

  @Post('backfill/apply')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Apply historical ledger backfill for the current school' })
  @ApiResponse({ status: 200, type: LedgerBackfillApplyResponseEntity })
  applyBackfill(
    @Body() body: ApplyLedgerBackfillDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ): Promise<LedgerBackfillApplyResponseEntity> {
    return this.ledgerService.applyBackfill(
      this.requireSchoolId(schoolId),
      user?.id ?? user?.sub,
      body,
    );
  }

  private requireSchoolId(schoolId?: string): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
