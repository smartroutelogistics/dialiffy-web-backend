import {
  Controller,
  Get,
  Query,
  Sse,
  UnauthorizedException,
  MessageEvent,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Observable, merge, interval } from 'rxjs';
import { map } from 'rxjs/operators';
import { SseService } from './sse.service';
import { PublicAPI } from '@/libs/modules/auth/decorators/public-api.decorator';

@Controller('sse')
export class SseController {
  constructor(
    private readonly sseService: SseService,
    private readonly jwtService: JwtService,
  ) {}

  @Sse('events')
  @PublicAPI()
  stream(@Query('token') token: string): Observable<MessageEvent> {
    if (!token) {
      throw new UnauthorizedException('Token required');
    }

    let userId: string;
    try {
      const payload = this.jwtService.verify(token);
      userId = payload.sub as string;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Heartbeat every 25s to prevent proxy/load-balancer timeouts
    const heartbeat$ = interval(25000).pipe(
      map(() => ({ data: '' } as MessageEvent)),
    );

    return merge(this.sseService.getUserStream(userId), heartbeat$);
  }
}
