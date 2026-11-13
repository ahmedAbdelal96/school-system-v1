// current-school.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentSchool = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.effectiveSchoolId ?? request.user?.schoolId ?? null;
});
