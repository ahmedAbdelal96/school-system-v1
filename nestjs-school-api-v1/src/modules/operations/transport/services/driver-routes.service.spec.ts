import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DriverRoutesService } from './driver-routes.service';

describe('DriverRoutesService', () => {
  it('scopes the route and roster to the driver and school and returns student codes', async () => {
    const prisma: any = { busRoutes: { findFirst: jest.fn().mockResolvedValue({ id: 'route-1', name: 'Route', buses: { busNumber: '1' } }) }, studentBusRoutes: { findMany: jest.fn().mockResolvedValue([{ id: 'assignment', students: { studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } } }]) } };
    const service = new DriverRoutesService(prisma);
    const result = await service.roster('school-1', 'driver-1', 'route-1');
    expect(prisma.busRoutes.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1', buses: expect.objectContaining({ schoolId: 'school-1', busDriverId: 'driver-1' }) }) }));
    expect(prisma.studentBusRoutes.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1', students: expect.objectContaining({ schoolId: 'school-1' }) }) }));
    expect(result.students[0]).toEqual(expect.objectContaining({ studentCode: 'ST-000001', fullName: 'Student', nameAr: 'الطالب' }));
  });

  it('does not expose another driver route or query its students', async () => {
    const prisma: any = { busRoutes: { findFirst: jest.fn().mockResolvedValue(null) }, studentBusRoutes: { findMany: jest.fn() } };
    const service = new DriverRoutesService(prisma);
    await expect(service.roster('school-1', 'driver-1', 'other-route')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.studentBusRoutes.findMany).not.toHaveBeenCalled();
    await expect(service.roster('', 'driver-1', 'route')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
