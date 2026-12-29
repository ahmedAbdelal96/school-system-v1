import { IsIn, IsUUID } from 'class-validator';

export class StartDriverTripDto {
  @IsUUID()
  routeId: string;
}

export class DriverTripActionDto {
  @IsUUID()
  studentId: string;

  @IsUUID()
  requestId: string;

  @IsIn(['BOARDED', 'EXITED'])
  action: 'BOARDED' | 'EXITED';
}
