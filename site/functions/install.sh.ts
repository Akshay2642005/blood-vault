import { serveScript } from './_lib';

interface Env {
  ASSETS: {
    fetch(request: Request | string, init?: RequestInit): Promise<Response>;
  };
}

interface Context {
  request: Request;
  env: Env;
}

export async function onRequest(context: Context): Promise<Response> {
  return serveScript(context.request, context.env);
}
