import { FastifyInstance } from 'fastify';

export function startEventLifecycleCron(app: FastifyInstance) {
  setInterval(async () => {
    await app.prisma.predictionEvent.updateMany({
      where: { status: 'event_created', startsAt: { lte: new Date() } },
      data: { status: 'betting_open' }
    });

    await app.prisma.predictionEvent.updateMany({
      where: { status: 'betting_open', bettingClosesAt: { lte: new Date() } },
      data: { status: 'betting_closed' }
    });
  }, 10_000);
}
