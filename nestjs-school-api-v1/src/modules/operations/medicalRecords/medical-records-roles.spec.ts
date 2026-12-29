import { MedicalRecordsController } from './medical-records.controller';

describe('medical records role boundary', () => {
  it.each(['createMedicalRecord', 'findMedicalRecords', 'findMedicalRecordById', 'updateMedicalRecord', 'deleteMedicalRecord', 'getStudentMedicalRecords', 'getStudentMedicalSummary', 'getMedicalStats'])('restricts %s to medical and school administration roles', (method) => {
    const roles = Reflect.getMetadata('auth:roles', MedicalRecordsController.prototype[method]);
    expect(roles).toContain('Nurse');
    expect(roles).toContain('Admin');
    expect(roles).not.toContain('Teacher');
    expect(Reflect.getMetadata('auth:schoolScoped', MedicalRecordsController.prototype[method])).toBe(true);
  });
});
