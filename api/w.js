// /w/<ref> — link curto e estável para o WhatsApp do PitchDeck (Ata 129, 26/11/2026).
// Instagram, LinkedIn e e-mail recodificam URLs já codificadas; aqui o servidor monta o wa.me
// e codifica o texto UMA vez. Só o slug entra na URL; o texto é fixo.
//   /w/ig-bio-s1  →  https://wa.me/552131960982?text=[REF: ig-bio-s1] Oi! Quero a nota grátis do meu pitch deck.
// 04/12/2026: ?s=<origem> (posto pelo pd-origem.js nos botões do site) vai junto no REF:
//   /w/home-hero?s=google  →  [REF: home-hero~google] Oi! …
// 10/12/2026: contador AGREGADO de cliques. Antes do 302, avisa o motor (pitchdeck-wa-test) com ref, s e
// "robo" (robô de segurança de e-mail ou pré-visualização de link, decidido aqui pelo user-agent e pelo
// método HEAD; o user-agent NÃO é enviado nem guardado). Sem IP, sem identificador: "o link identifica só a
// campanha" (Política v1.2). Espera no máximo 700 ms; se o motor falhar ou não houver variáveis, o
// redirect sai igual. Variáveis no Vercel: PITCHDECK_CLIQUE_URL e PITCHDECK_CLIQUE_TOKEN.
// Node serverless (CommonJS), sem dependências.

const NUMERO = '552131960982';
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const ORIGEM_RE = /^[a-z0-9][a-z0-9_-]{0,23}(\.[a-z0-9][a-z0-9_-]{0,31})?$/;
const ROBO_RE = /bot|crawl|spider|slurp|preview|scan|safelinks|proofpoint|mimecast|barracuda|forcepoint|symantec|trendmicro|sophos|cisco|ironport|fireeye|python|curl|wget|java\/|okhttp|go-http|headless|phantom|facebookexternalhit|whatsapp|telegram|slack|discord|skype|linkedin|outlook-ios-link|google-inspection|apis-google|feedfetcher/i;
const ESPERA_MS = 700;

function ehRobo(req) {
  const ua = String((req.headers && req.headers['user-agent']) || '');
  return req.method === 'HEAD' || ua.length < 10 || ROBO_RE.test(ua);
}

async function avisarMotor(ref, s, robo) {
  const url = process.env.PITCHDECK_CLIQUE_URL;
  const token = process.env.PITCHDECK_CLIQUE_TOKEN;
  if (!url || !token || typeof fetch !== 'function') return;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ESPERA_MS);
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Clique-Token': token },
      body: JSON.stringify({ ref, s, robo }),
      signal: ctrl.signal,
    });
  } catch (_) {
    // motor fora ou lento: o clique se perde, o founder não
  } finally {
    clearTimeout(t);
  }
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const bruto = String(q.ref || '').trim().toLowerCase();
  const ref = SLUG_RE.test(bruto) ? bruto : 'site-w';
  const s = String(q.s || '').trim().toLowerCase();
  const sOk = ORIGEM_RE.test(s) ? s : '';
  const origem = sOk ? `~${sOk}` : '';
  const texto = `[REF: ${ref}${origem}] Oi! Quero a nota grátis do meu pitch deck.`;
  const destino = `https://wa.me/${NUMERO}?text=${encodeURIComponent(texto)}`;
  await avisarMotor(ref, sOk, ehRobo(req));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.statusCode = 302;
  res.setHeader('Location', destino);
  res.end('');
};

module.exports.ehRobo = ehRobo;
