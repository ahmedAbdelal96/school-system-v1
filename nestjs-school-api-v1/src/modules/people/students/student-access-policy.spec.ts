import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StudentsController } from './students.controller';
import { UpdateStudentDto } from './dto/update-student.dto';

describe('student access policy contract', () => {
  it('requires a student-read permission on the roster route', () => {
    const permissions = Reflect.getMetadata(
      'auth:permissions',
      StudentsController.prototype.findAll,
    );

    expect(permissions).toContain('VIEW_STUDENTS');
  });

  it('rejects academic and tenant fields from the profile update DTO', async () => {
    const errors = await validate(
      plainToInstance(UpdateStudentDto, {
        schoolId: '00000000-0000-4000-8000-000000000001',
        userId: '00000000-0000-4000-8000-000000000002',
        gradeLevelId: '00000000-0000-4000-8000-000000000003',
        classId: '00000000-0000-4000-8000-000000000004',
        status: 'Graduated',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );

    expect(errors).not.toHaveLength(0);
  });
});
