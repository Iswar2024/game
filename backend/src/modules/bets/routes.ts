import { EventStatus, TransactionType } from '@prisma/client';
import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { WalletLedgerService } from '../../services/walletLedger.js';

const placeBetSchema = z.object({
  eventId: z.string().uuid(),
  optionId: z.string().uuid(),
  amount: z.number().positive(),
  idempotencyKey: z.string().min(8)
});

const betRoutes: FastifyPluginAsync = async (app) => {
  const walletLedger = new WalletLedgerService(app.prisma);

  app.post('/bets/place', { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = placeBetSchema.parse(request.body);
    const user = request.user as { id: string };

    const event = await app.prisma.predictionEvent.findUnique({ where: { id: body.eventId } });
    if (!event || event.status !== EventStatus.betting_open) {
      return reply.code(400).send({ message: 'Betting is not open' });
    }

    if (new Date() > event.bettingClosesAt) {
      return reply.code(400).send({ message: 'Betting window closed' });
    }

    const bet = await app.prisma.$transaction(async (tx) => {
      const placedBet = await tx.bet.create({
        data: {
          eventId: body.eventId,
          optionId: body.optionId,
          userId: user.id,
          amount: body.amount
        }
      });

      await walletLedger.applyTransaction({
        userId: user.id,
        amount: -body.amount,
        type: TransactionType.bet_deduction,
        referenceId: placedBet.id,
        idempotencyKey: body.idempotencyKey,
        metadata: { eventId: body.eventId, optionId: body.optionId }
      });

      return placedBet;
    });

    const pool = await app.prisma.bet.aggregate({
      where: { eventId: body.eventId },
      _sum: { amount: true }
    });

    app.io.to(`event:${body.eventId}`).emit('pool:update', {
      eventId: body.eventId,
      totalPool: Number(pool._sum.amount ?? 0)
    });
    app.io.to(`event:${body.eventId}`).emit('bet:placed', bet);

    return reply.code(201).send(bet);
  });

  app.get('/bets/history', { preHandler: [app.authenticate] }, async (request) => {
    const user = request.user as { id: string };
    return app.prisma.bet.findMany({
      where: { userId: user.id },
      orderBy: { placedAt: 'desc' },
      include: { event: true, option: true }
    });
  });
};

export default betRoutes;
