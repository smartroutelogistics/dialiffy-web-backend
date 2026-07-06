import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class CloudinaryService {
  // Cloudinary free plan limits: 10GB storage, 25 monthly credits
  // Image size limit: 10MB for free plan
  private readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes
  private readonly ALLOWED_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

  constructor(private readonly configService: ConfigService<TAllConfig>) {
    cloudinary.config({
      cloud_name: this.configService.get('cloudinary.cloud_name', {
        infer: true,
      }),
      api_key: this.configService.get('cloudinary.api_key', { infer: true }),
      api_secret: this.configService.get('cloudinary.api_secret', {
        infer: true,
      }),
    });
  }

  async uploadImage(
    file: Express.Multer.File,
    folder: string = 'profile-pictures',
  ): Promise<UploadApiResponse> {
    // Validate file size
    if (file.size > this.MAX_FILE_SIZE) {
      throw new BadRequestException({
        message: 'File size exceeds 10MB limit',
      });
    }

    // Validate file format
    const fileExtension = file.originalname.split('.').pop()?.toLowerCase();
    if (!fileExtension || !this.ALLOWED_FORMATS.includes(fileExtension)) {
      throw new BadRequestException({
        message: `Invalid file format. Allowed formats: ${this.ALLOWED_FORMATS.join(', ')}`,
      });
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [
            { width: 500, height: 500, crop: 'limit' }, // Resize to max 500x500 to save space
            { quality: 'auto:good' }, // Optimize quality
            { fetch_format: 'auto' }, // Use best format for browser
          ],
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result!);
        },
      );

      uploadStream.end(file.buffer);
    });
  }

  async uploadAudio(
    buffer: Buffer,
    folder: string = 'call-recordings',
  ): Promise<UploadApiResponse> {
    const maxAudioSize = 50 * 1024 * 1024; // 50MB
    if (buffer.length > maxAudioSize) {
      throw new BadRequestException({
        message: 'Audio file size exceeds 50MB limit',
      });
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'video', // Cloudinary handles audio under 'video'
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result!);
        },
      );

      uploadStream.end(buffer);
    });
  }

  async deleteImage(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (error) {
      // Log error but don't throw - deletion failures shouldn't block updates
      console.error('Failed to delete image from Cloudinary:', error);
    }
  }

  // Extract public ID from Cloudinary URL
  extractPublicId(url: string): string | null {
    try {
      const matches = url.match(/\/v\d+\/(.+)\.\w+$/);
      return matches ? matches[1] : null;
    } catch {
      return null;
    }
  }
}
