import { EventStatus, Prisma } from '@prisma/client';
import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const createEventSchema = z.object({
  title: z.string().min(5),
  description: z.string().optional(),
  slug: z.string().min(3),
  startsAt: z.string().datetime(),
  bettingClosesAt: z.string().datetime(),
  options: z.array(z.string().min(1)).min(2),
  platformFeeBps: z.number().int().min(0).max(1000).default(300)
});

const eventRoutes: FastifyPluginAsync = async (app) => {
  app.get('/events', async () => {
    return app.prisma.predictionEvent.findMany({
      where: { status: { in: [EventStatus.event_created, EventStatus.betting_open] } },
      include: { options: true }
    });
  });

  app.post('/events/create', { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = createEventSchema.parse(request.body);
    const user = request.user as { id: string };

    const event = await app.prisma.predictionEvent.create({
      data: {
        title: body.title,
        description: body.description,
        slug: body.slug,
        startsAt: new Date(body.startsAt),
        bettingClosesAt: new Date(body.bettingClosesAt),
        status: EventStatus.event_created,
        createdBy: user.id,
        platformFeeBps: body.platformFeeBps,
        options: {
          create: body.options.map((label, index) => ({ label, order: index + 1 }))
        }
      },
      include: { options: true }
    });

    app.io.emit('event:created', event);
    return reply.code(201).send(event);
  });

  app.post('/events/:eventId/status', { preHandler: [app.authenticate] }, async (request) => {
    const params = z.object({ eventId: z.string().uuid() }).parse(request.params);
    const body = z.object({ status: z.nativeEnum(EventStatus) }).parse(request.body);

    const event = await app.prisma.predictionEvent.update({
      where: { id: params.eventId },
      data: { status: body.status }
    });

    app.io.to(`event:${event.id}`).emit('event:status', { eventId: event.id, status: event.status });
    return event;
  });

  app.post('/events/:eventId/result', { preHandler: [app.authenticate] }, async (request) => {
    const params = z.object({ eventId: z.string().uuid() }).parse(request.params);
    const body = z.object({ winningOptionId: z.string().uuid() }).parse(request.body);
    const user = request.user as { id: string };

    const aggregates = await app.prisma.bet.groupBy({
      by: ['optionId'],
      where: { eventId: params.eventId },
      _sum: { amount: true }
    });

    const totalPool = aggregates.reduce((acc, row) => acc + Number(row._sum.amount ?? 0), 0);
    const winningPool = aggregates.find((x) => x.optionId === body.winningOptionId);

    const result = await app.prisma.$transaction(async (tx) => {
      const createdResult = await tx.eventResult.create({
        data: {
          eventId: params.eventId,
          winningOptionId: body.winningOptionId,
          totalPool,
          winningPool: Number(winningPool?._sum.amount ?? 0),
          feeAmount: new Prisma.Decimal((totalPool * 0.03).toFixed(6)),
          declaredBy: user.id
        }
      });

      await tx.predictionEvent.update({
        where: { id: params.eventId },
        data: { status: EventStatus.result_declared, resultDeclaredAt: new Date() }
      });

      return createdResult;
    });

    app.io.to(`event:${params.eventId}`).emit('event:result_declared', result);
    return result;
  });
};

export default eventRoutes;
