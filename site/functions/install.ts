import { serveInstallPage, serveScript, wantsHtml } from './_lib';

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
  if (wantsHtml(context.request)) {
    return serveInstallPage(context.request, context.env);
  }
  return serveScript(context.request, context.env);
}

export const fetch = serveInstallPage;
