import { describe, it, expect } from 'vitest';
import sharp from 'sharp';

import { assertValidImage } from '../src/helpers/assertValidImage.ts';

/** Real 10×10 image of the given format, as multer gives it */
const imageFile = async (
  format: 'jpeg' | 'png' | 'webp',
  mimetype = `image/${format}`,
) =>
  ({
    mimetype,
    buffer: await sharp({
      create: {
        width: 10,
        height: 10,
        channels: 3,
        background: { r: 200, g: 100, b: 50 },
      },
    })
      .toFormat(format)
      .toBuffer(),
  }) as Express.Multer.File;

describe('assertValidImage', () => {
  it.each(['jpeg', 'png', 'webp'] as const)(
    'accepts a real %s image',
    async (format) => {
      await expect(
        assertValidImage(await imageFile(format)),
      ).resolves.toBeUndefined();
    },
  );

  it('rejects a text file sent as image/png', async () => {
    const file = {
      mimetype: 'image/png',
      buffer: Buffer.from('not an image'),
    } as Express.Multer.File;

    await expect(assertValidImage(file)).rejects.toMatchObject({
      status: 400,
      message: 'Invalid or unsupported image',
    });
  });

  it('rejects a PNG sent as image/jpeg', async () => {
    await expect(
      assertValidImage(await imageFile('png', 'image/jpeg')),
    ).rejects.toMatchObject({
      status: 400,
      message: 'Image content does not match its type',
    });
  });

  it('rejects a truncated image', async () => {
    const file = await imageFile('png');
    file.buffer = file.buffer.subarray(0, file.buffer.length / 2);

    await expect(assertValidImage(file)).rejects.toMatchObject({
      status: 400,
    });
  });
});
