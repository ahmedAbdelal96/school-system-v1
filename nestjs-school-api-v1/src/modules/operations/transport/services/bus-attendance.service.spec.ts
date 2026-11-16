import { BadRequestException } from '@nestjs/common';
import { BusAttendanceService } from './bus-attendance.service';

describe('BusAttendanceService edge cases', () => {
  const createService = () => {
    const prismaMock = {
      attendance: {
        findFirst: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      buses: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(async (callback: any) => callback(prismaMock)),
    };

    const loggerMock = {
      setContext: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
    };

    const validationMock = {
      validateStudentExists: jest.fn(),
      validateBusExists: jest.fn(),
    };

    const notificationsMock = {
      onStudentBoardedBus: jest.fn(),
    };

    const cacheMock = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const service = new BusAttendanceService(
      prismaMock as any,
      loggerMock as any,
      validationMock as any,
      notificationsMock as any,
      cacheMock as any,
      { lockStudentsForUpdate: jest.fn().mockResolvedValue(undefined) } as any,
    );

    return {
      service,
      prismaMock,
      validationMock,
      cacheMock,
    };
  };

  it('rejects duplicate check-in when active bus session already exists', async () => {
    const { service, prismaMock, validationMock } = createService();
    validationMock.validateStudentExists.mockResolvedValue(undefined);
    validationMock.validateBusExists.mockResolvedValue(undefined);
    prismaMock.attendance.findFirst
      .mockResolvedValueOnce({ id: 'checkin-1', sessionId: 'session-1' })
      .mockResolvedValueOnce(null);

    await expect(
      service.recordBusCheckIn('student-1', 'bus-1', 'school-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects check-out without active check-in session', async () => {
    const { service, prismaMock, validationMock } = createService();
    validationMock.validateStudentExists.mockResolvedValue(undefined);
    validationMock.validateBusExists.mockResolvedValue(undefined);
    prismaMock.attendance.findFirst.mockResolvedValue(null);

    await expect(
      service.recordBusCheckOut('student-1', 'bus-1', 'school-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not return negative pending in bus attendance stats', async () => {
    const { service, prismaMock, cacheMock } = createService();
    cacheMock.get.mockResolvedValue(null);
    prismaMock.buses.findFirst.mockResolvedValue({
      id: 'bus-1',
      busNumber: 'BUS-01',
      busRoutes: [{ _count: { studentBusRoutes: 1 } }],
    });
    prismaMock.attendance.count.mockResolvedValueOnce(3).mockResolvedValueOnce(1);

    const stats = await service.getBusAttendanceStats('bus-1', 'school-1');
    expect(stats.pending).toBe(0);
  });
});
