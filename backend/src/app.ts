import Fastify from 'fastify';
import cors from '@fastify/cors';
import prismaPlugin from './plugins/prisma.js';
import authPlugin from './plugins/auth.js';
import socketPlugin from './plugins/socket.js';
import rateLimitPlugin from './plugins/rateLimit.js';
import authRoutes from './modules/auth/routes.js';
import eventRoutes from './modules/events/routes.js';
import betRoutes from './modules/bets/routes.js';
import walletRoutes from './modules/wallet/routes.js';
import leaderboardRoutes from './modules/leaderboard/routes.js';
import { startEventLifecycleCron } from './cron/eventLifecycle.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: any;
  }
}

export async function buildApp() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  await app.register(prismaPlugin);
  await app.register(authPlugin);
  await app.register(rateLimitPlugin);
  await app.register(socketPlugin);

  await app.register(authRoutes);
  await app.register(eventRoutes);
  await app.register(betRoutes);
  await app.register(walletRoutes);
  await app.register(leaderboardRoutes);

  startEventLifecycleCron(app);

  return app;
}
