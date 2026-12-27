// Descargas con modales: se identifica, obedece robots.txt y espera entre peticiones a un mismo sitio.
export const AGENTE = 'BuscaMisaBot/1.0 (+https://antonio-guillen-peche.github.io/busca-misa/)';
const robots = new Map(), turno = new Map();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function pedir(url, { seg = 15, max = 3e6, tipo = /html|xml|text|json/ } = {}) {
  const r = await fetch(url, { headers: { 'user-agent': AGENTE, 'accept-language': 'es,ca;q=0.8,en;q=0.5' }, redirect: 'follow', signal: AbortSignal.timeout(seg * 1000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (!tipo.test(r.headers.get('content-type') || 'text')) throw new Error('no es texto');
  const b = new Uint8Array(await r.arrayBuffer());
  if (b.length > max) throw new Error('demasiado grande');
  const cs = (/charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') || '') || /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(b.slice(0, 3000))))?.[1] || 'utf-8';
  let t; try { t = new TextDecoder(cs).decode(b); } catch { t = new TextDecoder().decode(b); }
  return { url: r.url, texto: t };
}
export function reglas(txt) {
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
export async function educado(url, op = {}) {
  const u = new URL(url), o = u.origin, antes = turno.get(o) || Promise.resolve();
  let suelta;
  turno.set(o, new Promise((r) => { suelta = r; }));
  await antes;
  try {
    if (!robots.has(o)) {
      try { robots.set(o, reglas((await pedir(o + '/robots.txt', { seg: 10 })).texto)); } catch (e) { const no = /HTTP 5|timeout|abort/i.test(e.message); robots.set(o, no ? null : () => true); }
      await espera(300);
    }
    // Si no se puede leer su robots.txt no se entra, pero no es una negativa
    if (!robots.get(o)) throw new Error('sin respuesta');
    if (!robots.get(o)(u.pathname + u.search)) throw new Error('robots');
    return await pedir(url, op);
  } finally { setTimeout(suelta, op.pausa || 1000); }
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', ordm: 'º', ordf: 'ª', ndash: '-', mdash: '-', middot: '·', hellip: '…', laquo: '«', raquo: '»', bull: '•', rsquo: "'", lsquo: "'" };
export const entidades = (s) => s.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
export const lineas = (h) => entidades(h.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, '').replace(/<(br|\/?(p|div|li|ul|ol|tr|table|h\d|section|article|dt|dd|dl|header|footer|nav|main|aside|figure|blockquote|button|summary|details))\b[^>]*>/gi, '\n').replace(/<\/?(td|th)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')).split('\n').map((x) => x.replace(/[\s\u00a0\u200b]+/g, ' ').trim()).filter(Boolean);
export const enlaces = (h, base) => [...h.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi)].flatMap((m) => { try { return [{ u: new URL(entidades(m[1]), base).href, t: entidades(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() }]; } catch { return []; } });
export async function espejo(pais) {
  const l = [];
  for (let after = ''; ;) {
    const j = JSON.parse((await pedir(`https://ember-mass-times.dpgu.workers.dev/churches/index?country=${pais}&full=1&limit=1000${after && '&after=' + encodeURIComponent(after)}`, { seg: 60, max: 8e7 })).texto);
    l.push(...j.churches);
    if (!j.next) return l;
    after = j.next;
  }
}
