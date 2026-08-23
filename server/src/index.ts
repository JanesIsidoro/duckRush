import { createServer } from 'node:http';
import { createHttpApp } from './httpApp';
import { attachWebSocketServer } from './wsServer';
import { logger } from './logger';

const PORT = Number(process.env.PORT) || 8080;

const app = createHttpApp();
const httpServer = createServer(app);
attachWebSocketServer(httpServer);

httpServer.listen(PORT, () => {
  logger.info(`duck-rush server listening on :${PORT} (ws path: /ws)`);
});
