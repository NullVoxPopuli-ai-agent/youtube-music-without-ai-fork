/**
 * The Cloudflare Worker of the app: the built files from `dist`, and the Zoundhub list.
 *
 * zoundhub.com sends no CORS headers, so the browser gets the list through this Worker,
 * as it does through the Vite proxy in development. Only the list goes through,
 * so this is not an open proxy.
 */
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const ZOUNDHUB_LIST = "/zoundhub/data/artists-all.json";

/**
 * The headers that let the browser ask "changed since?" with the ETag of its last download.
 */
const PASSED_HEADERS = ["if-none-match", "if-modified-since", "accept-encoding"];

async function zoundhubList(request: Request): Promise<Response> {
  const headers = new Headers();

  for (const name of PASSED_HEADERS) {
    const value = request.headers.get(name);

    if (value) headers.set(name, value);
  }

  const upstream = await fetch("https://zoundhub.com/data/artists-all.json", { headers });
  const response = new Response(upstream.body, upstream);

  response.headers.delete("set-cookie");

  return response;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === ZOUNDHUB_LIST) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed", { status: 405 });
      }

      return zoundhubList(request);
    }

    return env.ASSETS.fetch(request);
  },
};
