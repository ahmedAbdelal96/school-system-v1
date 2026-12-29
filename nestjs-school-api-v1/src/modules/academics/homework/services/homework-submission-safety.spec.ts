import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HomeworkSubmissionService } from './homework-submission.service';

describe('homework submission safety', () => {
  const prisma = { $transaction: jest.fn(), uploads: { findFirst: jest.fn() } };
  const logger = { setContext: jest.fn(), log: jest.fn() };
  const repository = { create: jest.fn() };
  const validation = { validateStudent: jest.fn(), validateStudentCanSubmit: jest.fn() };
  const service = new HomeworkSubmissionService(prisma as never, logger as never, repository as never, validation as never);
  beforeEach(() => jest.clearAllMocks());
  it('rejects an empty answer before writing', async () => {
    await expect(service.submit('homework', { submittedText: '  ' }, 'user', 'school')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rejects an answer file not owned by this student for this homework', async () => {
    validation.validateStudent.mockResolvedValue({ id: 'student', schoolId: 'school' });
    validation.validateStudentCanSubmit.mockResolvedValue({ isLate: false });
    prisma.uploads.findFirst.mockResolvedValue(null);
    await expect(service.submit('homework', { submissionUploadId: 'file' }, 'user', 'school')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.uploads.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'file', uploadedBy: 'user', schoolId: 'school', relatedEntityId: 'homework' }) }));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns conflict for a concurrent duplicate submission', async () => {
    validation.validateStudent.mockResolvedValue({ id: 'student', schoolId: 'school' });
    validation.validateStudentCanSubmit.mockResolvedValue({ isLate: false });
    prisma.$transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' }));
    await expect(service.submit('homework', { submittedText: 'answer' }, 'user', 'school')).rejects.toBeInstanceOf(ConflictException);
  });
});
