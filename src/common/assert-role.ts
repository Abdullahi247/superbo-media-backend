import { ForbiddenException } from '@nestjs/common';
import { UserRole } from './enums';
import { AuthUser } from './decorators';

/** Service-layer role check — defense in depth alongside RolesGuard. */
export function assertRole(user: AuthUser, ...allowed: UserRole[]): void {
  if (!allowed.includes(user.role)) {
    throw new ForbiddenException(
      `This action requires role ${allowed.join(' or ')}. Your role is ${user.role}.`,
    );
  }
}
