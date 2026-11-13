import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CafeteriaItemEntity } from './cafeteria-item.entity';

export class CafeteriaOrderItemEntity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  schoolId!: string;

  @ApiProperty()
  orderId!: string;

  @ApiProperty()
  itemId!: string;

  @ApiProperty()
  quantity!: number;

  @ApiProperty()
  price!: number;

  @ApiPropertyOptional({ type: () => CafeteriaItemEntity, nullable: true })
  item?: CafeteriaItemEntity | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

