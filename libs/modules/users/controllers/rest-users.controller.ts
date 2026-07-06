import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ParseMongoObjectIdPipe } from '@/libs/common/pipes/parse-mongo-object-id.pipe';
import { GetUsersQueryDto } from '../dtos/get-users.query.dto';
import { UpdateUserDtoByAdmin } from '../dtos/update-user-by-admin.dto';
import { UpdateUserDtoByUser } from '../dtos/update-user-by-user.dto';
import { UsersService } from '../users.service';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { RequestUser } from '@/libs/common/types/request-user.type';
import { UserCompanySerializer } from '../serializers/user-comapny-serializer';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RBACGuard } from '../../auth/guards/rbac.guard';
import { AllowRoles } from '../../auth/decorators/allow-roles.decorator';
import { RegisterUserDto } from '../../auth/dtos/register-user.dto';

@ApiTags('users')
@Controller('users')
@ApiBearerAuth()
@UseGuards(RBACGuard)
export class RestClientUsersController {
  constructor(private readonly usersService: UsersService) {}

  @AllowRoles(UserRole.USER)
  @Get('/profile')
  getProfile(@GetUser() user: RequestUser) {
    return this.usersService.getUserProfile(user.id);
  }
  // @AllowRoles(UserRole.ADMIN)
  // @Get()
  // getUsers(@Query() query: GetUsersQueryDto) {
  //   return this.usersService.get(query);
  // }

  // @AllowRoles(UserRole.ADMIN)
  // @Get(':id')
  // async getUserById(@Param('id', ParseMongoObjectIdPipe) id: string) {
  //   const user = await this.usersService.getUserById(id);
  //   if (!user) {
  //     throw new NotFoundException({
  //       message: 'There are no users with the provided ID',
  //     });
  //   }
  //   return user;
  // }

  // @AllowRoles(UserRole.ADMIN)
  // @Post()
  // createUser(@Body() data: RegisterUserDto) {
  //   return this.usersService.register(data);
  // }
  // // @UseGuards(JwtAuthGuard, RBACGuard)
  // @AllowRoles(UserRole.ADMIN)
  // @Patch('admin/:id')
  // updateUserByAdmin(
  //   @Param('id', ParseMongoObjectIdPipe) id: string,
  //   @Body() data: UpdateUserDtoByAdmin,
  // ) {
  //   return this.usersService.update(id, data);
  // }

  // @AllowRoles(UserRole.USER)
  // @Patch()
  // updateUserByUser(
  //   @GetUser() user: RequestUser,
  //   @Body() data: UpdateUserDtoByUser,
  // ) {
  //   return this.usersService.update(user.id, data);
  // }

  // @AllowRoles(UserRole.ADMIN)
  // @Delete(':id')
  // @HttpCode(HttpStatus.NO_CONTENT)
  // deleteUser(@Param('id', ParseMongoObjectIdPipe) id: string) {
  //   return this.usersService.delete(id);
  // }
}
