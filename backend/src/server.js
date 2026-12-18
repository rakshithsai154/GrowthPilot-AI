import { env } from './config/env.js';
import { closeDb } from './config/db.js';
import { runMigrations } from './db/migrate.js';
import { ensureInfluencersSeeded } from './db/seeds/seedRunner.js';
import { createApp } from './app.js';

function startServer() {
  const db = runMigrations();
  ensureInfluencersSeeded(db);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`GrowthPilot AI backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
