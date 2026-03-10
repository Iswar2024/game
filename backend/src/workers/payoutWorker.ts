import { Worker } from 'bullmq';
import { PrismaClient, TransactionType } from '@prisma/client';
import { env } from '../config/env.js';
import { calculatePayout } from '../services/payout.js';
import { WalletLedgerService } from '../services/walletLedger.js';

const prisma = new PrismaClient();
const walletLedger = new WalletLedgerService(prisma);

export const payoutWorker = new Worker(
  'payouts',
  async (job) => {
    const { eventId } = job.data as { eventId: string };

    const event = await prisma.predictionEvent.findUnique({
      where: { id: eventId },
      include: { result: true }
    });
    if (!event?.result) return;

    const winningBets = await prisma.bet.findMany({ where: { eventId, optionId: event.result.winningOptionId } });

    for (const bet of winningBets) {
      const payout = calculatePayout({
        totalPool: Number(event.result.totalPool),
        winningPool: Number(event.result.winningPool),
        userWinningBet: Number(bet.amount),
        platformFeeBps: event.platformFeeBps
      });

      await walletLedger.applyTransaction({
        userId: bet.userId,
        amount: payout.grossPayout,
        type: TransactionType.payout_credit,
        idempotencyKey: `payout:${eventId}:${bet.id}`,
        referenceId: bet.id
      });
    }

    await prisma.predictionEvent.update({
      where: { id: eventId },
      data: { status: 'payout_completed', payoutCompletedAt: new Date() }
    });
  },
  { connection: { url: env.redisUrl } }
);
