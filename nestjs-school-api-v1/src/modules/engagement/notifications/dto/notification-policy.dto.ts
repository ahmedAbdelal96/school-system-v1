import { IsBoolean, ValidateIf } from 'class-validator';

export class NotificationPolicyDto {
  @ValidateIf((_object, value) => value !== undefined) @IsBoolean() notificationInAppEnabled?: boolean;
  @ValidateIf((_object, value) => value !== undefined) @IsBoolean() notificationPushEnabled?: boolean;
  @ValidateIf((_object, value) => value !== undefined) @IsBoolean() notificationEmailEnabled?: boolean;
  @ValidateIf((_object, value) => value !== undefined) @IsBoolean() notificationSmsEnabled?: boolean;
}
