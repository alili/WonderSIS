import { createApp } from './app.ts';
import type { AppEnv } from './lib/accountService.ts';

const app = createApp();

export default {
  fetch(request: Request, env: Env & AppEnv, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
