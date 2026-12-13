import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';

import { uploadSingleImage } from '../src/middlewares/upload.ts';
import { errorHandler } from '../src/middlewares/errorHandler.ts';

// A tiny app with only the upload middleware: tests it apart from any endpoint
const app = express();
app.use(express.json());
app.post('/upload', uploadSingleImage('thumb'), (req, res) => {
  res.json({
    file: req.file
      ? { size: req.file.size, mimetype: req.file.mimetype }
      : null,
    body: req.body as unknown,
  });
});
app.use(errorHandler);

const MB = 1024 * 1024;
const jpeg = (size = 100) => Buffer.alloc(size, 1);

describe('uploadSingleImage middleware', () => {
  it('passes a request without a file (the photo is optional)', async () => {
    const response = await request(app).post('/upload').field('title', 'Salad');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ file: null, body: { title: 'Salad' } });
  });

  it('passes a JSON request untouched', async () => {
    const response = await request(app).post('/upload').send({ a: 1 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ file: null, body: { a: 1 } });
  });

  it.each([
    ['image/jpeg', 'dish.jpg'],
    ['image/png', 'dish.png'],
    ['image/webp', 'dish.webp'],
  ])('accepts %s into memory (req.file.buffer)', async (type, filename) => {
    const response = await request(app)
      .post('/upload')
      .attach('thumb', jpeg(), { filename, contentType: type });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      file: { size: 100, mimetype: type },
    });
  });

  it.each([
    ['text/plain', 'notes.txt'],
    ['application/pdf', 'menu.pdf'],
    ['image/gif', 'anim.gif'],
    ['image/svg+xml', 'icon.svg'],
  ])('rejects %s with 400', async (type, filename) => {
    const response = await request(app)
      .post('/upload')
      .attach('thumb', Buffer.from('x'), { filename, contentType: type });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      message: 'Only JPEG, PNG and WebP images are allowed',
    });
  });

  it('accepts exactly 5 MB', async () => {
    const response = await request(app)
      .post('/upload')
      .attach('thumb', jpeg(5 * MB), {
        filename: 'big.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(200);
  });

  it('rejects a file larger than 5 MB with 413', async () => {
    const response = await request(app)
      .post('/upload')
      .attach('thumb', jpeg(5 * MB + 1), {
        filename: 'big.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(413);
    expect(response.body).toMatchObject({
      message: 'File is too large. Maximum size is 5 MB',
    });
  });

  it('rejects a file in an unexpected field with 400', async () => {
    const response = await request(app)
      .post('/upload')
      .attach('photo', jpeg(), {
        filename: 'dish.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(400);
  });

  it('rejects more than one file with 400', async () => {
    const options = { filename: 'dish.jpg', contentType: 'image/jpeg' };
    const response = await request(app)
      .post('/upload')
      .attach('thumb', jpeg(), options)
      .attach('thumb', jpeg(), options);

    expect(response.status).toBe(400);
  });
});
