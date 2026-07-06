import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';

export class TopupDto {
  @ApiProperty({ example: 10 })
  @IsNumber()
  @IsNotEmpty()
  @Min(5)
  amount: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  useDefaultCard?: boolean;
}
