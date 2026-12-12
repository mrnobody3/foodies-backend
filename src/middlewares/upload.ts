import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { HttpError } from '../helpers/HttpError.ts';

const MAX_FILE_SIZE_MB = 5;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024 + 1, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      callback(
        new HttpError(400, 'Only JPEG, PNG and WebP images are allowed'),
      );
      return;
    }
    callback(null, true);
  },
});

export const uploadSingleImage =
  (fieldName: string) => (req: Request, res: Response, next: NextFunction) => {
    multerUpload.single(fieldName)(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          next(
            new HttpError(
              413,
              `File is too large. Maximum size is ${MAX_FILE_SIZE_MB} MB`,
            ),
          );
          return;
        }
        next(new HttpError(400, `Upload error: ${error.message}`));
        return;
      }
      if (req.file && req.file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        next(
          new HttpError(
            413,
            `File is too large. Maximum size is ${MAX_FILE_SIZE_MB} MB`,
          ),
        );
        return;
      }
      next(error);
    });
  };
