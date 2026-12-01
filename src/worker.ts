import {buildContainer} from './config/container.js';
import {createScheduler} from './workers/index.js';

const container = buildContainer();
const scheduler = createScheduler(container);

scheduler.start().catch((err) => {
  console.error('Worker failed to start:', err);
  process.exit(1);
});
