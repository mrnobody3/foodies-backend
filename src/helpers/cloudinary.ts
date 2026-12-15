import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { env } from '../config/env.ts';
import { HttpError } from './HttpError.ts';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const CLOUDINARY_FOLDERS = {
  recipes: 'foodies/recipes',
  avatars: 'foodies/avatars',
  categories: 'foodies/categories',
} as const;

export interface UploadedImage {
  url: string;
  publicId: string;
}

/**
 * Uploads an image from memory (multer memoryStorage → req.file.buffer).
 * Large photos are limited to 1200px wide and served in an optimal format.
 */
export const uploadImage = (
  buffer: Buffer,
  folder: string,
  publicId?: string,
): Promise<UploadedImage> =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        ...(publicId && { public_id: publicId, overwrite: true }),
        transformation: [
          { width: 1200, crop: 'limit', fetch_format: 'auto', quality: 'auto' },
        ],
      },
      (error, result?: UploadApiResponse) => {
        if (error || !result) {
          console.error('Cloudinary upload failed', error);
          reject(new HttpError(502, 'Image upload failed. Please try again'));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });

export const deleteImage = async (publicId: string): Promise<void> => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (error) {
    console.warn(`Failed to delete Cloudinary image ${publicId}`, error);
  }
};
