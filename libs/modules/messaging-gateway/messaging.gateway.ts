import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@WebSocketGateway({
  namespace: '/messaging',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class MessagingGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private server: Server;

  private readonly LOG_CONTEXT = 'MessagingGateway';

  constructor(
    private readonly jwtService: JwtService,
    private readonly logger: LoggerService,
  ) {}

  afterInit() {
    this.logger.log('MessagingGateway initialized', this.LOG_CONTEXT);
  }

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(
          `Socket ${client.id} rejected: no token provided`,
          this.LOG_CONTEXT,
        );
        client.emit('error', { message: 'Authentication token required' });
        client.disconnect(true);
        return;
      }

      let payload: any;
      try {
        payload = this.jwtService.verify(token);
      } catch {
        this.logger.warn(
          `Socket ${client.id} rejected: invalid token`,
          this.LOG_CONTEXT,
        );
        client.emit('error', { message: 'Invalid or expired token' });
        client.disconnect(true);
        return;
      }

      const userId = payload.sub as string;
      client.data.userId = userId;

      await client.join(`user:${userId}`);

      this.logger.log(
        `Socket ${client.id} connected and joined room user:${userId}`,
        this.LOG_CONTEXT,
      );
    } catch (error) {
      this.logger.error(
        `Error during socket connection: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(
      `Socket ${client.id} disconnected (userId: ${client.data?.userId})`,
      this.LOG_CONTEXT,
    );
  }

  emitToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }
}
