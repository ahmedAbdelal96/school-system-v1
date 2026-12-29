import { ServiceUnavailableException } from '@nestjs/common';
import { TripService } from './trip.service';

describe('TripService unavailable operations', () => {
  it('does not report success for trips, actions, or offline synchronization', async () => {
    const service = new TripService({} as any);
    await expect(service.getActiveTrips('school')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.getTripById('trip', 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.startTrip('route', 'bus', 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.endTrip('trip', 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.logAction('trip', {}, 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.syncLogs([], 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
