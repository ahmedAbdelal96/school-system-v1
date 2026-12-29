import { ServiceUnavailableException } from '@nestjs/common';
import { MedicalRecordsController } from './medical-records.controller';

describe('Medical emergency routes', () => {
  it('fails closed instead of claiming that emergency information or an alert exists', async () => {
    const controller = new MedicalRecordsController({} as any);
    await expect(controller.getStudentEmergencyInfo('student', 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(controller.createEmergencyAlert({}, 'school')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
