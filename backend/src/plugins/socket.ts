import fp from 'fastify-plugin';
import { Server } from 'socket.io';

declare module 'fastify' {
  interface FastifyInstance {
    io: Server;
  }
}

export default fp(async (app) => {
  const io = new Server(app.server, {
    cors: { origin: '*' }
  });

  io.on('connection', (socket) => {
    socket.on('event:subscribe', (eventId: string) => {
      socket.join(`event:${eventId}`);
    });
  });

  app.decorate('io', io);

  app.addHook('onClose', async () => {
    io.close();
  });
});
