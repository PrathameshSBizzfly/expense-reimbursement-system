import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { processOutbox, startOutboxWorker, stopOutboxWorker } from './services/email/outbox.service.js';
import { verifyEmailConnection } from './services/email/transport.js';

async function start() {
  await prisma.$connect();
  const server = app.listen(env.port, () => {
    console.log(`API server running at http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // Email: report the SMTP status once, then deliver/retry queued emails in the background.
  verifyEmailConnection().then((status) => {
    console.log(`[email] ${status.ok ? 'SMTP connection OK' : `SMTP not ready: ${status.message}`}`);
  });
  startOutboxWorker();
  processOutbox().catch((error) => console.error('[email] worker error:', error.message));

  const shutdown = async () => {
    stopOutboxWorker();
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
