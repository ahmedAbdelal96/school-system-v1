import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { EmailDomainPolicy, RoleType, UserStatus } from '@prisma/client';

/**
 * ============================================================================
 * USER VALIDATION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Business Rules & Validation Logic ONLY
 *
 * **Purpose**:
 * - Validate existence of related entities (User, Role, School)
 * - Enforce business rules (unique email, status transitions)
 * - Centralize validation logic for reuse
 *
 * **Design Pattern**: Validation Service Pattern
 * - Throws exceptions on validation failure
 * - Returns validated entity on success
 * - No database mutations (read-only)
 *
 * ============================================================================
 */

@Injectable()
export class UserValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(UserValidationService.name);
  }

  // =========================================================================
  // EXISTENCE VALIDATION
  // =========================================================================

  /**
   * Validate user exists and return it
   */
  async validateExists(id: string, includeDeleted = false) {
    this.logger.debug(`Validating user exists: ${id}`);

    const where: any = { id };
    if (!includeDeleted) {
      where.isDeleted = false;
    }

    const user = await this.prisma.users.findFirst({
      where,
      include: {
        roles: { select: { id: true, name: true } },
        schools: { select: { id: true, name: true } },
      },
    });

    if (!user) {
      this.logger.error(`User not found: ${id}`);
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  /**
   * Validate role exists
   */
  async validateRoleExists(roleId: string) {
    this.logger.debug(`Validating role exists: ${roleId}`);

    const role = await this.prisma.roles.findUnique({
      where: { id: roleId },
      select: { id: true, name: true },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID ${roleId} not found`);
    }

    return role;
  }

  /**
   * Validate school exists
   */
  async validateSchoolExists(schoolId: string) {
    this.logger.debug(`Validating school exists: ${schoolId}`);

    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, name: true },
    });

    if (!school) {
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }

    return school;
  }

  /**
   * Validate permission exists
   */
  async validatePermissionExists(permissionId: string) {
    const permission = await this.prisma.permissions.findUnique({
      where: { id: permissionId },
      select: { id: true, name: true },
    });

    if (!permission) {
      throw new NotFoundException(`Permission with ID ${permissionId} not found`);
    }

    return permission;
  }

  /**
   * Validate multiple permissions exist
   */
  async validatePermissionsExist(permissionIds: string[]): Promise<void> {
    const permissions = await this.prisma.permissions.findMany({
      where: { id: { in: permissionIds } },
      select: { id: true },
    });

    const foundIds = permissions.map((p) => p.id);
    const missingIds = permissionIds.filter((id) => !foundIds.includes(id));

    if (missingIds.length > 0) {
      throw new NotFoundException(
        `The following permission IDs were not found: ${missingIds.join(', ')}`,
      );
    }
  }

  // =========================================================================
  // UNIQUENESS VALIDATION
  // =========================================================================

  private normalizeDomain(domain: string): string {
    return domain.trim().toLowerCase().replace(/^@+/, '');
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private extractDomain(email: string): string | null {
    const atIndex = email.lastIndexOf('@');
    if (atIndex <= 0 || atIndex === email.length - 1) {
      return null;
    }
    return this.normalizeDomain(email.slice(atIndex + 1));
  }

  private async getSchoolEmailPolicy(schoolId: string): Promise<{
    policy: EmailDomainPolicy;
    enforceForSchoolUsers: boolean;
    activeDomains: string[];
    primaryDomain?: string;
  }> {
    const [settings, domains] = await Promise.all([
      this.prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: {
          emailDomainPolicy: true,
          enforceForSchoolUsers: true,
        },
      }),
      this.prisma.schoolEmailDomains.findMany({
        where: { schoolId, isActive: true },
        orderBy: [{ isPrimary: 'desc' }, { domain: 'asc' }],
        select: { domain: true, isPrimary: true },
      }),
    ]);

    const normalizedDomains = domains.map((item) => this.normalizeDomain(item.domain));
    const primaryDomain =
      domains.find((item) => item.isPrimary)?.domain ?? domains[0]?.domain ?? undefined;

    return {
      policy: settings?.emailDomainPolicy ?? EmailDomainPolicy.STRICT_ALLOWED,
      enforceForSchoolUsers: settings?.enforceForSchoolUsers ?? true,
      activeDomains: normalizedDomains,
      primaryDomain: primaryDomain ? this.normalizeDomain(primaryDomain) : undefined,
    };
  }

  async validateEmailBySchoolPolicy(
    emailInput: string,
    schoolId: string,
    _role?: RoleType | string | null,
  ): Promise<string> {
    const normalizedInput = this.normalizeEmail(emailInput);
    const policyContext = await this.getSchoolEmailPolicy(schoolId);

    if (!policyContext.enforceForSchoolUsers || policyContext.policy === EmailDomainPolicy.OFF) {
      return normalizedInput;
    }

    if (policyContext.activeDomains.length === 0) {
      throw new BadRequestException(
        'No active school email domains are configured for this school.',
      );
    }

    let effectiveEmail = normalizedInput;

    if (
      policyContext.policy === EmailDomainPolicy.AUTO_APPEND_PRIMARY &&
      !effectiveEmail.includes('@')
    ) {
      if (!policyContext.primaryDomain) {
        throw new BadRequestException(
          'No primary school email domain configured for AUTO_APPEND_PRIMARY policy.',
        );
      }
      effectiveEmail = `${effectiveEmail}@${policyContext.primaryDomain}`;
    }

    const emailDomain = this.extractDomain(effectiveEmail);
    if (!emailDomain) {
      throw new BadRequestException('Email must be a valid address.');
    }

    if (
      policyContext.policy === EmailDomainPolicy.STRICT_ALLOWED ||
      policyContext.policy === EmailDomainPolicy.AUTO_APPEND_PRIMARY
    ) {
      if (!policyContext.activeDomains.includes(emailDomain)) {
        throw new BadRequestException(
          `Email domain "${emailDomain}" is not allowed for this school.`,
        );
      }
    }

    return effectiveEmail;
  }

  /**
   * Validate email is unique
   */
  async validateEmailUnique(email: string, excludeUserId?: string): Promise<void> {
    this.logger.debug(`Validating email unique: ${email}`);

    const existingUser = await this.prisma.users.findFirst({
      where: {
        email,
        isDeleted: false,
        ...(excludeUserId && { id: { not: excludeUserId } }),
      },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(`Email ${email} is already registered`);
    }
  }

  /**
   * Validate phone is unique (if provided)
   */
  async validatePhoneUnique(phone: string, excludeUserId?: string): Promise<void> {
    if (!phone) return;

    this.logger.debug(`Validating phone unique: ${phone}`);

    const existingUser = await this.prisma.users.findFirst({
      where: {
        phone,
        isDeleted: false,
        ...(excludeUserId && { id: { not: excludeUserId } }),
      },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(`Phone number ${phone} is already registered`);
    }
  }

  // =========================================================================
  // STATUS VALIDATION
  // =========================================================================

  /**
   * Valid status transitions
   */
  private readonly VALID_STATUS_TRANSITIONS: Record<UserStatus, UserStatus[]> = {
    [UserStatus.Active]: [UserStatus.Inactive, UserStatus.Suspended, UserStatus.Locked],
    [UserStatus.Inactive]: [UserStatus.Active],
    [UserStatus.Suspended]: [UserStatus.Active, UserStatus.Inactive],
    [UserStatus.Pending]: [UserStatus.Active, UserStatus.Inactive],
    [UserStatus.Locked]: [UserStatus.Active, UserStatus.Inactive],
    [UserStatus.Deleted]: [], // Cannot transition from Deleted
  };

  /**
   * Validate status transition
   */
  validateStatusTransition(currentStatus: UserStatus, newStatus: UserStatus): void {
    if (currentStatus === newStatus) return;

    const allowedTransitions = this.VALID_STATUS_TRANSITIONS[currentStatus];

    if (!allowedTransitions?.includes(newStatus)) {
      throw new BadRequestException(
        `Cannot change user status from "${currentStatus}" to "${newStatus}". ` +
          `Allowed transitions: ${allowedTransitions?.join(', ') || 'None'}`,
      );
    }
  }

  // =========================================================================
  // DELETE/RESTORE VALIDATION
  // =========================================================================

  /**
   * Validate user can be deleted
   */
  async validateCanDelete(userId: string): Promise<void> {
    const user = await this.validateExists(userId);

    // Check if user has active sessions or is a superadmin
    if (user.roles?.name === 'Superadmin') {
      // Count other superadmins
      const superadminCount = await this.prisma.users.count({
        where: {
          roles: { name: 'Superadmin' },
          isDeleted: false,
          id: { not: userId },
        },
      });

      if (superadminCount === 0) {
        throw new BadRequestException(
          'Cannot delete the last Superadmin. Assign another Superadmin first.',
        );
      }
    }
  }

  /**
   * Validate user can be restored
   */
  async validateCanRestore(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      include: { roles: { select: { name: true } } },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    if (!user.isDeleted) {
      throw new BadRequestException(`User with ID ${userId} is not deleted`);
    }

    // Check if email is now taken by another user
    if (user.email) {
      const emailTaken = await this.prisma.users.findFirst({
        where: {
          email: user.email,
          isDeleted: false,
          id: { not: userId },
        },
      });

      if (emailTaken) {
        throw new ConflictException(
          `Cannot restore user. Email ${user.email} is now used by another account.`,
        );
      }
    }

    return user;
  }

  // =========================================================================
  // BULK VALIDATION
  // =========================================================================

  /**
   * Validate multiple users exist
   */
  async validateMultipleExist(ids: string[]): Promise<string[]> {
    const users = await this.prisma.users.findMany({
      where: {
        id: { in: ids },
        isDeleted: false,
      },
      select: { id: true },
    });

    const foundIds = users.map((u) => u.id);
    const missingIds = ids.filter((id) => !foundIds.includes(id));

    if (missingIds.length > 0) {
      throw new NotFoundException(
        `The following user IDs were not found: ${missingIds.join(', ')}`,
      );
    }

    return foundIds;
  }

  // =========================================================================
  // COMBINED VALIDATION (For Create/Update)
  // =========================================================================

  /**
   * Validate all requirements for creating a user
   */
  async validateCreate(data: {
    email: string;
    phone?: string;
    roleId?: string;
    schoolId?: string;
  }): Promise<{ normalizedEmail: string }> {
    this.logger.debug('Validating user creation');

    let normalizedEmail = this.normalizeEmail(data.email);

    // Validate school exists first (if provided)
    if (data.schoolId) {
      await this.validateSchoolExists(data.schoolId);
      if (!normalizedEmail) {
        throw new BadRequestException('Email is required for school-scoped users.');
      }
      normalizedEmail = await this.validateEmailBySchoolPolicy(normalizedEmail, data.schoolId);
    }

    // Validate email is unique
    await this.validateEmailUnique(normalizedEmail);

    // Validate phone is unique (if provided)
    if (data.phone) {
      await this.validatePhoneUnique(data.phone);
    }

    // Validate role exists (if provided)
    if (data.roleId) {
      await this.validateRoleExists(data.roleId);
    }

    this.logger.debug('User creation validation passed');
    return { normalizedEmail };
  }

  /**
   * Validate all requirements for updating a user
   */
  async validateUpdate(
    userId: string,
    data: {
      email?: string;
      phone?: string;
      roleId?: string;
      schoolId?: string;
      status?: UserStatus;
    },
  ): Promise<{ user: any; normalizedEmail?: string }> {
    this.logger.debug(`Validating user update: ${userId}`);

    const user = await this.validateExists(userId);
    const effectiveSchoolId = data.schoolId ?? user.schoolId ?? undefined;
    const emailCandidate =
      data.email !== undefined
        ? this.normalizeEmail(data.email)
        : this.normalizeEmail(user.email || '');

    let normalizedEmail: string | undefined = data.email;

    if (effectiveSchoolId) {
      if (!emailCandidate) {
        throw new BadRequestException('Email is required for school-scoped users.');
      }

      const validatedEmail = await this.validateEmailBySchoolPolicy(
        emailCandidate,
        effectiveSchoolId,
        user.roles?.name,
      );

      if (data.email !== undefined) {
        normalizedEmail = validatedEmail;
      }
    }

    // Validate email is unique (if changing)
    if (data.email !== undefined && normalizedEmail && normalizedEmail !== user.email) {
      await this.validateEmailUnique(normalizedEmail, userId);
    }

    // Validate phone is unique (if changing)
    if (data.phone && data.phone !== user.phone) {
      await this.validatePhoneUnique(data.phone, userId);
    }

    // Validate role exists (if changing)
    if (data.roleId && data.roleId !== user.roleId) {
      await this.validateRoleExists(data.roleId);
    }

    // Validate school exists (if changing)
    if (data.schoolId && data.schoolId !== user.schoolId) {
      await this.validateSchoolExists(data.schoolId);
    }

    // Validate status transition (if changing)
    if (data.status && user.status && data.status !== user.status) {
      this.validateStatusTransition(user.status, data.status);
    }

    this.logger.debug('User update validation passed');
    return { user, normalizedEmail };
  }

  // =========================================================================
  // PASSWORD VALIDATION
  // =========================================================================

  /**
   * Validate password requirements
   */
  validatePasswordStrength(password: string): void {
    if (password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters long');
    }

    // Check for at least one uppercase, one lowercase, one number
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);

    if (!hasUppercase || !hasLowercase || !hasNumber) {
      throw new BadRequestException(
        'Password must contain at least one uppercase letter, one lowercase letter, and one number',
      );
    }
  }
}
