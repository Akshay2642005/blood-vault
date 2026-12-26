interface Env {
  ASSETS: {
    fetch(request: Request | string, init?: RequestInit): Promise<Response>;
  };
}

interface Context {
  request: Request;
  env: Env;
}

function textHeaders(contentType: string, cache = 'public, max-age=60'): HeadersInit {
  return {
    'Content-Type': contentType,
    'Cache-Control': cache,
    Vary: 'Accept',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
}

export function wantsHtml(request: Request): boolean {
  const accept = (request.headers.get('accept') ?? '').toLowerCase();
  return accept.includes('text/html') || accept.includes('application/xhtml+xml');
}

export async function serveScript(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed\n', {
      status: 405,
      headers: { ...textHeaders('text/plain; charset=utf-8', 'private, no-store'), Allow: 'GET, HEAD' },
    });
  }

  let assetUrl: URL;
  try {
    assetUrl = new URL('/install.sh', request.url);
  } catch {
    assetUrl = new URL('https://blood-vault.pages.dev/install.sh');
  }

  const fetched = await env.ASSETS.fetch(
    new Request(assetUrl.toString(), { method: 'GET', headers: { Accept: 'text/plain' } }),
  );

  if (!fetched.ok) {
    return new Response('install.sh is temporarily unavailable\n', {
      status: 502,
      headers: textHeaders('text/plain; charset=utf-8', 'private, no-store'),
    });
  }

  const script = await fetched.text();
  return new Response(request.method === 'HEAD' ? null : script, {
    status: 200,
    headers: textHeaders('text/plain; charset=utf-8', 'private, no-store'),
  });
}

export async function serveInstallPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed\n', {
      status: 405,
      headers: { ...textHeaders('text/plain; charset=utf-8', 'private, no-store'), Allow: 'GET, HEAD' },
    });
  }

  let assetUrl: URL;
  try {
    assetUrl = new URL('/install/', request.url);
  } catch {
    assetUrl = new URL('https://blood-vault.pages.dev/install/');
  }

  const fetched = await env.ASSETS.fetch(
    new Request(assetUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'text/html' },
    }),
  );

  if (!fetched.ok) {
    return new Response('Install page is temporarily unavailable\n', {
      status: 502,
      headers: textHeaders('text/plain; charset=utf-8', 'private, no-store'),
    });
  }

  const html = await fetched.arrayBuffer();
  return new Response(request.method === 'HEAD' ? null : html, {
    status: 200,
    headers: textHeaders('text/html; charset=utf-8', 'private, no-store'),
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/install.sh' || url.pathname === '/install') {
      if (url.pathname === '/install' && wantsHtml(request)) {
        return serveInstallPage(request, env);
      }
      return serveScript(request, env);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies { fetch: (request: Request, env: Env) => Promise<Response> };

export async function onRequest(context: Context): Promise<Response> {
  return serveInstallPage(context.request, context.env);
}
