// Planner 2027 proxy Worker (Cloudflare). Paste into the Worker "Edit code" and Deploy.
// Key stays server-side here; the page no longer needs it.
const UPSTREAM = 'https://bansos.gratis/v1';
const KEY = 'sk-0zTBXuN8hdBnKniSLn3bwqHKivfB7g7KlKaHoqbGFEH3khaH';
const ORIGINS = ['https://unclexzerlo.github.io'];
const RETRIES = [1000, 2000, 4000, 8000];
function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const allow = ORIGINS.includes(origin) ? origin : ORIGINS[0];
    const cors = {
      'Access-Control-Allow-Origin': allow,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'authorization,content-type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const { pathname } = new URL(request.url);
    if (pathname === '/') return json({ ok: true, service: 'planner-proxy', upstream: UPSTREAM }, 200, cors);
    const path = pathname === '/models' ? '/models' : pathname === '/chat/completions' ? '/chat/completions' : null;
    if (!path) return json({ error: { message: 'not found' } }, 404, cors);
    const body = request.method === 'POST' ? await request.text() : null;
    for (let i = 0; i <= RETRIES.length; i++) {
      const res = await fetch(UPSTREAM + path, {
        method: request.method,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
        body: body || undefined
      });
      const text = await res.text();
      const busy = res.status === 503 && /LX-503-QUEUE|admission queue is full|service is busy/i.test(text);
      if (busy && i < RETRIES.length) { await new Promise(function (r) { setTimeout(r, RETRIES[i]); }); continue; }
      return new Response(text, { status: res.status, headers: { ...cors, 'Content-Type': 'application/json' } });
    }
    return json({ error: { message: 'upstream busy' } }, 503, cors);
  }
};
