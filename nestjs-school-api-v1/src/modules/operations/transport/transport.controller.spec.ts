import { Test, TestingModule } from '@nestjs/testing';
import { TransportController } from './transport.controller';
import { TenantAuthorizationService } from '../../../common/tenant/tenant-authorization.service';
import { DriverRoutesService } from './services/driver-routes.service';
import {
  BusService,
  RouteService,
  TransportQueryService,
  BusAttendanceService,
  TripService,
} from './services';

describe('TransportController', () => {
  let controller: TransportController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportController],
      providers: [
        { provide: TenantAuthorizationService, useValue: {} },
        { provide: BusService, useValue: {} },
        { provide: RouteService, useValue: {} },
        { provide: TransportQueryService, useValue: {} },
        { provide: BusAttendanceService, useValue: {} },
        { provide: TripService, useValue: {} },
        { provide: DriverRoutesService, useValue: {} },
      ],
    }).compile();

    controller = module.get<TransportController>(TransportController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
