import {
  Injectable,
  ConsoleLogger,
  ConsoleLoggerOptions,
} from '@nestjs/common';

@Injectable()
export class LoggerService extends ConsoleLogger {
  constructor() {
    super();
    this.options.colors = true;
    this.options.prefix = 'DIALIFFY';
  }

  protected options: ConsoleLoggerOptions;
}
