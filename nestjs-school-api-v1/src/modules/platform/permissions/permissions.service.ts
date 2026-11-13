import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { CreatePermissionDto, UpdatePermissionDto, QueryPermissionsDto } from './dto';
import { PermissionEntity } from './entities/permission.entity';
import { Prisma } from '@prisma/client';
import { validate as isUUID } from 'uuid';

/**
 * Permissions Service
 * Contains all the operations related to managing permissions
 */
@Injectable()
export class PermissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(PermissionsService.name);
  }

  /**
   * Mapping for valid sort fields to Prisma fields
   */
  private readonly sortByMapping: Record<string, string> = {
    name: 'name',
    nameAr: 'nameAr',
    createdAt: 'createdAt',
  };

  /**
   * Validates that the provided ID is a valid UUID
   * @param id - The ID of the permission to validate
   * @throws BadRequestException if the ID is not a valid UUID
   */
  private validateUUID(id: string): void {
    if (!isUUID(id)) {
      throw new BadRequestException(`Invalid UUID format for ID: ${id}`);
    }
  }

  /**
   * Create a new permission
   * @param createDto - The data for creating the permission
   * @returns The new permission as a PermissionEntity object
   * @throws ConflictException if the name already exists
   */
  async create(createDto: CreatePermissionDto): Promise<PermissionEntity> {
    this.logger.log(`Creating permission: ${createDto.name}`);

    try {
      const existingPermission = await this.prisma.permissions.findUnique({
        where: { name: createDto.name },
      });

      if (existingPermission) {
        throw new ConflictException(`Permission with name ${createDto.name} already exists`);
      }

      const permission = await this.prisma.permissions.create({
        data: {
          name: createDto.name,
          nameAr: createDto.nameAr || '',
          description: createDto.description,
        },
        include: {
          userPermissions: {
            select: {
              id: true,
              users: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          },
        },
      });

      this.logger.log(`Permission created: ${permission.id}`);
      return new PermissionEntity({
        id: permission.id,
        name: permission.name,
        nameAr: permission.nameAr ?? '',
        description: permission.description ?? undefined,
        createdAt: permission.createdAt ?? new Date(),
        updatedAt: permission.updatedAt ?? new Date(),
        users:
          permission.userPermissions
            ?.map((up) => up.users?.fullName)
            .filter((name): name is string => !!name) ?? [],
      });
    } catch (error) {
      this.logger.error(`Failed to create permission: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get all permissions with filtering and sorting
   * @param query - The query parameters for searching and filtering
   * @returns A list of permissions with pagination data
   */
  async findAll(query: QueryPermissionsDto) {
    const {
      page = 1,
      limit = 10,
      search,
      permissionName,
      sortBy = 'name',
      sortOrder = 'desc',
    } = query;
    this.logger.log(
      `Fetching permissions - Page: ${page}, Limit: ${limit}, Search: ${search}, PermissionName: ${permissionName}`,
    );

    try {
      const where: Prisma.PermissionsWhereInput = {
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { nameAr: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(permissionName ? { name: permissionName } : {}),
      };

      const total = await this.prisma.permissions.count({ where });

      const permissions = await this.prisma.permissions.findMany({
        where,
        include: {
          userPermissions: {
            select: {
              id: true,
              users: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          },
        },
        orderBy: {
          [this.sortByMapping[sortBy] || 'name']: sortOrder,
        },
        skip: (page - 1) * limit,
        take: limit,
      });

      const totalPages = Math.ceil(total / limit);
      this.logger.log(`Found ${permissions.length} permissions out of ${total} total`);

      return {
        data: permissions.map(
          (permission) =>
            new PermissionEntity({
              id: permission.id,
              name: permission.name,
              nameAr: permission.nameAr ?? '',
              description: permission.description ?? undefined,
              createdAt: permission.createdAt ?? new Date(),
              updatedAt: permission.updatedAt ?? new Date(),
              users:
                permission.userPermissions
                  ?.map((up) => up.users?.fullName)
                  .filter((name): name is string => !!name) ?? [],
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
      this.logger.error(`Failed to fetch permissions: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get a single permission by ID
   * @param id - The ID of the permission
   * @returns The permission as a PermissionEntity object
   * @throws NotFoundException if the permission is not found
   * @throws BadRequestException if the ID is not a valid UUID
   */
  async findOne(id: string): Promise<PermissionEntity> {
    this.logger.log(`Fetching permission with ID: ${id}`);

    try {
      this.validateUUID(id);

      const permission = await this.prisma.permissions.findUnique({
        where: { id },
        include: {
          userPermissions: {
            select: {
              id: true,
              users: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          },
        },
      });

      if (!permission) {
        throw new NotFoundException(`Permission with ID ${id} not found`);
      }

      return new PermissionEntity({
        id: permission.id,
        name: permission.name,
        nameAr: permission.nameAr ?? '',
        description: permission.description ?? undefined,
        createdAt: permission.createdAt ?? new Date(),
        updatedAt: permission.updatedAt ?? new Date(),
        users:
          permission.userPermissions
            ?.map((up) => up.users?.fullName)
            .filter((name): name is string => !!name) ?? [],
      });
    } catch (error) {
      this.logger.error(`Failed to fetch permission with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Update an existing permission
   * @param id - The ID of the permission
   * @param updateDto - The data for updating the permission
   * @returns The updated permission as a PermissionEntity object
   * @throws NotFoundException if the permission is not found
   * @throws ConflictException if the new name already exists
   * @throws BadRequestException if the ID is not a valid UUID
   */
  async update(id: string, updateDto: UpdatePermissionDto): Promise<PermissionEntity> {
    this.logger.log(`Updating permission with ID: ${id}`);

    try {
      this.validateUUID(id);

      const existingPermission = await this.prisma.permissions.findUnique({
        where: { id },
      });

      if (!existingPermission) {
        throw new NotFoundException(`Permission with ID ${id} not found`);
      }

      if (updateDto.name && updateDto.name !== existingPermission.name) {
        const existingByName = await this.prisma.permissions.findUnique({
          where: { name: updateDto.name },
        });
        if (existingByName) {
          throw new ConflictException(`Permission with name ${updateDto.name} already exists`);
        }
      }

      const updateData: Prisma.PermissionsUpdateInput = {
        ...(updateDto.name ? { name: updateDto.name } : {}),
        ...(updateDto.nameAr !== undefined ? { nameAr: updateDto.nameAr } : {}),
        ...(updateDto.description !== undefined ? { description: updateDto.description } : {}),
      };

      const updatedPermission = await this.prisma.permissions.update({
        where: { id },
        data: updateData,
        include: {
          userPermissions: {
            select: {
              id: true,
              users: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          },
        },
      });

      this.logger.log(`Permission updated: ${updatedPermission.id}`);
      return new PermissionEntity({
        id: updatedPermission.id,
        name: updatedPermission.name,
        nameAr: updatedPermission.nameAr ?? '',
        description: updatedPermission.description ?? undefined,
        createdAt: updatedPermission.createdAt ?? new Date(),
        updatedAt: updatedPermission.updatedAt ?? new Date(),
        users:
          updatedPermission.userPermissions
            ?.map((up) => up.users?.fullName)
            .filter((name): name is string => !!name) ?? [],
      });
    } catch (error) {
      this.logger.error(`Failed to update permission with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Delete a permission (permanent, since the model does not support soft deletion)
   * @param id - The ID of the permission
   * @returns A confirmation message
   * @throws NotFoundException if the permission is not found
   * @throws BadRequestException if the ID is not a valid UUID
   */
  async remove(id: string): Promise<{ message: string }> {
    this.logger.log(`Deleting permission with ID: ${id}`);

    try {
      this.validateUUID(id);

      const permission = await this.prisma.permissions.findUnique({
        where: { id },
      });

      if (!permission) {
        throw new NotFoundException(`Permission with ID ${id} not found`);
      }

      await this.prisma.permissions.delete({
        where: { id },
      });

      this.logger.log(`Permission deleted: ${id}`);
      return { message: 'Permission deleted successfully' };
    } catch (error) {
      this.logger.error(`Failed to delete permission with ID ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }
}
