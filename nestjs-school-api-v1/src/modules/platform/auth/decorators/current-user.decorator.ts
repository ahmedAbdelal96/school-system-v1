// current-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    // Backward compatibility layer:
    // some modules read `user.id` while JWT context uses `sub`.
    // Normalize both aliases at the decorator boundary so controllers/services
    // receive a consistent identity shape without duplicating mapping logic.
    if (!user) {
      return data ? undefined : user;
    }

    const normalizedUser = {
      ...user,
      id: user.id ?? user.sub,
      sub: user.sub ?? user.id,
    };

    if (!data) {
      return normalizedUser;
    }

    if (data === 'id') {
      return normalizedUser.id;
    }

    if (data === 'sub') {
      return normalizedUser.sub;
    }

    return normalizedUser[data];
  },
);
