import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { CafeteriaOrderItemEntity } from './cafeteria-order-item.entity';

export class CafeteriaOrderEntity {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ nullable: true })
  schoolId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  deviceId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  sourceDeviceEventId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  totalPrice?: number | null;

  @ApiPropertyOptional({ enum: OrderStatus, nullable: true })
  status?: OrderStatus | null;

  @ApiPropertyOptional({ nullable: true })
  idempotencyKey?: string | null;

  @ApiPropertyOptional({ nullable: true })
  note?: string | null;

  @ApiPropertyOptional({ nullable: true })
  walletTransactionId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  paidAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  cancelledAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  refundedAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  failedReason?: string | null;

  @ApiPropertyOptional({ type: () => [CafeteriaOrderItemEntity] })
  items?: CafeteriaOrderItemEntity[];

  @ApiPropertyOptional({ nullable: true })
  createdAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  updatedAt?: string | null;
}
