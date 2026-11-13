import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CreateRoleDto, UpdateRoleDto, QueryRolesDto } from './dto';
import { RoleEntity } from './entities/role.entity';
import { Prisma, RoleType } from '@prisma/client';
import { UserEntity } from '../users/entities/user.entity';

// All possible role types for filtering
const ALL_ROLE_TYPES = Object.values(RoleType);

/**
 * Roles Service
 * Contains all the operations related to managing roles
 */
@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(RolesService.name);
  }

  /**
   * Mapping for valid sort fields to Prisma fields
   */
  private readonly sortByMapping: Record<string, string> = {
    name: 'name',
    isSystem: 'isSystem',
    isDeleted: 'isDeleted',
    createdAt: 'createdAt',
  };

  /**
   * Filter role types based on search term
   */
  private filterRoleTypes(search: string): RoleType[] {
    if (!search) return ALL_ROLE_TYPES;

    return ALL_ROLE_TYPES.filter((roleType) =>
      roleType.toLowerCase().includes(search.toLowerCase()),
    );
  }

  /**
   * Create a new role
   * @param createDto - The data for creating the role
   * @returns The new role as a RoleEntity object
   * @throws ConflictException if the name already exists
   */
  async create(createDto: CreateRoleDto): Promise<RoleEntity> {
    this.logger.log(`Creating role: ${createDto.name}`);

    try {
      const existingRole = await this.prisma.roles.findUnique({
        where: { name: createDto.name as RoleType },
      });

      if (existingRole) {
        throw new ConflictException(`Role with name ${createDto.name} already exists`);
      }

      const role = await this.prisma.roles.create({
        data: {
          name: createDto.name as RoleType,
          description: createDto.description,
          isSystem: createDto.isSystem,
          isDeleted: createDto.isDeleted,
        },
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });

      this.logger.log(`Role created: ${role.id}`);
      return new RoleEntity({
        id: role.id,
        name: role.name,
        description: role.description ?? undefined,
        isSystem: role.isSystem,
        isDeleted: role.isDeleted,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
        users: role.users?.map((user) => user.fullName) ?? [],
      });
    } catch (error) {
      this.logger.error(`Failed to create role: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get all roles with filtering and sorting
   * @param query - The query parameters for searching and filtering
   * @returns A list of roles with pagination data
   */
  async findAll(query: QueryRolesDto, user: UserEntity) {
    const {
      page = 1,
      limit = 10,
      search,
      roleName,
      sortBy = 'isSystem',
      sortOrder = 'desc',
      showDeleted = false,
    } = query;
    this.logger.log(
      `Fetching roles - Page: ${page}, Limit: ${limit}, Search: ${search}, RoleName: ${roleName}`,
    );

    try {
      console.log('user', user);
      let where: Prisma.RolesWhereInput = {};
      // if role is not superadmin, remove the superadmin role
      if (user.role !== RoleType.Superadmin) {
        where = {
          ...where,
          name: {
            not: RoleType.Superadmin,
          },
        };
      }

      where = {
        ...where,
        ...(showDeleted ? {} : { isDeleted: false }),
        ...(search
          ? {
              OR: [
                { name: { in: this.filterRoleTypes(search) } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(roleName ? { name: roleName as RoleType } : {}),
      };
      console.log('where', where);
      const total = await this.prisma.roles.count({ where });

      const roles = await this.prisma.roles.findMany({
        where,
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
        orderBy: {
          [this.sortByMapping[sortBy] || 'isSystem']: sortOrder,
        },
        skip: (page - 1) * limit,
        take: limit,
      });

      const totalPages = Math.ceil(total / limit);
      this.logger.log(`Found ${roles.length} roles out of ${total} total`);

      return {
        data: roles.map(
          (role) =>
            new RoleEntity({
              id: role.id,
              name: role.name,
              description: role.description ?? undefined,
              isSystem: role.isSystem,
              isDeleted: role.isDeleted,
              createdAt: role.createdAt,
              updatedAt: role.updatedAt,
              users: role.users?.map((user) => user.fullName) ?? [],
            }),
        ),
        meta: {
          total,
          page,
          limit,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to fetch roles: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get a single role by ID
   * @param id - The ID of the role
   * @returns The role as a RoleEntity object
   * @throws NotFoundException if the role is not found
   * @throws BadRequestException if the ID is not valid
   */
  async findOne(id: string): Promise<RoleEntity> {
    this.logger.log(`Fetching role with ID: ${id}`);

    try {
      const role = await this.prisma.roles.findUnique({
        where: { id, isDeleted: false },
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });

      if (!role) {
        throw new NotFoundException(`Role with ID ${id} not found`);
      }

      return new RoleEntity({
        id: role.id,
        name: role.name,
        description: role.description ?? undefined,
        isSystem: role.isSystem,
        isDeleted: role.isDeleted,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
        users: role.users?.map((user) => user.fullName) ?? [],
      });
    } catch (error) {
      this.logger.error(`Failed to fetch role with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Update an existing role
   * @param id - The ID of the role
   * @param updateDto - The data for updating the role
   * @returns The updated role as a RoleEntity object
   * @throws NotFoundException if the role is not found
   * @throws ConflictException if the new name already exists
   * @throws BadRequestException if the ID is not valid
   */
  async update(id: string, updateDto: UpdateRoleDto): Promise<RoleEntity> {
    this.logger.log(`Updating role with ID: ${id}`);

    try {
      const existingRole = await this.prisma.roles.findUnique({
        where: { id, isDeleted: false },
      });

      if (!existingRole) {
        throw new NotFoundException(`Role with ID ${id} not found`);
      }

      if (updateDto.name && updateDto.name !== existingRole.name) {
        const existingByName = await this.prisma.roles.findUnique({
          where: { name: updateDto.name as RoleType },
        });
        if (existingByName) {
          throw new ConflictException(`Role with name ${updateDto.name} already exists`);
        }
      }

      const updateData: Prisma.RolesUpdateInput = {
        ...(updateDto.name ? { name: updateDto.name as RoleType } : {}),
        ...(updateDto.description !== undefined ? { description: updateDto.description } : {}),
        ...(updateDto.isSystem !== undefined ? { isSystem: updateDto.isSystem } : {}),
        ...(updateDto.isDeleted !== undefined ? { isDeleted: updateDto.isDeleted } : {}),
      };

      const updatedRole = await this.prisma.roles.update({
        where: { id },
        data: updateData,
        include: {
          users: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });

      this.logger.log(`Role updated: ${updatedRole.id}`);
      return new RoleEntity({
        id: updatedRole.id,
        name: updatedRole.name,
        description: updatedRole.description ?? undefined,
        isSystem: updatedRole.isSystem,
        isDeleted: updatedRole.isDeleted,
        createdAt: updatedRole.createdAt,
        updatedAt: updatedRole.updatedAt,
        users: updatedRole.users?.map((user) => user.fullName) ?? [],
      });
    } catch (error) {
      this.logger.error(`Failed to update role with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Soft-delete a role
   * @param id - The ID of the role
   * @returns A confirmation message
   * @throws NotFoundException if the role is not found
   * @throws BadRequestException if the ID is not valid
   */
  async remove(id: string): Promise<{ message: string }> {
    this.logger.log(`Deleting role with ID: ${id}`);

    try {
      const role = await this.prisma.roles.findUnique({
        where: { id, isDeleted: false },
      });

      if (!role) {
        throw new NotFoundException(`Role with ID ${id} not found`);
      }

      await this.prisma.roles.update({
        where: { id },
        data: { isDeleted: true },
      });

      this.logger.log(`Role soft-deleted: ${id}`);
      return { message: 'Role soft-deleted successfully' };
    } catch (error) {
      this.logger.error(`Failed to delete role with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }
}
