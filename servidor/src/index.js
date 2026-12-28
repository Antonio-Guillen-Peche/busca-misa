// Abre la web de una parroquia para la app Busca Misa y se la entrega tal cual. No guarda nada.
// No es un proxy abierto: solo abre la web que el directorio asigna a esa iglesia, o la guía de Madrid o de Toledo.
const AGENTE = 'BuscaMisaBot/1.0 (+https://antonio-guillen-peche.github.io/busca-misa/)';
const DIRECTORIO = 'https://ember-mass-times.dpgu.workers.dev/churches/';
const GUIAS = ['guiadiocesana.archimadrid.com', 'www.architoledo.org'];
const ORIGEN = /^(https:\/\/antonio-guillen-peche\.github\.io|http:\/\/localhost:\d+)$/;
const MAX = 3e6;
const sede = (u) => new URL(u).host.replace(/^www\./, '');

function reglas(txt) {
  const g = []; let act = null, nuevo = true;
  for (const l of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(l);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (nuevo || !act) { act = { ag: [], r: [] }; g.push(act); nuevo = false; } act.ag.push(v.toLowerCase()); } else if (act) { act.r.push([k === 'allow', v]); nuevo = true; }
  }
  const mio = g.filter((x) => x.ag.some((a) => a && a !== '*' && 'buscamisabot'.includes(a)));
  const l = (mio.length ? mio : g.filter((x) => x.ag.includes('*'))).flatMap((x) => x.r).filter((x) => x[1]);
  return (ruta) => {
    let mejor = [true, ''];
    for (const [si, p] of l) {
      const re = new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'));
      if (re.test(ruta) && (p.length > mejor[1].length || (p.length === mejor[1].length && si))) mejor = [si, p];
    }
    return mejor[0];
  };
}

const abrir = (u, seg, cf) => fetch(u, { headers: { 'user-agent': AGENTE, 'accept-language': 'es,ca;q=0.8,en;q=0.5' }, redirect: 'follow', signal: AbortSignal.timeout(seg * 1000), cf });

async function permitido(u) {
  let r;
  try { r = await abrir(u.origin + '/robots.txt', 6, { cacheTtl: 86400, cacheEverything: true }); } catch { return false; }
  if (r.status >= 500) return false;
  if (!r.ok || /html/i.test(r.headers.get('content-type') || '')) return true;
  return reglas((await r.text()).slice(0, 1e5))(u.pathname + u.search);
}

export default {
  async fetch(q) {
    const origen = q.headers.get('origin') || '', cab = { 'access-control-allow-origin': ORIGEN.test(origen) ? origen : 'https://antonio-guillen-peche.github.io', vary: 'Origin', 'x-content-type-options': 'nosniff', 'access-control-expose-headers': 'x-tipo, x-direccion' };
    const di = (n, t) => new Response(t, { status: n, headers: { ...cab, 'content-type': 'text/plain; charset=utf-8' } });
    if (q.method !== 'GET') return di(405, 'solo GET');
    const p = new URL(q.url).searchParams;
    if (!p.get('u')) return di(200, 'Lector de Busca Misa en marcha');
    if (!ORIGEN.test(origen)) return di(403, 'solo para Busca Misa');
    let u;
    try { u = new URL(p.get('u')); } catch { return di(400, 'dirección mala'); }
    if (!/^https?:$/.test(u.protocol) || u.port || u.username) return di(400, 'dirección mala');
    try {
      if (!GUIAS.includes(u.host)) {
        const id = p.get('id') || '';
        if (!/^[\w.-]{1,150}$/.test(id)) return di(400, 'falta la iglesia');
        const c = await (await abrir(DIRECTORIO + id, 8, { cacheTtl: 86400, cacheEverything: true })).json();
        const suya = c.links?.find((x) => x.kind === 'website')?.url;
        if (!suya || sede(/^https?:/i.test(suya) ? suya : 'https://' + suya) !== sede(u)) return di(403, 'no es la web de esa iglesia');
      }
      if (!(await permitido(u))) return di(451, 'la web no lo permite');
      const r = await abrir(u.href, 15), tipo = r.headers.get('content-type') || '';
      if (!r.ok) return di(502, 'la web responde ' + r.status);
      if (!/html|text|xml/i.test(tipo) || +r.headers.get('content-length') > MAX) return di(415, 'no es una página');
      return new Response(r.body, { headers: { ...cab, 'content-type': 'text/plain', 'x-tipo': tipo.slice(0, 100), 'x-direccion': r.url.slice(0, 500) } });
    } catch { return di(504, 'la web no contesta'); }
  },
};
