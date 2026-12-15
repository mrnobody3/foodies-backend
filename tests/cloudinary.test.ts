import { describe, it, expect, vi, beforeEach } from 'vitest';
import { v2 as cloudinary } from 'cloudinary';

import {
  CLOUDINARY_FOLDERS,
  deleteImage,
  uploadImage,
} from '../src/helpers/cloudinary.ts';
import { HttpError } from '../src/helpers/HttpError.ts';

// The Cloudinary SDK is mocked: the service is tested without network access
vi.mock('cloudinary', () => ({
  v2: {
    config: vi.fn(),
    uploader: { upload_stream: vi.fn(), destroy: vi.fn() },
  },
}));

type UploadCallback = (error?: unknown, result?: unknown) => void;

/** upload_stream mock: calls back with the given result when the stream ends */
const mockUploadStream = (error?: unknown, result?: unknown) => {
  const end = vi.fn();
  vi.mocked(cloudinary.uploader.upload_stream).mockImplementation(((
    _options: unknown,
    callback: UploadCallback,
  ) => {
    end.mockImplementation(() => callback(error, result));
    return { end };
  }) as never);
  return end;
};

describe('Cloudinary upload service', () => {
  beforeEach(() => {
    vi.mocked(cloudinary.uploader.upload_stream).mockReset();
    vi.mocked(cloudinary.uploader.destroy).mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('uploads the buffer and returns a public HTTPS URL and public_id', async () => {
    const buffer = Buffer.from('image');
    const end = mockUploadStream(undefined, {
      secure_url: 'https://res.cloudinary.com/demo/foodies/recipes/abc.jpg',
      public_id: 'foodies/recipes/abc',
    });

    const result = await uploadImage(buffer, CLOUDINARY_FOLDERS.recipes);

    expect(result).toEqual({
      url: 'https://res.cloudinary.com/demo/foodies/recipes/abc.jpg',
      publicId: 'foodies/recipes/abc',
    });
    expect(end).toHaveBeenCalledWith(buffer);
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
      expect.objectContaining({
        folder: 'foodies/recipes',
        resource_type: 'image',
        transformation: [expect.objectContaining({ width: 1200 })],
      }),
      expect.any(Function),
    );
  });

  it('stores the image under a fixed public_id and overwrites it', async () => {
    mockUploadStream(undefined, {
      secure_url: 'https://res.cloudinary.com/demo/foodies/categories/beef.jpg',
      public_id: 'foodies/categories/beef',
    });

    await uploadImage(Buffer.from('x'), CLOUDINARY_FOLDERS.categories, 'beef');

    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
      expect.objectContaining({
        folder: 'foodies/categories',
        public_id: 'beef',
        overwrite: true,
      }),
      expect.any(Function),
    );
  });

  it('rejects with 502 when Cloudinary returns an error', async () => {
    mockUploadStream(new Error('Invalid cloud_name'));

    const promise = uploadImage(Buffer.from('x'), CLOUDINARY_FOLDERS.recipes);

    await expect(promise).rejects.toBeInstanceOf(HttpError);
    await expect(promise).rejects.toMatchObject({
      status: 502,
      message: 'Image upload failed. Please try again',
    });
  });

  it('rejects with 502 when Cloudinary returns no result', async () => {
    mockUploadStream(undefined, undefined);

    await expect(
      uploadImage(Buffer.from('x'), CLOUDINARY_FOLDERS.recipes),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('deletes an image by its public_id', async () => {
    vi.mocked(cloudinary.uploader.destroy).mockResolvedValue({ result: 'ok' });

    await deleteImage('foodies/recipes/abc');

    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      'foodies/recipes/abc',
      { resource_type: 'image' },
    );
  });

  it('never throws when deleting fails (cleanup is best effort)', async () => {
    vi.mocked(cloudinary.uploader.destroy).mockRejectedValue(
      new Error('Network error'),
    );

    await expect(deleteImage('foodies/recipes/abc')).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalled();
  });
});
