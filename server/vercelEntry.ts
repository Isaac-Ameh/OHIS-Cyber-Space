import { createExpressApp } from './createExpressApp.ts';

export const config = {
  maxDuration: 30,
};

const app = createExpressApp();

export default app;
