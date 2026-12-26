import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Pessoa } from './pessoa.js';

/** Só joga quem aceitou a versão atual dos termos e da privacidade. */
@Injectable()
export class AceiteGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const { user } = ctx.switchToHttp().getRequest<{ user?: Pessoa }>();
    if (user?.aceitesPendentes.length)
      throw new ForbiddenException('Aceite os termos para continuar.');
    return true;
  }
}
