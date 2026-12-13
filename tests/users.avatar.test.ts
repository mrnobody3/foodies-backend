import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { deleteImage, uploadImage } from '../src/helpers/cloudinary.ts';
import { authHeader, createUser } from './helpers/fixtures.ts';

vi.mock('../src/helpers/cloudinary.ts', () => ({
  CLOUDINARY_FOLDERS: { avatars: 'foodies/avatars' },
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
}));

const avatarUrl = (userId: string) => `/api/users/${userId}/avatar`;

const image = () =>
  sharp({
    create: {
      width: 2,
      height: 2,
      channels: 3,
      background: '#ff0000',
    },
  })
    .png()
    .toBuffer();

describe('PATCH /api/users/:userId/avatar', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(uploadImage).mockResolvedValue({
      url: 'https://example.com/new.png',
      publicId: 'foodies/avatars/new',
    });
    vi.mocked(deleteImage).mockResolvedValue(undefined);
  });

  it('updates only the authenticated user and exposes the URL in the profile', async () => {
    const user = await createUser();
    const other = await createUser('Other');
    const headers = await authHeader(user.id);
    const buffer = await image();

    const response = await request(app)
      .patch(avatarUrl(user.id))
      .set(headers)
      .attach('avatar', buffer, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ avatar: 'https://example.com/new.png' });
    expect(uploadImage).toHaveBeenCalledWith(buffer, 'foodies/avatars');
    expect(
      await prisma.user.findUnique({ where: { id: user.id } }),
    ).toMatchObject({
      avatar: 'https://example.com/new.png',
      avatarId: 'foodies/avatars/new',
    });
    expect(
      await prisma.user.findUnique({ where: { id: other.id } }),
    ).toMatchObject({
      avatar: null,
    });
    const profile = await request(app).get('/api/auth/me').set(headers);
    expect(profile.body).toMatchObject({
      avatar: 'https://example.com/new.png',
    });
    expect(profile.body).not.toHaveProperty('avatarId');
    expect(profile.body).not.toHaveProperty('password');
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it('rejects attempts to update another user’s avatar', async () => {
    const user = await createUser();
    const other = await createUser();

    const response = await request(app)
      .patch(avatarUrl(other.id))
      .set(await authHeader(user.id))
      .attach('avatar', await image(), 'avatar.png');

    expect(response.status).toBe(403);
    expect(uploadImage).not.toHaveBeenCalled();
    expect(
      await prisma.user.findUnique({ where: { id: other.id } }),
    ).toMatchObject({ avatar: null });
  });

  it('rejects an invalid user ID', async () => {
    const user = await createUser();

    const response = await request(app)
      .patch(avatarUrl('invalid-id'))
      .set(await authHeader(user.id))
      .attach('avatar', await image(), 'avatar.png');

    expect(response.status).toBe(400);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('replaces an existing uploaded avatar and removes the old image', async () => {
    const user = await createUser();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        avatar: 'https://example.com/old.png',
        avatarId: 'foodies/avatars/old',
      },
    });
    const response = await request(app)
      .patch(avatarUrl(user.id))
      .set(await authHeader(user.id))
      .attach('avatar', await image(), 'avatar.png');

    expect(response.status).toBe(200);
    expect(deleteImage).toHaveBeenCalledWith('foodies/avatars/old');
    expect(
      await prisma.user.findUnique({ where: { id: user.id } }),
    ).toMatchObject({
      avatar: 'https://example.com/new.png',
      avatarId: 'foodies/avatars/new',
    });
  });

  it('does not delete an existing avatar with no known Cloudinary id', async () => {
    const user = await createUser();
    await prisma.user.update({
      where: { id: user.id },
      data: { avatar: 'https://example.com/external.png' },
    });

    const response = await request(app)
      .patch(avatarUrl(user.id))
      .set(await authHeader(user.id))
      .attach('avatar', await image(), 'avatar.png');

    expect(response.status).toBe(200);
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it('keeps the final image and removes superseded images on concurrent updates', async () => {
    const user = await createUser();
    const headers = await authHeader(user.id);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        avatar: 'https://example.com/old.png',
        avatarId: 'foodies/avatars/old',
      },
    });
    vi.mocked(uploadImage)
      .mockResolvedValueOnce({
        url: 'https://example.com/first.png',
        publicId: 'foodies/avatars/first',
      })
      .mockResolvedValueOnce({
        url: 'https://example.com/second.png',
        publicId: 'foodies/avatars/second',
      });

    const png = await image();
    const responses = await Promise.all([
      request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('avatar', png, 'a.png'),
      request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('avatar', png, 'b.png'),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    const current = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    const images = [
      { url: 'https://example.com/first.png', id: 'foodies/avatars/first' },
      { url: 'https://example.com/second.png', id: 'foodies/avatars/second' },
    ];
    const currentImage = images.find(({ id }) => id === current.avatarId);
    const supersededImage = images.find(({ id }) => id !== current.avatarId);
    expect(currentImage).toBeDefined();
    expect(current.avatar).toBe(currentImage?.url);
    expect(deleteImage).toHaveBeenCalledTimes(2);
    expect(deleteImage).toHaveBeenCalledWith('foodies/avatars/old');
    expect(deleteImage).toHaveBeenCalledWith(supersededImage?.id);
    expect(deleteImage).not.toHaveBeenCalledWith(current.avatarId);
  });

  it.each(['jpeg', 'webp'] as const)(
    'accepts a valid %s image',
    async (format) => {
      const user = await createUser();
      const png = await image();
      const buffer = await sharp(png).toFormat(format).toBuffer();
      const response = await request(app)
        .patch(avatarUrl(user.id))
        .set(await authHeader(user.id))
        .attach('avatar', buffer, `avatar.${format}`);

      expect(response.status).toBe(200);
      expect(uploadImage).toHaveBeenCalledWith(buffer, 'foodies/avatars');
    },
  );

  it('rejects unauthenticated uploads before contacting storage', async () => {
    const response = await request(app)
      .patch(avatarUrl('nonexistent'))
      .attach('avatar', await image(), 'avatar.png');
    expect(response.status).toBe(401);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('rejects missing, invalid, mismatched and unexpected files', async () => {
    const user = await createUser();
    const headers = await authHeader(user.id);
    const png = await image();
    const responses = await Promise.all([
      request(app).patch(avatarUrl(user.id)).set(headers),
      request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('avatar', Buffer.from('text'), 'file.txt'),
      request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('avatar', Buffer.from('not an image'), 'file.png'),
      request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('avatar', png, 'file.jpg'),
      request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('other', png, 'file.png'),
    ]);
    expect(responses.map(({ status }) => status)).toEqual([
      400, 400, 400, 400, 400,
    ]);
    expect(uploadImage).not.toHaveBeenCalled();
    expect(
      await prisma.user.findUnique({ where: { id: user.id } }),
    ).toMatchObject({
      avatar: null,
    });
  });

  it('accepts 5 MiB and rejects files exceeding the limit', async () => {
    const user = await createUser();
    const headers = await authHeader(user.id);
    const png = await image();
    const limit = 5 * 1024 * 1024;
    const atLimit = Buffer.concat([png, Buffer.alloc(limit - png.length)]);

    const accepted = await request(app)
      .patch(avatarUrl(user.id))
      .set(headers)
      .attach('avatar', atLimit, 'avatar.png');
    const rejected = await request(app)
      .patch(avatarUrl(user.id))
      .set(headers)
      .attach(
        'avatar',
        Buffer.concat([atLimit, Buffer.alloc(1)]),
        'avatar.png',
      );

    expect(accepted.status).toBe(200);
    expect(rejected.status).toBe(413);
    expect(uploadImage).toHaveBeenCalledTimes(1);
  });

  it('preserves the previous avatar if the upload fails', async () => {
    const user = await createUser();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        avatar: 'https://example.com/old.png',
        avatarId: 'foodies/avatars/old',
      },
    });
    vi.mocked(uploadImage).mockRejectedValue(
      new Error('Cloudinary unavailable'),
    );

    const response = await request(app)
      .patch(avatarUrl(user.id))
      .set(await authHeader(user.id))
      .attach('avatar', await image(), 'avatar.png');

    expect(response.status).toBe(500);
    expect(
      await prisma.user.findUnique({ where: { id: user.id } }),
    ).toMatchObject({
      avatar: 'https://example.com/old.png',
      avatarId: 'foodies/avatars/old',
    });
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it('removes the new image if the database update fails', async () => {
    const user = await createUser();
    const headers = await authHeader(user.id);
    const transaction = vi
      .spyOn(prisma, '$transaction')
      .mockRejectedValueOnce(new Error('Database unavailable'));
    try {
      const response = await request(app)
        .patch(avatarUrl(user.id))
        .set(headers)
        .attach('avatar', await image(), 'avatar.png');

      expect(response.status).toBe(500);
      expect(deleteImage).toHaveBeenCalledWith('foodies/avatars/new');
      expect(
        await prisma.user.findUnique({ where: { id: user.id } }),
      ).toMatchObject({
        avatar: null,
      });
    } finally {
      transaction.mockRestore();
    }
  });
});
