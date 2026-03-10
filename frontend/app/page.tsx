'use client';

import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

type PoolUpdate = { eventId: string; totalPool: number };

export default function Home() {
  const [updates, setUpdates] = useState<PoolUpdate[]>([]);

  useEffect(() => {
    const socket = io(process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000');
    socket.emit('event:subscribe', 'demo-event');

    socket.on('pool:update', (update: PoolUpdate) => {
      setUpdates((prev) => [update, ...prev].slice(0, 10));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <main style={{ padding: 24 }}>
      <h1>PredictPool Live Feed</h1>
      <ul>
        {updates.map((item, idx) => (
          <li key={`${item.eventId}-${idx}`}>
            Event {item.eventId}: Pool {item.totalPool}
          </li>
        ))}
      </ul>
    </main>
  );
}
