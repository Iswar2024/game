export type PayoutInput = {
  totalPool: number;
  winningPool: number;
  userWinningBet: number;
  platformFeeBps: number;
};

export function calculatePayout(input: PayoutInput) {
  const feeAmount = (input.totalPool * input.platformFeeBps) / 10000;
  const distributable = input.totalPool - feeAmount;

  if (input.winningPool <= 0) {
    return { grossPayout: 0, feeAmount, distributable };
  }

  const shareRatio = input.userWinningBet / input.winningPool;
  const grossPayout = distributable * shareRatio;

  return {
    grossPayout,
    feeAmount,
    distributable,
    shareRatio
  };
}
