import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { User } from '@/libs/schemas/user.schema';

export const GetCompany = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): User => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as User;
  },
);
