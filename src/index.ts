import {buildServer} from './api/server.js';
import {env} from './config/env.js';

async function main(): Promise<void> {
  const server = await buildServer();
  try {
    await server.listen({port: env.PORT, host: '0.0.0.0'});
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

void main();
