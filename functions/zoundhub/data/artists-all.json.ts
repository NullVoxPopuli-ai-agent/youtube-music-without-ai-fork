/**
 * The Zoundhub list, through this site: `/zoundhub/data/artists-all.json`.
 *
 * zoundhub.com sends no CORS headers, so the browser gets the list through this
 * Pages Function, as it does through the Vite proxy in development.
 * Only this one path runs code. Every other request is a static file.
 */

/**
 * The headers that let the browser ask "changed since?" with the ETag of its last download.
 */
const PASSED_HEADERS = ["if-none-match", "if-modified-since", "accept-encoding"];

export async function onRequestGet({ request }: { request: Request }): Promise<Response> {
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
