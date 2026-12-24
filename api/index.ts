import { createExpressApp } from '../server/createExpressApp.js';

export const config = {
  maxDuration: 30,
};

const app = createExpressApp();

export default app;

