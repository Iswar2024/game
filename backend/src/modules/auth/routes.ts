import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import crypto from 'node:crypto';

const registerSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3),
  password: z.string().min(8)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

const hash = (plain: string) => crypto.createHash('sha256').update(plain).digest('hex');

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/auth/register', async (request, reply) => {
    const payload = registerSchema.parse(request.body);
    const user = await app.prisma.user.create({
      data: {
        email: payload.email,
        username: payload.username,
        passwordHash: hash(payload.password),
        wallet: { create: {} },
        leaderboard: { create: {} }
      }
    });

    return reply.code(201).send({ id: user.id, email: user.email, username: user.username });
  });

  app.post('/auth/login', async (request, reply) => {
    const payload = loginSchema.parse(request.body);
    const user = await app.prisma.user.findUnique({ where: { email: payload.email } });
    if (!user || user.passwordHash !== hash(payload.password)) {
      return reply.code(401).send({ message: 'Invalid credentials' });
    }

    const token = app.jwt.sign({ id: user.id, email: user.email });
    return { token };
  });
};

export default authRoutes;
