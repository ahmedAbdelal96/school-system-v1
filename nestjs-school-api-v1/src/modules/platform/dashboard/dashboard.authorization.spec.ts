import 'reflect-metadata';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleGuard } from '../auth/guards/role.guard';
import { PermissionGuard } from '../auth/guards/permissions.guard';
import { DashboardController } from './dashboard.controller';
import { IntelligenceActionController } from './intelligence-action.controller';
import { IntelligenceOutcomeController } from './intelligence-outcome.controller';
import { LedgerController } from '../../operations/ledger/ledger.controller';
import { StudentsController } from '../../people/students/students.controller';

describe('Dashboard and student statement authorization', () => {
  const roles = new RoleGuard(new Reflector());
  const permissions = new PermissionGuard(new Reflector());
  const context = (controller: any, method: string, user: any) => ({
    getHandler: () => controller.prototype[method],
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;
  const routes: Array<[any, string]> = [
    [DashboardController, 'searchOmnibox'],
    [IntelligenceActionController, 'getActions'],
    [IntelligenceActionController, 'completeAction'],
    [IntelligenceActionController, 'assignAction'],
    [IntelligenceActionController, 'escalateAction'],
    [IntelligenceOutcomeController, 'getOutcomes'],
    [IntelligenceOutcomeController, 'getEffectivenessOverview'],
    [IntelligenceOutcomeController, 'recordOutcome'],
    [IntelligenceOutcomeController, 'getLearningDataset'],
    [LedgerController, 'getStudentStatement'],
  ];

  it.each(routes.map(([controller, method]) => [`${controller.name}.${method}`, controller, method]))('denies a teacher at %s', (_name, controller, method) => {
    expect(() => roles.canActivate(context(controller, method, { roles: ['Teacher'], permissions: [] }))).toThrow(ForbiddenException);
  });

  it('allows the school-day roles on GET /dashboard/today and denies teachers', () => {
    for (const role of ['Admin', 'Manager', 'Accountant', 'Librarian', 'Nurse', 'Counselor', 'HR', 'Receptionist']) {
      expect(roles.canActivate(context(DashboardController, 'getToday', { roles: [role], permissions: [] }))).toBe(true);
    }
    expect(() =>
      roles.canActivate(context(DashboardController, 'getToday', { roles: ['Teacher'], permissions: [] })),
    ).toThrow(ForbiddenException);
  });

  it('allows the expanded omnibox roles and still denies teachers', () => {
    for (const role of ['Admin', 'Manager', 'Accountant', 'Receptionist', 'Counselor', 'Librarian', 'Nurse']) {
      expect(roles.canActivate(context(DashboardController, 'searchOmnibox', { roles: [role], permissions: [] }))).toBe(true);
    }
  });

  it('guards student profile360/timeline-v2 like intelligence and health-profile writes by clinic roles', () => {
    for (const method of ['getStudentProfile360', 'getStudentTimelineV2']) {
      expect(roles.canActivate(context(StudentsController, method, { roles: ['Teacher'], permissions: ['VIEW_STUDENTS'] }))).toBe(true);
      expect(permissions.canActivate(context(StudentsController, method, { roles: ['Teacher'], permissions: ['VIEW_STUDENTS'] }))).toBe(true);
      expect(() =>
        roles.canActivate(context(StudentsController, method, { roles: ['Accountant'], permissions: ['VIEW_STUDENTS'] })),
      ).toThrow(ForbiddenException);
    }
    for (const role of ['Admin', 'Manager', 'Nurse']) {
      expect(roles.canActivate(context(StudentsController, 'upsertStudentHealthProfile', { roles: [role], permissions: [] }))).toBe(true);
    }
    expect(() =>
      roles.canActivate(context(StudentsController, 'upsertStudentHealthProfile', { roles: ['Teacher'], permissions: [] })),
    ).toThrow(ForbiddenException);
  });

  it('does not allow an admin with an explicit finance denial to read follow-ups', () => {
    const ctx = context(IntelligenceActionController, 'getActions', {
      roles: ['Admin'], permissions: ['VIEW_STUDENTS', 'complaints:view'], permissionsAreExplicit: true,
    });
    expect(roles.canActivate(ctx)).toBe(true);
    expect(() => permissions.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('permits the authorized admin to read follow-ups', () => {
    const ctx = context(IntelligenceActionController, 'getActions', {
      roles: ['Admin'], permissions: ['VIEW_STUDENTS', 'complaints:view', 'finance:reports:read'],
    });
    expect(roles.canActivate(ctx)).toBe(true);
    expect(permissions.canActivate(ctx)).toBe(true);
  });
});
