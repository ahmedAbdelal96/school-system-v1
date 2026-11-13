import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesController } from './activities.controller';
import { TenantAuthorizationService } from '../../../common/tenant/tenant-authorization.service';
import {
  ActivityService,
  ActivityQueryService,
  ActivityEnrollmentService,
  ActivityStatisticsService,
} from './services';

describe('ActivitiesController', () => {
  let controller: ActivitiesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ActivitiesController],
      providers: [
        { provide: TenantAuthorizationService, useValue: {} },
        { provide: ActivityService, useValue: {} },
        { provide: ActivityQueryService, useValue: {} },
        { provide: ActivityEnrollmentService, useValue: {} },
        { provide: ActivityStatisticsService, useValue: {} },
      ],
    }).compile();

    controller = module.get<ActivitiesController>(ActivitiesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
