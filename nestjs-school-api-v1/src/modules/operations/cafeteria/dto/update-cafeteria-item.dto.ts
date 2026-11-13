import { PartialType } from '@nestjs/swagger';
import { CreateCafeteriaItemDto } from './create-cafeteria-item.dto';

export class UpdateCafeteriaItemDto extends PartialType(CreateCafeteriaItemDto) {}

