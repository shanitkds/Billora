import { exitOnStartupError, onShutdown } from './lib/lifecycle';
import { createServer } from 'node:http';
import { createGatewayApp } from './app';
import { env, logger } from './config';
import { attachSocketServer } from './socket/socket.server';

async function main(): Promise<void> {
  const httpServer = createServer(createGatewayApp());

  const sockets = attachSocketServer(httpServer, {
    corsOrigins: env.CORS_ORIGIN,
    redisUrl: env.REDIS_URL,
    jwtSecret: env.JWT_SECRET,
    logger,
  });

  httpServer.listen(env.GATEWAY_PORT, () => {
    logger.info(`API Gateway listening on :${env.GATEWAY_PORT}`);
    logger.info(`  /api/auth/*    -> ${env.AUTH_SERVICE_URL}`);
    logger.info(`  /api/billing/* -> ${env.BILLING_SERVICE_URL}`);
  });

  onShutdown(logger, async () => {
    await sockets.close(); // also closes the HTTP server
  });
}

main().catch(exitOnStartupError(logger));
