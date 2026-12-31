import {
  Body,
  BadRequestException,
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
import { DeductWalletDto, RefundWalletTransactionDto, TopUpWalletDto } from './dto';
import { WalletEntity, WalletTransactionEntity } from './entities';
import { WalletService } from './wallet.service';
import { WalletMovementsQuery } from './dto/wallet-movements.query';
import { WalletOperationRequestDto } from './dto/wallet-operation-request.dto';
import { PaymentMethod } from '@prisma/client';

@ApiTags('Wallet')
@ApiBearerAuth()
@Controller('wallet')
@Auth({
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
  requireSchoolAccess: true,
})
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('operation-requests/pending')
  pendingOperations(@CurrentSchool() schoolId?: string | null, @CurrentUser('id') userId?: string) {
    if (!userId) throw new ForbiddenException('Authenticated user is required');
    return this.walletService.pendingOperations(this.requireSchoolId(schoolId), userId);
  }

  @Post('operation-requests')
  registerOperation(@Body() body: WalletOperationRequestDto, @CurrentSchool() schoolId?: string | null, @CurrentUser('id') userId?: string) {
    if (!userId) throw new ForbiddenException('Authenticated user is required');
    return this.walletService.registerOperation(this.requireSchoolId(schoolId), userId, body);
  }

  @Post('operation-requests/:key/execute')
  executeOperation(@Param('key', ParseUUIDPipe) key: string, @CurrentSchool() schoolId?: string | null, @CurrentUser('id') userId?: string) {
    if (!userId) throw new ForbiddenException('Authenticated user is required');
    return this.walletService.executeOperation(this.requireSchoolId(schoolId), userId, key);
  }

  @Get('students/search')
  searchStudents(@Query('q') query: string, @CurrentSchool() schoolId?: string | null) {
    return this.walletService.searchStudents(this.requireSchoolId(schoolId), query);
  }

  @Get('students/:studentId')
  @ApiOperation({ summary: 'Get or create the wallet for a student' })
  @ApiResponse({ status: 200, type: WalletEntity })
  getWalletByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<WalletEntity> {
    return this.walletService.getWalletByStudent(this.requireSchoolId(schoolId), studentId);
  }

  @Post('students/:studentId/create')
  @ApiOperation({ summary: 'Create the wallet for a student if missing' })
  @ApiResponse({ status: 201, type: WalletEntity })
  createWallet(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletEntity> {
    return this.walletService.createWalletForStudent(this.requireSchoolId(schoolId), studentId, userId);
  }

  @Patch(':walletId/freeze')
  @ApiOperation({ summary: 'Freeze a wallet' })
  @ApiResponse({ status: 200, type: WalletEntity })
  freezeWallet(
    @Param('walletId', ParseUUIDPipe) walletId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletEntity> {
    return this.walletService.freezeWallet(this.requireSchoolId(schoolId), walletId, userId);
  }

  @Patch(':walletId/unfreeze')
  @ApiOperation({ summary: 'Unfreeze a wallet' })
  @ApiResponse({ status: 200, type: WalletEntity })
  unfreezeWallet(
    @Param('walletId', ParseUUIDPipe) walletId: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletEntity> {
    return this.walletService.unfreezeWallet(this.requireSchoolId(schoolId), walletId, userId);
  }

  @Post(':walletId/top-up')
  @ApiOperation({ summary: 'Create a manual top-up for a wallet' })
  @ApiResponse({ status: 201, type: WalletTransactionEntity })
  topUp(
    @Param('walletId', ParseUUIDPipe) walletId: string,
    @Body() dto: TopUpWalletDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTransactionEntity> {
    if (!dto.idempotencyKey?.trim()) throw new BadRequestException('Idempotency key is required');
    if (dto.paymentMethod && dto.paymentMethod !== PaymentMethod.Cash) throw new BadRequestException('Manual wallet top-up must be cash');
    return this.walletService.topUp(this.requireSchoolId(schoolId), walletId, dto, userId);
  }

  @Post(':walletId/deduct')
  @ApiOperation({ summary: 'Create a manual deduction from a wallet' })
  @ApiResponse({ status: 201, type: WalletTransactionEntity })
  deduct(
    @Param('walletId', ParseUUIDPipe) walletId: string,
    @Body() dto: DeductWalletDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTransactionEntity> {
    if (!dto.idempotencyKey?.trim()) throw new BadRequestException('Idempotency key is required');
    return this.walletService.deduct(this.requireSchoolId(schoolId), walletId, dto, userId);
  }

  @Post('transactions/:transactionId/refund')
  @ApiOperation({ summary: 'Refund a wallet transaction' })
  @ApiResponse({ status: 201, type: WalletTransactionEntity })
  refund(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: RefundWalletTransactionDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<WalletTransactionEntity> {
    return this.walletService.refundTransaction(this.requireSchoolId(schoolId), transactionId, dto, userId);
  }

  @Get('transactions/:transactionId/receipt')
  getCashTopUpReceipt(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @CurrentSchool() schoolId?: string | null,
  ) {
    return this.walletService.getMovementReceipt(this.requireSchoolId(schoolId), transactionId);
  }

  @Get(':walletId/transactions')
  @ApiOperation({ summary: 'List transactions for a wallet' })
  @ApiResponse({ status: 200, description: 'Paginated wallet movements' })
  listTransactions(
    @Param('walletId', ParseUUIDPipe) walletId: string,
    @Query() query: WalletMovementsQuery,
    @CurrentSchool() schoolId?: string | null,
  ) {
    return this.walletService.listWalletMovements(this.requireSchoolId(schoolId), walletId, query);
  }

  @Get(':walletId/movements')
  listMovements(
    @Param('walletId', ParseUUIDPipe) walletId: string,
    @Query() query: WalletMovementsQuery,
    @CurrentSchool() schoolId?: string | null,
  ) {
    return this.walletService.listWalletMovements(this.requireSchoolId(schoolId), walletId, query);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
