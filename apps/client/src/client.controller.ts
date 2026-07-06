import { Controller, Get } from '@nestjs/common';
import { ClientAppService } from './client.service';

@Controller()
export class ClientAppController {
  constructor(private readonly clientAppService: ClientAppService) {}

  @Get()
  getHello(): string {
    return this.clientAppService.getHello();
  }
}
