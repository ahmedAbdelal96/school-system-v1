import { PartialType } from '@nestjs/swagger';
import { CreatePermissionDto } from './create-permission.dto';

/**
 * DTO لتحديث سنة دراسية
 */
export class UpdatePermissionDto extends PartialType(CreatePermissionDto) {}
