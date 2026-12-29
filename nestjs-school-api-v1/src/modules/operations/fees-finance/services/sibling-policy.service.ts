import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  UpdateSiblingPolicyDto,
  PreviewSiblingDiscountsDto,
  SiblingRankingBasisDto,
} from '../dto/fees-finance.dto';
import { Prisma } from '@prisma/client';
import { StudentCurrentPlacementService } from '../../../people/students/services/student-current-placement.service';

export interface SiblingDiscountTier {
  rank: number;
  discountPercent: number;
  maxDiscountAmount?: number;
}

export interface SiblingPolicyConfig {
  enabled: boolean;
  rankingBasis: SiblingRankingBasisDto;
  applicableFeeTypes: string[];
  tiers: SiblingDiscountTier[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface StudentSiblingEvaluation {
  studentId: string;
  studentCode?: string;
  studentName?: string;
  studentNameAr?: string | null;
  familyParentId?: string;
  parentName?: string;
  siblingCount: number;
  siblingRank: number;
  rankingBasis: SiblingRankingBasisDto;
  isEligible: boolean;
  feeType: string;
  grossAmount: number;
  discountPercent: number;
  discountAmount: number;
  netAmount: number;
  siblingStudentIds: string[];
  ineligibilityReason?: string;
}

export const DEFAULT_SIBLING_POLICY: SiblingPolicyConfig = {
  enabled: true,
  rankingBasis: SiblingRankingBasisDto.AGE,
  applicableFeeTypes: ['Tuition', 'TUITION', 'Academic', 'Annual'],
  tiers: [
    { rank: 1, discountPercent: 0 },
    { rank: 2, discountPercent: 10 },
    { rank: 3, discountPercent: 20 },
    { rank: 4, discountPercent: 25 },
  ],
};

@Injectable()
export class SiblingPolicyService {
  constructor(
    @Inject(PrismaService) private readonly prisma: any,
    @Inject(AppLoggerService) private readonly logger: any,
    @Inject(StudentCurrentPlacementService)
    private readonly currentPlacementService: StudentCurrentPlacementService,
  ) {
    this.logger.setContext(SiblingPolicyService.name);
  }

  /**
   * Get the sibling discount policy for a school
   */
  async getPolicy(schoolId: string): Promise<SiblingPolicyConfig> {
    const settings = await this.prisma.schoolSettings.findUnique({
      where: { schoolId },
      select: { siblingDiscountPolicy: true },
    });

    if (!settings?.siblingDiscountPolicy) {
      return DEFAULT_SIBLING_POLICY;
    }

    try {
      const parsed =
        typeof settings.siblingDiscountPolicy === 'string'
          ? JSON.parse(settings.siblingDiscountPolicy)
          : settings.siblingDiscountPolicy;

      return {
        enabled: parsed.enabled ?? DEFAULT_SIBLING_POLICY.enabled,
        rankingBasis: parsed.rankingBasis ?? DEFAULT_SIBLING_POLICY.rankingBasis,
        applicableFeeTypes: parsed.applicableFeeTypes ?? DEFAULT_SIBLING_POLICY.applicableFeeTypes,
        tiers: parsed.tiers ?? DEFAULT_SIBLING_POLICY.tiers,
        updatedAt: parsed.updatedAt,
        updatedBy: parsed.updatedBy,
      };
    } catch {
      return DEFAULT_SIBLING_POLICY;
    }
  }

  /**
   * Update the sibling discount policy for a school
   */
  async updatePolicy(
    schoolId: string,
    dto: UpdateSiblingPolicyDto,
    user: any,
  ): Promise<SiblingPolicyConfig> {
    const existing = await this.getPolicy(schoolId);
    const school = await this.prisma.schools.findUniqueOrThrow({ where: { id: schoolId }, select: { currency: true } });

    const mergedPolicy: SiblingPolicyConfig = {
      enabled: dto.enabled ?? existing.enabled,
      rankingBasis: dto.rankingBasis ?? existing.rankingBasis,
      applicableFeeTypes: dto.applicableFeeTypes ?? existing.applicableFeeTypes,
      tiers: (dto.tiers && dto.tiers.length > 0 ? dto.tiers : existing.tiers).sort(
        (a, b) => a.rank - b.rank,
      ),
      updatedAt: new Date().toISOString(),
      updatedBy: user?.id,
    };

    await this.prisma.schoolSettings.upsert({
      where: { schoolId },
      create: {
        schoolId,
        currency: school.currency,
        siblingDiscountPolicy: mergedPolicy as any,
      },
      update: {
        siblingDiscountPolicy: mergedPolicy as any,
      },
    });

    this.logger.log(`Sibling discount policy updated for school ${schoolId}`, 'updatePolicy');
    return mergedPolicy;
  }

  /**
   * Evaluate sibling discount for a single student against a fee amount and type
   */
  async evaluateStudentSiblingDiscount(params: {
    schoolId: string;
    studentId: string;
    feeType: string;
    grossAmount: number;
    academicYearId?: string;
    policy?: SiblingPolicyConfig;
    tx?: Prisma.TransactionClient;
  }): Promise<StudentSiblingEvaluation> {
    const { schoolId, studentId, feeType, grossAmount, academicYearId } = params;
    const db = params.tx || this.prisma;
    const policy = params.policy || (await this.getPolicy(schoolId));

    const defaultResult: StudentSiblingEvaluation = {
      studentId,
      siblingCount: 1,
      siblingRank: 1,
      rankingBasis: policy.rankingBasis,
      isEligible: false,
      feeType,
      grossAmount,
      discountPercent: 0,
      discountAmount: 0,
      netAmount: grossAmount,
      siblingStudentIds: [studentId],
    };

    if (!policy.enabled) {
      return {
        ...defaultResult,
        ineligibilityReason: 'Sibling policy is disabled',
      };
    }

    // Check fee type eligibility
    const isFeeTypeApplicable = policy.applicableFeeTypes.some(
      (type) => type.toLowerCase() === (feeType || '').toLowerCase(),
    );

    if (!isFeeTypeApplicable) {
      return {
        ...defaultResult,
        ineligibilityReason: `Fee type '${feeType}' is not eligible for sibling discount`,
      };
    }

    // Find parent links for this student
    const parentLinks = await db.parentStudents.findMany({
      where: { studentId, schoolId },
      select: { parentId: true, isPrimary: true },
      orderBy: { isPrimary: 'desc' },
    });

    if (!parentLinks.length) {
      return {
        ...defaultResult,
        ineligibilityReason: 'No parent/guardian linked to student',
      };
    }

    const primaryParentId = parentLinks[0].parentId;
    if (!primaryParentId) {
      return {
        ...defaultResult,
        ineligibilityReason: 'Primary parent has no valid user ID',
      };
    }

    // Find all active siblings belonging to this primary parent in the same school
    const siblingLinks = await db.parentStudents.findMany({
      where: {
        parentId: primaryParentId,
        schoolId,
        students: {
          isDeleted: false,
          status: 'Active',
          ...(academicYearId
            ? {
                studentAcademicYears: {
                  some: {
                    schoolId,
                    academicYearId,
                    status: { in: ['Active', 'Inactive', 'Suspended'] },
                  },
                },
              }
            : {}),
        },
      },
      include: {
        students: {
          select: {
            id: true,
            birthDate: true,
            createdAt: true,
            admissionNumber: true,
            users: {
              select: { fullName: true, nameAr: true },
            },
          },
        },
        users: {
          select: { fullName: true, nameAr: true },
        },
      },
    });

    const activeSiblings = siblingLinks
      .map((link: any) => link.students)
      .filter((s: any): s is NonNullable<typeof s> => Boolean(s && s.id));

    if (activeSiblings.length <= 1) {
      return {
        ...defaultResult,
        familyParentId: primaryParentId,
        parentName: siblingLinks[0]?.users?.fullName,
        ineligibilityReason: 'Only 1 active child found for this family',
      };
    }

    // Sort siblings based on policy ranking basis
    if (policy.rankingBasis === SiblingRankingBasisDto.AGE) {
      // By Age: Oldest child first (Earliest birthDate)
      activeSiblings.sort((a: any, b: any) => {
        if (a.birthDate && b.birthDate) {
          return new Date(a.birthDate).getTime() - new Date(b.birthDate).getTime();
        }
        if (a.birthDate && !b.birthDate) return -1;
        if (!a.birthDate && b.birthDate) return 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
    } else {
      // By Admission Date: First enrolled child first
      activeSiblings.sort((a: any, b: any) => {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
    }

    const studentIndex = activeSiblings.findIndex((s: any) => s.id === studentId);
    const siblingRank = studentIndex >= 0 ? studentIndex + 1 : 1;
    const siblingStudentIds = activeSiblings.map((s: any) => s.id);

    // Find discount tier matching this rank (or highest available tier for rank >= max)
    const exactTier = policy.tiers.find((t) => t.rank === siblingRank);
    const fallbackTier = policy.tiers
      .slice()
      .sort((a, b) => b.rank - a.rank)
      .find((t) => siblingRank >= t.rank);

    const activeTier = exactTier || fallbackTier;
    const discountPercent = activeTier ? activeTier.discountPercent : 0;

    let discountAmount = Number(((grossAmount * discountPercent) / 100).toFixed(2));
    if (activeTier?.maxDiscountAmount && discountAmount > activeTier.maxDiscountAmount) {
      discountAmount = activeTier.maxDiscountAmount;
    }

    const netAmount = Number(Math.max(0, grossAmount - discountAmount).toFixed(2));
    const isEligible = discountAmount > 0;

    return {
      studentId,
      studentName: siblingLinks.find((l: any) => l.students?.id === studentId)?.students?.users
        ?.fullName,
      familyParentId: primaryParentId,
      parentName: siblingLinks[0]?.users?.fullName,
      siblingCount: activeSiblings.length,
      siblingRank,
      rankingBasis: policy.rankingBasis,
      isEligible,
      feeType,
      grossAmount,
      discountPercent,
      discountAmount,
      netAmount,
      siblingStudentIds,
    };
  }

  /**
   * Dry-run simulation across a cohort of students or class
   */
  async previewSiblingDiscounts(
    schoolId: string,
    dto: PreviewSiblingDiscountsDto,
    structure?: any,
  ): Promise<{
    policy: SiblingPolicyConfig;
    totalStudents: number;
    eligibleFamiliesCount: number;
    totalGrossAmount: number;
    totalDiscountAmount: number;
    totalNetAmount: number;
    students: StudentSiblingEvaluation[];
    families: Array<{
      parentId: string;
      parentName?: string;
      childrenCount: number;
      totalGross: number;
      totalDiscount: number;
      totalNet: number;
      students: StudentSiblingEvaluation[];
    }>;
  }> {
    const policy = await this.getPolicy(schoolId);

    if (!structure) {
      throw new BadRequestException('A valid active fee structure is required for sibling preview');
    }
    const academicYearId = dto.academicYearId || structure.academicYearId;
    if (!academicYearId) {
      throw new BadRequestException('Sibling preview requires an academic year fee structure');
    }
    const feeType = structure.feeType;
    const grossAmount = Number(structure.amount);
    const effectiveClassId =
      dto.classId || (structure.scope === 'Class' ? structure.classId : undefined);
    const effectiveGradeLevelId =
      dto.gradeLevelId ||
      (structure.scope === 'Grade' || structure.scope === 'Class'
        ? structure.gradeLevelId
        : undefined);
    if (dto.classId && structure.scope === 'Class' && dto.classId !== structure.classId) {
      throw new BadRequestException('Selected class does not match the fee structure scope');
    }
    if (dto.gradeLevelId && structure.gradeLevelId && dto.gradeLevelId !== structure.gradeLevelId) {
      throw new BadRequestException('Selected grade does not match the fee structure scope');
    }

    // Query matching students
    const students = await this.prisma.students.findMany({
      where: {
        ...StudentCurrentPlacementService.billingEligibleStudentWhere(schoolId, dto.studentIds),
      },
      select: {
        id: true,
        studentCode: true,
        users: { select: { fullName: true, nameAr: true } },
      },
    });
    if (dto.studentIds?.length && new Set(dto.studentIds).size !== dto.studentIds.length) {
      throw new BadRequestException('studentIds must not contain duplicates');
    }

    const placements = await this.currentPlacementService.getForStudentsInAcademicYear(
      students.map((student) => student.id),
      schoolId,
      academicYearId,
    );
    const scopedStudents = students.filter((student) => {
      const placement = placements.get(student.id);
      if (!placement) return false;
      if (effectiveClassId && placement.classId !== effectiveClassId) return false;
      if (effectiveGradeLevelId && placement.gradeLevelId !== effectiveGradeLevelId) return false;
      return true;
    });
    if (dto.studentIds?.length && scopedStudents.length !== new Set(dto.studentIds).size) {
      throw new BadRequestException(
        'One or more selected students have no active enrollment in the selected academic year or scope',
      );
    }

    const evaluations: StudentSiblingEvaluation[] = [];

    for (const student of scopedStudents) {
      const evaluation = await this.evaluateStudentSiblingDiscount({
        schoolId,
        studentId: student.id,
        feeType,
        grossAmount,
        academicYearId,
        policy,
      });
      evaluation.studentName = student.users?.fullName || evaluation.studentName;
      evaluation.studentNameAr = student.users?.nameAr || null;
      evaluation.studentCode = student.studentCode;
      evaluations.push(evaluation);
    }

    // Group by family parent ID
    const familyMap = new Map<
      string,
      {
        parentId: string;
        parentName?: string;
        childrenCount: number;
        totalGross: number;
        totalDiscount: number;
        totalNet: number;
        students: StudentSiblingEvaluation[];
      }
    >();

    evaluations.forEach((evalItem) => {
      const parentId = evalItem.familyParentId || 'unlinked';
      if (!familyMap.has(parentId)) {
        familyMap.set(parentId, {
          parentId,
          parentName: evalItem.parentName || 'Single / Unlinked Parent',
          childrenCount: 0,
          totalGross: 0,
          totalDiscount: 0,
          totalNet: 0,
          students: [],
        });
      }

      const family = familyMap.get(parentId)!;
      family.childrenCount += 1;
      family.totalGross = Number((family.totalGross + evalItem.grossAmount).toFixed(2));
      family.totalDiscount = Number((family.totalDiscount + evalItem.discountAmount).toFixed(2));
      family.totalNet = Number((family.totalNet + evalItem.netAmount).toFixed(2));
      family.students.push(evalItem);
    });

    const families = Array.from(familyMap.values());
    const eligibleFamiliesCount = families.filter((f) => f.childrenCount > 1).length;
    const totalGrossAmount = evaluations.reduce((sum, e) => sum + e.grossAmount, 0);
    const totalDiscountAmount = evaluations.reduce((sum, e) => sum + e.discountAmount, 0);
    const totalNetAmount = evaluations.reduce((sum, e) => sum + e.netAmount, 0);

    return {
      policy,
      totalStudents: evaluations.length,
      eligibleFamiliesCount,
      totalGrossAmount: Number(totalGrossAmount.toFixed(2)),
      totalDiscountAmount: Number(totalDiscountAmount.toFixed(2)),
      totalNetAmount: Number(totalNetAmount.toFixed(2)),
      students: evaluations,
      families,
    };
  }
}
