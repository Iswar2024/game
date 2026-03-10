import { FastifyPluginAsync } from 'fastify';

const leaderboardRoutes: FastifyPluginAsync = async (app) => {
  app.get('/leaderboard', async () => {
    return app.prisma.leaderboard.findMany({
      orderBy: [{ totalWins: 'desc' }, { predictionAccuracy: 'desc' }, { profitEarned: 'desc' }],
      take: 100,
      include: { user: { select: { username: true } } }
    });
  });
};

export default leaderboardRoutes;
