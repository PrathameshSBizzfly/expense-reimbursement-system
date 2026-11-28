import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

async function start() {
  await prisma.$connect();
  const server = app.listen(env.port, () => {
    console.log(`API server running at http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async () => {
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
