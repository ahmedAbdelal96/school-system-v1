import { EmailDomainPolicy, PrismaClient } from '@prisma/client';

type Violation = {
  userId: string;
  role: string;
  email: string | null;
  reason: string;
};

const prisma = new PrismaClient();

function normalizeDomain(value: string): string {
  return value.trim().toLowerCase().replace(/^@+/, '');
}

function extractDomain(email: string): string | null {
  const atIndex = email.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === email.length - 1) return null;
  return normalizeDomain(email.slice(atIndex + 1));
}

async function main() {
  const schools = await prisma.schools.findMany({
    where: { isDeleted: false },
    select: { id: true, name: true, nameAr: true },
    orderBy: { name: 'asc' },
  });

  if (schools.length === 0) {
    console.log('No schools found.');
    return;
  }

  const report: Array<{
    schoolId: string;
    schoolName: string;
    policy: EmailDomainPolicy;
    enforceForSchoolUsers: boolean;
    allowedDomains: string[];
    primaryDomain: string | null;
    violations: Violation[];
  }> = [];

  for (const school of schools) {
    const [settings, domains, users] = await Promise.all([
      prisma.schoolSettings.findUnique({
        where: { schoolId: school.id },
        select: { emailDomainPolicy: true, enforceForSchoolUsers: true },
      }),
      prisma.schoolEmailDomains.findMany({
        where: { schoolId: school.id, isActive: true },
        select: { domain: true, isPrimary: true },
        orderBy: [{ isPrimary: 'desc' }, { domain: 'asc' }],
      }),
      prisma.users.findMany({
        where: { schoolId: school.id, isDeleted: false },
        select: {
          id: true,
          email: true,
          roles: { select: { name: true } },
        },
      }),
    ]);

    const policy = settings?.emailDomainPolicy ?? EmailDomainPolicy.STRICT_ALLOWED;
    const enforceForSchoolUsers = settings?.enforceForSchoolUsers ?? true;
    const allowedDomains = domains.map((item) => normalizeDomain(item.domain));
    const primaryDomain =
      domains.find((item) => item.isPrimary)?.domain?.toLowerCase() ?? domains[0]?.domain?.toLowerCase() ?? null;

    const violations: Violation[] = [];

    for (const user of users) {
      const role = user.roles?.name ?? 'Unknown';
      const normalizedEmail = user.email?.trim().toLowerCase() ?? null;

      if (!normalizedEmail) {
        violations.push({
          userId: user.id,
          role,
          email: user.email,
          reason: 'Missing email for school-scoped user',
        });
        continue;
      }

      if (!enforceForSchoolUsers || policy === EmailDomainPolicy.OFF) {
        continue;
      }

      const domain = extractDomain(normalizedEmail);
      if (!domain) {
        violations.push({
          userId: user.id,
          role,
          email: user.email,
          reason: 'Invalid email format',
        });
        continue;
      }

      if (allowedDomains.length === 0) {
        violations.push({
          userId: user.id,
          role,
          email: user.email,
          reason: 'No active allowed domains configured',
        });
        continue;
      }

      if (!allowedDomains.includes(domain)) {
        violations.push({
          userId: user.id,
          role,
          email: user.email,
          reason: `Domain "${domain}" is not in allowed domains`,
        });
      }
    }

    report.push({
      schoolId: school.id,
      schoolName: school.nameAr || school.name,
      policy,
      enforceForSchoolUsers,
      allowedDomains,
      primaryDomain,
      violations,
    });
  }

  const totalViolations = report.reduce((sum, row) => sum + row.violations.length, 0);

  console.log('=== School Email Domain Policy Audit ===');
  console.log(`Schools scanned: ${report.length}`);
  console.log(`Total violations: ${totalViolations}`);

  for (const schoolReport of report) {
    console.log('\n----------------------------------------');
    console.log(`School: ${schoolReport.schoolName} (${schoolReport.schoolId})`);
    console.log(`Policy: ${schoolReport.policy}`);
    console.log(`Enforce: ${schoolReport.enforceForSchoolUsers}`);
    console.log(`Allowed domains: ${schoolReport.allowedDomains.join(', ') || '(none)'}`);
    console.log(`Primary domain: ${schoolReport.primaryDomain ?? '(none)'}`);
    console.log(`Violations: ${schoolReport.violations.length}`);

    for (const violation of schoolReport.violations) {
      console.log(
        `  - userId=${violation.userId} role=${violation.role} email=${violation.email ?? '(null)'} reason=${violation.reason}`,
      );
    }
  }

  if (totalViolations > 0) {
    process.exitCode = 2;
  }
}

main()
  .catch((error) => {
    console.error('Audit failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
