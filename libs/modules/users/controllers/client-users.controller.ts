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
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { Request } from 'express';
import { UAParser } from 'ua-parser-js';
import { ApiBearerAuth, ApiTags, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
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
import { CreateSubUserDto } from '../dtos/create-sub-user.dto';
import { CloudinaryService } from '@/libs/common/modules/cloudinary/cloudinary.service';

@ApiTags('users (for admins)')
@Controller('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RBACGuard)
export class ClientUsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @AllowRoles(UserRole.ADMIN)
  @Get()
  getUsers(@GetUser() user: RequestUser, @Query() query: GetUsersQueryDto) {
    return this.usersService.getSubUsers(user.id, query);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get(':id')
  async getUserById(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
  ) {
    return this.usersService.getSubUserById(user.id, id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post()
  createUser(@Body() data: RegisterUserDto) {
    return this.usersService.register(data);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('sub-user')
  createSubUser(
    @GetUser() user: RequestUser,
    @Body() data: CreateSubUserDto,
  ) {
    return this.usersService.createSubUser(user.id, data);
  }
  @AllowRoles(UserRole.ADMIN)
  @Patch('admin/:id')
  updateUserByAdmin(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @Body() data: UpdateUserDtoByAdmin,
  ) {
    return this.usersService.updateSubUser(user.id, id, data);
  }

  @AllowRoles(UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch('profile')
  @UseInterceptors(FileInterceptor('profilePicture'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        profilePicture: {
          type: 'string',
          format: 'binary',
          description: 'Profile picture file (max 10MB, formats: jpg, jpeg, png, webp, gif)',
        },
      },
    },
  })
  async updateProfile(
    @GetUser() user: RequestUser,
    @Body() data: UpdateUserDtoByUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    // If a file is uploaded, upload to Cloudinary
    if (file) {
      // Get current user to check for existing profile picture
      const currentUser = await this.usersService.findOne({ _id: user.id });

      // Upload new image to Cloudinary
      const uploadResult = await this.cloudinaryService.uploadImage(
        file,
        'profile-pictures',
      );

      // Delete old image from Cloudinary if it exists
      if (currentUser?.profilePicture) {
        const publicId = this.cloudinaryService.extractPublicId(
          currentUser.profilePicture,
        );
        if (publicId) {
          await this.cloudinaryService.deleteImage(publicId);
        }
      }

      // Set the new profile picture URL
      data.profilePicture = uploadResult.secure_url;
    }

    return this.usersService.update(user.id, data);
  }

  @AllowRoles(UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteUser(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @Req() req: Request,
  ) {
    const ua = UAParser(req.headers['user-agent']);
    const uaPayload = {
      ipAddress: req.ip,
      userAgent: ua.ua,
      browser: ua.browser.name,
      os: ua.os.name,
    };
    const channel = req.cookies?.RefreshToken ? 'web' : 'mobile';
    return this.usersService.deleteSubUser(user.id, id, user.id, uaPayload, channel);
  }
}
