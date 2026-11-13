/**
 * Query Optimizer Helper
 *
 * Provides optimized query patterns and utilities to prevent common performance issues:
 * - Pre-defined select fields to reduce payload size
 * - Common include patterns to prevent N+1 queries
 * - Cursor-based pagination for large datasets
 * - Query builders for common operations
 *
 * Best Practices:
 * - Always use select fields to limit returned data
 * - Use includes to fetch related data in single query
 * - Prefer cursor pagination over offset for large datasets
 * - Index frequently queried fields
 */

import { Prisma } from '@prisma/client';

/**
 * Safe user select fields (excludes sensitive data like passwordHash)
 */
export const userSelectFields = {
  id: true,
  email: true,
  fullName: true,
  nameAr: true,
  phone: true,
  avatar: true,
  roleId: true,
  schoolId: true,
  status: true,
  lastLogin: true,
  emailVerified: true,
  phoneVerified: true,
  twoFactorEnabled: true,
  createdAt: true,
  updatedAt: true,
  // Explicitly exclude sensitive fields
  passwordHash: false,
  tokenVersion: false,
  twoFactorSecret: false,
  backupCodes: false,
} satisfies Prisma.UsersSelect;

/**
 * Student select fields
 */
export const studentSelectFields = {
  id: true,
  userId: true,
  schoolId: true,
  gradeLevelId: true,
  classId: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.StudentsSelect;

/**
 * Teacher select fields
 */
export const teacherSelectFields = {
  id: true,
  userId: true,
  schoolId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TeachersSelect;

/**
 * Class select fields
 */
export const classSelectFields = {
  id: true,
  name: true,
  nameAr: true,
  schoolId: true,
  gradeLevelId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ClassesSelect;

/**
 * School select fields (safe for public display)
 */
export const schoolSelectFields = {
  id: true,
  name: true,
  nameAr: true,
  status: true,
  address: true,
  phone: true,
  email: true,
  website: true,
  logo: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SchoolsSelect;

/**
 * Common include patterns to prevent N+1 queries
 */
export const commonIncludes = {
  // User with role and school
  userWithDetails: {
    roles: {
      select: {
        id: true,
        name: true,
        description: true,
      },
    },
    schools: {
      select: schoolSelectFields,
    },
  } satisfies Prisma.UsersInclude,

  // Student with user, class, and grade level
  studentWithDetails: {
    users: {
      select: userSelectFields,
    },
    classes: {
      select: classSelectFields,
    },
    gradeLevels: {
      select: {
        id: true,
        name: true,
        nameAr: true,
      },
    },
  } satisfies Prisma.StudentsInclude,

  // Teacher with user
  teacherWithDetails: {
    users: {
      select: userSelectFields,
    },
  } satisfies Prisma.TeachersInclude,

  // Class with grade level
  classWithDetails: {
    gradeLevels: {
      select: {
        id: true,
        name: true,
        nameAr: true,
      },
    },
  } satisfies Prisma.ClassesInclude,
};

/**
 * Query Optimizer Utility Class
 */
export class QueryOptimizer {
  /**
   * Build cursor-based pagination query
   * More efficient than offset pagination for large datasets
   */
  static buildCursorPagination<T>(options: { cursor?: string; take?: number; orderBy?: any }): {
    take: number;
    skip?: number;
    cursor?: { id: string };
    orderBy?: any;
  } {
    const { cursor, take = 20, orderBy } = options;

    return {
      take: take + 1, // Fetch one extra to determine if there are more results
      ...(cursor && {
        skip: 1, // Skip the cursor
        cursor: { id: cursor },
      }),
      ...(orderBy && { orderBy }),
    };
  }

  /**
   * Build search query with multiple fields
   */
  static buildSearchQuery(search: string, fields: string[]): any {
    if (!search || fields.length === 0) {
      return {};
    }

    const trimmedSearch = search.trim();
    if (!trimmedSearch) {
      return {};
    }

    return {
      OR: fields.map((field) => ({
        [field]: {
          contains: trimmedSearch,
          mode: 'insensitive' as const,
        },
      })),
    };
  }

  /**
   * Build date range filter
   */
  static buildDateRangeFilter(
    field: string,
    startDate?: Date | string,
    endDate?: Date | string,
  ): any {
    const filter: any = {};

    if (startDate || endDate) {
      filter[field] = {};

      if (startDate) {
        filter[field].gte = new Date(startDate);
      }

      if (endDate) {
        filter[field].lte = new Date(endDate);
      }
    }

    return filter;
  }

  /**
   * Build sort query
   */
  static buildSortQuery(sortBy?: string, sortOrder: 'asc' | 'desc' = 'desc'): any {
    if (!sortBy) {
      return { createdAt: 'desc' };
    }

    return { [sortBy]: sortOrder };
  }

  /**
   * Combine multiple filters with AND
   */
  static combineFilters(...filters: any[]): any {
    const validFilters = filters.filter((f) => f && Object.keys(f).length > 0);

    if (validFilters.length === 0) {
      return {};
    }

    if (validFilters.length === 1) {
      return validFilters[0];
    }

    return {
      AND: validFilters,
    };
  }

  /**
   * Build batch upsert data
   * Useful for syncing data from external sources
   */
  static buildBatchUpsert<T>(
    items: T[],
    uniqueField: keyof T,
  ): Array<{ where: any; create: T; update: T }> {
    return items.map((item) => ({
      where: { [uniqueField]: item[uniqueField] },
      create: item,
      update: item,
    }));
  }

  /**
   * Extract pagination metadata from cursor result
   */
  static extractPaginationMeta<T extends { id: string }>(
    items: T[],
    take: number,
  ): {
    items: T[];
    hasMore: boolean;
    nextCursor: string | null;
  } {
    const hasMore = items.length > take;
    const resultItems = hasMore ? items.slice(0, -1) : items;
    const nextCursor = hasMore ? resultItems[resultItems.length - 1].id : null;

    return {
      items: resultItems,
      hasMore,
      nextCursor,
    };
  }
}

/**
 * Query Builder Pattern
 * Fluent interface for building complex queries
 */
export class QueryBuilder<T = any> {
  private query: any = {};

  where(condition: any): this {
    if (!this.query.where) {
      this.query.where = {};
    }

    // Merge conditions
    if (this.query.where.AND) {
      this.query.where.AND.push(condition);
    } else if (Object.keys(this.query.where).length > 0) {
      this.query.where = {
        AND: [this.query.where, condition],
      };
    } else {
      this.query.where = condition;
    }

    return this;
  }

  select(fields: any): this {
    this.query.select = fields;
    return this;
  }

  include(relations: any): this {
    this.query.include = relations;
    return this;
  }

  orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): this {
    if (!this.query.orderBy) {
      this.query.orderBy = [];
    }

    if (Array.isArray(this.query.orderBy)) {
      this.query.orderBy.push({ [field]: direction });
    } else {
      this.query.orderBy = [this.query.orderBy, { [field]: direction }];
    }

    return this;
  }

  take(limit: number): this {
    this.query.take = limit;
    return this;
  }

  skip(offset: number): this {
    this.query.skip = offset;
    return this;
  }

  cursor(cursorId: string): this {
    this.query.cursor = { id: cursorId };
    this.query.skip = 1;
    return this;
  }

  search(search: string, fields: string[]): this {
    const searchQuery = QueryOptimizer.buildSearchQuery(search, fields);
    if (Object.keys(searchQuery).length > 0) {
      this.where(searchQuery);
    }
    return this;
  }

  dateRange(field: string, startDate?: Date | string, endDate?: Date | string): this {
    const dateFilter = QueryOptimizer.buildDateRangeFilter(field, startDate, endDate);
    if (Object.keys(dateFilter).length > 0) {
      this.where(dateFilter);
    }
    return this;
  }

  build(): any {
    return this.query;
  }

  /**
   * Reset the builder
   */
  reset(): this {
    this.query = {};
    return this;
  }
}
