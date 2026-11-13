// persona.guard.ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUserContext } from '../interface/auth-user-context.interface';

@Injectable()
export class PersonaGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPersonas =
      this.reflector.getAllAndOverride<string[]>('auth:personas', [
        context.getHandler(),
        context.getClass(),
      ]) || [];

    if (requiredPersonas.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUserContext;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    if (!requiredPersonas.includes(user.activePersona)) {
      throw new ForbiddenException(`Required persona: ${requiredPersonas.join(', ')}`);
    }

    return true;
  }
}
