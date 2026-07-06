// // @/libs/common/interceptors/request-context.interceptor.ts
// import {
//   Injectable,
//   NestInterceptor,
//   ExecutionContext,
//   CallHandler,
// } from '@nestjs/common';
// import { Observable } from 'rxjs';
// import { Request } from 'express';
// import { RequestContext } from './request-context';

// @Injectable()
// export class RequestContextInterceptor implements NestInterceptor {
//   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
//     const req = context.switchToHttp().getRequest<Request>();

//     const user = req.user;
//     const ip = req.ip;
//     console.log('ipaddress', req);

//     if (user) {
//       RequestContext.set('user', user);
//     }

//     RequestContext.set('ip', ip);

//     return next.handle();
//   }
// }
// @/libs/common/interceptors/request-context.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { RequestContextService } from '../modules/request-context/request-context.service';

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  constructor(private readonly contextService: RequestContextService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();

    const user = req.user;
    const ip = req.ip;

    const contextData = {
      user,
      ip,
    };

    return new Observable((observer) => {
      this.contextService.run(contextData, () => {
        next.handle().subscribe({
          next: (value) => observer.next(value),
          error: (err) => observer.error(err),
          complete: () => observer.complete(),
        });
      });
    });
  }
}
