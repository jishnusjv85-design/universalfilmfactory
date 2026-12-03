import app from './app.js';
import { config } from './config.js';
import { connectDB } from './db.js';

await connectDB();
const server = app.listen(config.port, () => {
  console.log(`UCF API listening on :${config.port} (payments: ${config.paymentMode})`);
});

const shutdown = (sig) => {
  console.log(`${sig} received, closing server`);
  server.close(() => process.exit(0));
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
