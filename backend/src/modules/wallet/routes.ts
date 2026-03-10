import { FastifyPluginAsync } from 'fastify';

const walletRoutes: FastifyPluginAsync = async (app) => {
  app.get('/wallet/balance', { preHandler: [app.authenticate] }, async (request) => {
    const user = request.user as { id: string };
    const wallet = await app.prisma.wallet.findUnique({ where: { userId: user.id } });
    return {
      available: Number(wallet?.available ?? 0),
      locked: Number(wallet?.locked ?? 0)
    };
  });

  app.get('/wallet/transactions', { preHandler: [app.authenticate] }, async (request) => {
    const user = request.user as { id: string };

    const wallet = await app.prisma.wallet.findUnique({ where: { userId: user.id } });
    if (!wallet) return [];

    return app.prisma.walletTransaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: 'desc' }
    });
  });
};

export default walletRoutes;
