import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Headers,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser, Public } from '../../platform/auth/decorators';
import {
  CreateCafeteriaItemDto,
  CreateCafeteriaOrderDto,
  NfcCafeteriaCheckoutDto,
  PosCafeteriaCheckoutDto,
  RegisterCafeteriaPosDeviceDto,
  QueryCafeteriaItemsDto,
  QueryCafeteriaOrdersDto,
  RefundCafeteriaOrderDto,
  UpdateCafeteriaItemDto,
} from './dto';
import {
  CafeteriaItemEntity,
  CafeteriaOrderEntity,
  CafeteriaOrderItemEntity,
} from './entities';
import { CafeteriaService } from './cafeteria.service';

@ApiTags('Cafeteria')
@ApiBearerAuth()
@Controller('cafeteria')
@Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'CafeteriaStaff'], requireSchoolAccess: true })
export class CafeteriaController {
  constructor(private readonly cafeteriaService: CafeteriaService) {}

  @Get('items')
  @ApiOperation({ summary: 'List cafeteria items for the current school' })
  @ApiResponse({ status: 200, type: [CafeteriaItemEntity] })
  listItems(
    @Query() query: QueryCafeteriaItemsDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaItemEntity[]> {
    return this.cafeteriaService.listItems(this.requireSchoolId(schoolId), query);
  }

  @Get('items/:id')
  @ApiOperation({ summary: 'Get a cafeteria item by id' })
  @ApiResponse({ status: 200, type: CafeteriaItemEntity })
  getItem(
    @Param('id', ParseUUIDPipe) itemId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaItemEntity> {
    return this.cafeteriaService.getItem(this.requireSchoolId(schoolId), itemId);
  }

  @Post('items')
  @ApiOperation({ summary: 'Create a cafeteria item' })
  @ApiResponse({ status: 201, type: CafeteriaItemEntity })
  createItem(
    @Body() dto: CreateCafeteriaItemDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaItemEntity> {
    return this.cafeteriaService.createItem(this.requireSchoolId(schoolId), dto);
  }

  @Patch('items/:id')
  @ApiOperation({ summary: 'Update a cafeteria item' })
  @ApiResponse({ status: 200, type: CafeteriaItemEntity })
  updateItem(
    @Param('id', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateCafeteriaItemDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaItemEntity> {
    return this.cafeteriaService.updateItem(this.requireSchoolId(schoolId), itemId, dto);
  }

  @Patch('items/:id/activate')
  @ApiOperation({ summary: 'Activate a cafeteria item' })
  @ApiResponse({ status: 200, type: CafeteriaItemEntity })
  activateItem(
    @Param('id', ParseUUIDPipe) itemId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaItemEntity> {
    return this.cafeteriaService.activateItem(this.requireSchoolId(schoolId), itemId);
  }

  @Patch('items/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate a cafeteria item' })
  @ApiResponse({ status: 200, type: CafeteriaItemEntity })
  deactivateItem(
    @Param('id', ParseUUIDPipe) itemId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaItemEntity> {
    return this.cafeteriaService.deactivateItem(this.requireSchoolId(schoolId), itemId);
  }

  @Post('orders')
  @ApiOperation({ summary: 'Create a cafeteria order and pay from wallet' })
  @ApiResponse({ status: 201, type: CafeteriaOrderEntity })
  createOrder(
    @Body() dto: CreateCafeteriaOrderDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<CafeteriaOrderEntity> {
    return this.cafeteriaService.createOrder(this.requireSchoolId(schoolId), userId, dto);
  }


  @Get('pos/device')
  @ApiOperation({ summary: 'Registered cafeteria POS terminal status for the current school' })
  posDeviceStatus(@CurrentSchool() schoolId?: string | null) {
    return this.cafeteriaService.getPosDeviceStatus(this.requireSchoolId(schoolId));
  }

  @Post('pos/device')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Register the cafeteria POS terminal once (secret stored hashed, shown once)',
  })
  registerPosDevice(
    @Body() dto: RegisterCafeteriaPosDeviceDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ) {
    return this.cafeteriaService.registerPosDevice(
      this.requireSchoolId(schoolId),
      userId,
      dto.deviceUid,
    );
  }


  @Get('pos/students')
  @ApiOperation({ summary: 'Search students for the POS combobox (name/code, current school)' })
  searchPosStudents(
    @Query('search') search: string | undefined,
    @CurrentSchool() schoolId?: string | null,
  ) {
    return this.cafeteriaService.searchPosStudents(this.requireSchoolId(schoolId), search ?? '');
  }

  @Post('pos/checkout')
  @ApiOperation({
    summary:
      'Staff POS sale by card tap or student search; terminal verified server-side, no credentials typed per sale',
  })
  @ApiResponse({ status: 201, type: CafeteriaOrderEntity })
  posCheckout(
    @Body() dto: PosCafeteriaCheckoutDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<CafeteriaOrderEntity> {
    return this.cafeteriaService.createPosCheckout(this.requireSchoolId(schoolId), userId, dto);
  }

  @Post('pos/nfc-checkout')
  @Public()
  @Auth({ roles: [], schoolScoped: false })
  @ApiOperation({ summary: 'Complete a cafeteria order using an NFC scan and wallet payment' })
  @ApiResponse({ status: 201, type: CafeteriaOrderEntity })
  nfcCheckout(
    @Body() dto: NfcCafeteriaCheckoutDto,
    @Headers('x-device-uid') deviceUid?: string,
    @Headers('x-device-secret') deviceSecret?: string,
    @CurrentUser('id') userId?: string,
  ): Promise<CafeteriaOrderEntity> {
    return this.cafeteriaService.createNfcCheckout(
      (deviceUid ?? '').trim(),
      (deviceSecret ?? '').trim(),
      dto,
      userId,
    );
  }

  @Get('orders')
  @ApiOperation({ summary: 'List cafeteria orders for the current school' })
  @ApiResponse({ status: 200, type: [CafeteriaOrderEntity] })
  listOrders(
    @Query() query: QueryCafeteriaOrdersDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaOrderEntity[]> {
    return this.cafeteriaService.listOrders(this.requireSchoolId(schoolId), query);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Get a cafeteria order by id' })
  @ApiResponse({ status: 200, type: CafeteriaOrderEntity })
  getOrder(
    @Param('id', ParseUUIDPipe) orderId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaOrderEntity> {
    return this.cafeteriaService.getOrder(this.requireSchoolId(schoolId), orderId);
  }

  @Get('orders/:id/items')
  @ApiOperation({ summary: 'List items for a cafeteria order' })
  @ApiResponse({ status: 200, type: [CafeteriaOrderItemEntity] })
  listOrderItems(
    @Param('id', ParseUUIDPipe) orderId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CafeteriaOrderItemEntity[]> {
    return this.cafeteriaService.listOrderItems(this.requireSchoolId(schoolId), orderId);
  }

  @Post('orders/:id/refund')
  @ApiOperation({ summary: 'Refund or cancel a cafeteria order safely' })
  @ApiResponse({ status: 200, type: CafeteriaOrderEntity })
  refundOrder(
    @Param('id', ParseUUIDPipe) orderId: string,
    @Body() dto: RefundCafeteriaOrderDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<CafeteriaOrderEntity> {
    return this.cafeteriaService.refundOrder(this.requireSchoolId(schoolId), orderId, userId, dto);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
