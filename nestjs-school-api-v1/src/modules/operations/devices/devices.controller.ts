import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser, Public } from '../../platform/auth/decorators';
import {
  CreateDeviceDto,
  HeartbeatDeviceDto,
  IngestDeviceEventDto,
  QueryDeviceEventsDto,
  QueryDevicesDto,
  UpdateDeviceDto,
} from './dto';
import {
  DeviceEntity,
  DeviceHeartbeatResponseEntity,
  DeviceEventEntity,
  DeviceProvisioningResponseEntity,
} from './entities';
import { DevicesService } from './devices.service';

@ApiTags('Devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'List devices for the current school' })
  @ApiResponse({ status: 200, type: [DeviceEntity] })
  listDevices(
    @Query() query: QueryDevicesDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<DeviceEntity[]> {
    return this.devicesService.listDevices(this.requireSchoolId(schoolId), query);
  }

  @Get('events')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'List raw device events for the current school' })
  @ApiResponse({ status: 200, type: [DeviceEventEntity] })
  listEvents(
    @Query() query: QueryDeviceEventsDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<DeviceEventEntity[]> {
    return this.devicesService.listDeviceEvents(this.requireSchoolId(schoolId), query);
  }

  @Get('events/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a raw device event by id' })
  @ApiResponse({ status: 200, type: DeviceEventEntity })
  getEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<DeviceEventEntity> {
    return this.devicesService.getDeviceEventById(this.requireSchoolId(schoolId), id);
  }

  @Public()
  @Post('events/ingest')
  @ApiOperation({ summary: 'Ingest a raw device event' })
  @ApiResponse({ status: 201, type: DeviceEventEntity })
  ingestEvent(@Body() dto: IngestDeviceEventDto): Promise<DeviceEventEntity> {
    return this.devicesService.ingestEvent(dto);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a device by ID' })
  @ApiResponse({ status: 200, type: DeviceEntity })
  getDevice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<DeviceEntity> {
    return this.devicesService.getDeviceById(this.requireSchoolId(schoolId), id);
  }

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Register a device for the current school' })
  @ApiResponse({ status: 201, type: DeviceProvisioningResponseEntity })
  createDevice(
    @Body() dto: CreateDeviceDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<DeviceProvisioningResponseEntity> {
    return this.devicesService.createDevice(this.requireSchoolId(schoolId), userId, dto);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update a device' })
  @ApiResponse({ status: 200, type: DeviceEntity })
  updateDevice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeviceDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<DeviceEntity> {
    return this.devicesService.updateDevice(this.requireSchoolId(schoolId), id, dto, userId);
  }

  @Patch(':id/activate')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Activate a device' })
  @ApiResponse({ status: 200, type: DeviceEntity })
  activateDevice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<DeviceEntity> {
    return this.devicesService.activateDevice(this.requireSchoolId(schoolId), id, userId);
  }

  @Patch(':id/deactivate')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Deactivate a device' })
  @ApiResponse({ status: 200, type: DeviceEntity })
  deactivateDevice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<DeviceEntity> {
    return this.devicesService.deactivateDevice(this.requireSchoolId(schoolId), id, userId);
  }

  @Post(':id/rotate-secret')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Rotate a device secret' })
  @ApiResponse({ status: 200, type: DeviceProvisioningResponseEntity })
  rotateSecret(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<DeviceProvisioningResponseEntity> {
    return this.devicesService.rotateSecret(this.requireSchoolId(schoolId), id, userId);
  }

  @Public()
  @Post('heartbeat')
  @ApiOperation({ summary: 'Heartbeat from a device' })
  @ApiResponse({ status: 200, type: DeviceHeartbeatResponseEntity })
  heartbeat(@Body() dto: HeartbeatDeviceDto): Promise<DeviceHeartbeatResponseEntity> {
    return this.devicesService.heartbeat(dto);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
