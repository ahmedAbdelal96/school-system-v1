import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { GradingScalesRepository } from '../repositories/grading-scales.repository';
import { CreateGradeItemDto } from '../dto';

/**
 * ============================================================================
 * GRADING SCALES VALIDATION SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Business rule validation ONLY
 *
 * **Purpose**:
 * - Centralize all validation logic
 * - Provide clear, specific error messages
 * - Separate validation from business operations
 *
 * **Validation Rules**:
 * 1. School must exist before creating scale
 * 2. Scale must exist for operations
 * 3. Score ranges must not overlap
 * 4. minScore must be less than maxScore
 * 5. Scale cannot be deleted if in use by grades
 * 6. Grade item must belong to the specified scale
 *
 * ============================================================================
 */

@Injectable()
export class GradingScalesValidationService {
  constructor(
    private readonly repository: GradingScalesRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(GradingScalesValidationService.name);
  }

  // =========================================================================
  // EXISTENCE VALIDATIONS
  // =========================================================================

  /**
   * Validate that school exists
   * @throws NotFoundException if school not found
   */
  async validateSchoolExists(schoolId: string): Promise<void> {
    const exists = await this.repository.schoolExists(schoolId);
    if (!exists) {
      throw new NotFoundException(`School with ID ${schoolId} not found`);
    }
  }

  /**
   * Validate that grading scale exists
   * @throws NotFoundException if scale not found
   */
  async validateScaleExists(id: string): Promise<void> {
    const exists = await this.repository.exists(id);
    if (!exists) {
      throw new NotFoundException(`Grading scale with ID ${id} not found`);
    }
  }

  /**
   * Validate that grade item exists and belongs to specified scale
   * @throws NotFoundException if grade item not found
   */
  async validateGradeItemExists(scaleId: string, gradeId: string): Promise<void> {
    const gradeItem = await this.repository.findGradeItemByScaleAndId(scaleId, gradeId);
    if (!gradeItem) {
      throw new NotFoundException(`Grade item with ID ${gradeId} not found in scale ${scaleId}`);
    }
  }

  // =========================================================================
  // BUSINESS RULE VALIDATIONS
  // =========================================================================

  /**
   * Validate that scale can be deleted (not in use)
   * @throws ConflictException if scale is being used by grades
   */
  async validateCanDelete(id: string): Promise<void> {
    const { inUse, gradesCount } = await this.repository.isScaleInUse(id);
    if (inUse) {
      throw new ConflictException(
        `Cannot delete grading scale as it is being used by ${gradesCount} grade(s)`,
      );
    }
  }

  /**
   * Validate score ranges don't overlap
   * @throws BadRequestException if ranges overlap or are invalid
   */
  validateScoreRanges(grades: CreateGradeItemDto[]): void {
    if (!grades || grades.length === 0) {
      return;
    }

    // Sort grades by minScore for easier validation
    const sortedGrades = [...grades].sort((a, b) => a.minScore - b.minScore);

    for (let i = 0; i < sortedGrades.length; i++) {
      const current = sortedGrades[i];

      // Validate that minScore is less than maxScore
      if (current.minScore >= current.maxScore) {
        throw new BadRequestException(
          `Grade "${current.grade}": minScore (${current.minScore}) must be less than maxScore (${current.maxScore})`,
        );
      }

      // Check for overlaps with next grade
      if (i < sortedGrades.length - 1) {
        const next = sortedGrades[i + 1];

        // Check if ranges overlap
        if (current.maxScore >= next.minScore) {
          throw new BadRequestException(
            `Score ranges overlap: Grade "${current.grade}" (${current.minScore}-${current.maxScore}) overlaps with "${next.grade}" (${next.minScore}-${next.maxScore})`,
          );
        }
      }
    }
  }

