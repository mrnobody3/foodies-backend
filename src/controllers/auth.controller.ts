import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';

import prisma from '../../prisma/client.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { generateId } from '../helpers/generateId.ts';
import {
  createTokens,
  rotateTokens,
  verifyToken,
  type TokenPayload,
} from '../services/auth.service.ts';
import type {
  RegisterBody,
  LoginBody,
  RefreshBody,
} from '../schemas/auth.schema.ts';

const SALT_ROUNDS = 10;

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  avatar: true,
} as const;

export const register = async (
  req: Request<unknown, unknown, RegisterBody>,
  res: Response,
) => {
  const { name, email, password } = req.body;

  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    throw new HttpError(409, 'Email already in use');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      id: generateId(),
      name,
      email,
      password: hashedPassword,
    },
    select: publicUserSelect,
  });

  const tokens = await createTokens(user.id);

  res.status(201).json({ ...tokens, user });
};

export const login = async (
  req: Request<unknown, unknown, LoginBody>,
  res: Response,
) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new HttpError(401, 'Email or password is wrong');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    throw new HttpError(401, 'Email or password is wrong');
  }

  const tokens = await createTokens(user.id);

  res.status(200).json({
    ...tokens,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
    },
  });
};

export const refresh = async (
  req: Request<unknown, unknown, RefreshBody>,
  res: Response,
) => {
  const { refreshToken } = req.body;

  let payload: TokenPayload;
  try {
    payload = verifyToken(refreshToken, 'refresh');
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new HttpError(401, 'Invalid or expired refresh token');
    }
    throw error;
  }

  // Atomically consume the presented token; null means it was already used.
  const tokens = await rotateTokens(refreshToken, payload.id);

  if (!tokens) {
    throw new HttpError(401, 'Invalid or expired refresh token');
  }

  res.status(200).json(tokens);
};

export const logout = async (req: Request, res: Response) => {
  const userId = req.user!.id;

  // JWT iat has second resolution, so the cutoff is rounded down to a whole
  // second: a login right after logout still gets a working token. A token
  // issued in the same second as the logout stays valid until it expires.
  const tokensValidAfter = new Date(Math.floor(Date.now() / 1000) * 1000);

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { tokensValidAfter } }),
    prisma.refreshToken.deleteMany({ where: { userId } }),
  ]);

  res.status(204).end();
};

export const getMe = async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: publicUserSelect,
  });

  if (!user) {
    throw new HttpError(401, 'Not authorized');
  }

  res.status(200).json(user);
};
