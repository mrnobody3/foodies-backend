import sharp from 'sharp';
import { HttpError } from './HttpError.ts';

const FORMAT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** 400 if the uploaded file is not a real, decodable JPEG / PNG / WebP */
export const assertValidImage = async (file: Express.Multer.File) => {
  try {
    const image = sharp(file.buffer, {
      failOn: 'warning',
      limitInputPixels: 40_000_000, // ~6300×6300, protects from decompression bombs
    });
    const metadata = await image.metadata();

    if (metadata.format !== FORMAT_BY_MIME[file.mimetype]) {
      throw new HttpError(400, 'Image content does not match its type');
    }
    // Decoding a 1×1 thumbnail catches truncated / corrupted files
    await image.resize(1, 1).toBuffer();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'Invalid or unsupported image');
  }
};