  /**
   * Validate score ranges including existing grades in scale
   * Used when adding/updating a single grade item
   */
  async validateScoreRangesWithExisting(
    scaleId: string,
    newGrade: CreateGradeItemDto,
    excludeGradeId?: string,
  ): Promise<void> {
    const existingItems = await this.repository.findGradeItemsByScale(scaleId);

    // Convert existing items to DTO format and exclude the grade being updated
    const allGrades = existingItems
      .filter((g) => g.id !== excludeGradeId)
      .map(
        (g) =>
          ({
            grade: g.grade || '',
            gradeLabel: g.gradeLabel || '',
            minScore: parseFloat(g.minScore?.toString() || '0'),
            maxScore: parseFloat(g.maxScore?.toString() || '0'),
            gpaValue: g.gpaValue ? parseFloat(g.gpaValue.toString()) : undefined,
            passingGrade: g.passingGrade || false,
          }) as CreateGradeItemDto,
      )
      .concat(newGrade);

    this.validateScoreRanges(allGrades);
  }

  /**
   * Validate score is within scale range
   * @throws BadRequestException if no grade matches the score
   */
  async validateScoreInRange(scaleId: string, score: number): Promise<void> {
    const items = await this.repository.findGradeItemsByScale(scaleId);

    const matchingGrade = items.find((grade) => {
      const min = parseFloat(grade.minScore?.toString() || '0');
      const max = parseFloat(grade.maxScore?.toString() || '0');
      return score >= min && score <= max;
    });

    if (!matchingGrade) {
      const scale = await this.repository.findById(scaleId);
      throw new BadRequestException(
        `No grade found for score ${score} in grading scale "${scale?.name || scaleId}"`,
      );
    }
  }

  // =========================================================================
  // COMPOSITE VALIDATIONS
  // =========================================================================

  /**
   * Validate all requirements for creating a grading scale
   */
  async validateCreate(schoolId: string, grades?: CreateGradeItemDto[]): Promise<void> {
    await this.validateSchoolExists(schoolId);
    if (grades && grades.length > 0) {
      this.validateScoreRanges(grades);
    }
  }

  /**
   * Validate all requirements for updating a grading scale
   */
  async validateUpdate(id: string): Promise<void> {
    await this.validateScaleExists(id);
  }

  /**
   * Validate all requirements for deleting a grading scale
   */
  async validateDelete(id: string): Promise<void> {
    await this.validateScaleExists(id);
    await this.validateCanDelete(id);
  }

  /**
   * Validate all requirements for adding a grade item
   */
  async validateAddGradeItem(scaleId: string, gradeDto: CreateGradeItemDto): Promise<void> {
    await this.validateScaleExists(scaleId);
    await this.validateScoreRangesWithExisting(scaleId, gradeDto);
  }

  /**
   * Validate all requirements for updating a grade item
   */
  async validateUpdateGradeItem(
    scaleId: string,
    gradeId: string,
    minScore?: number,
    maxScore?: number,
  ): Promise<void> {
    await this.validateScaleExists(scaleId);
    await this.validateGradeItemExists(scaleId, gradeId);

    // Only validate ranges if score values are being updated
    if (minScore !== undefined || maxScore !== undefined) {
      const existingItem = await this.repository.findGradeItemById(gradeId);
      if (existingItem) {
        const updatedGrade: CreateGradeItemDto = {
          grade: existingItem.grade || '',
          gradeLabel: existingItem.gradeLabel || '',
          minScore: minScore ?? parseFloat(existingItem.minScore?.toString() || '0'),
          maxScore: maxScore ?? parseFloat(existingItem.maxScore?.toString() || '0'),
          gpaValue: existingItem.gpaValue
            ? parseFloat(existingItem.gpaValue.toString())
            : undefined,
          passingGrade: existingItem.passingGrade || false,
        };
        await this.validateScoreRangesWithExisting(scaleId, updatedGrade, gradeId);
      }
    }
  }

  /**
   * Validate all requirements for removing a grade item
   */
  async validateRemoveGradeItem(scaleId: string, gradeId: string): Promise<void> {
    await this.validateScaleExists(scaleId);
    await this.validateGradeItemExists(scaleId, gradeId);
  }
}
