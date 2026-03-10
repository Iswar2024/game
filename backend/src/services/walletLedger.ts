import { PrismaClient, TransactionType } from '@prisma/client';

export class WalletLedgerService {
  constructor(private prisma: PrismaClient) {}

  async applyTransaction(input: {
    userId: string;
    amount: number;
    type: TransactionType;
    referenceId?: string;
    idempotencyKey: string;
    metadata?: Record<string, unknown>;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.walletTransaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey }
      });
      if (existing) return existing;

      const wallet = await tx.wallet.upsert({
        where: { userId: input.userId },
        update: {},
        create: { userId: input.userId }
      });

      const nextBalance = Number(wallet.available) + input.amount;
      if (nextBalance < 0) {
        throw new Error('Insufficient balance');
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { available: nextBalance }
      });

      return tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          amount: input.amount,
          balanceAfter: nextBalance,
          type: input.type,
          referenceId: input.referenceId,
          idempotencyKey: input.idempotencyKey,
          metadata: input.metadata
        }
      });
    });
  }
}
