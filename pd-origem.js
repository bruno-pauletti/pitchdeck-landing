/* pd-origem.js — origem da visita (1º toque) + Vercel Web Analytics. 04/12/2026.
 *
 * O que faz, em todas as páginas do pitchdeck.com.br (e em /nota e /calculadora-de-valuation):
 *  1. No 1º acesso, guarda no localStorage DESTE navegador de onde a visita veio:
 *     utm_source/utm_medium/utm_campaign/utm_content, ?ref= e o hostname do referrer.
 *     Vale 90 dias (1º toque: visitas seguintes não sobrescrevem).
 *  2. Anexa essa origem a todo link para o WhatsApp do agente (wa.me/552131960982) e a todo
 *     link curto /w/<ref>, dentro do REF:  [REF: site-hero]  →  [REF: site-hero~google]
 *     Com peça:  [REF: site-hero~linkedin.li-capa-o-que-faz]
 *  3. Carrega o Vercel Web Analytics (sem cookie).
 *
 * Não guarda nem envia dado pessoal: nada de IP, e-mail, nome, identificador de pessoa ou de
 * dispositivo; do referrer fica só o hostname. Sem cookie, sem terceiro. O visitante vê o
 * código no texto da mensagem antes de enviar.
 *
 * Uso: <script src="/pd-origem.js" defer></script>. O site-chrome.js já carrega este arquivo.
 * API: window.PDOrigem.token() → "google" | "linkedin.li-capa" | ""   (para formulários)
 */
(function (root) {
  'use strict';

  var CHAVE = 'pd_origem_v1';
  var DIAS = 90;
  var NUMERO = '552131960982';
  var HOSTS_DA_CASA = /(^|\.)pitchdeck\.com\.br$|(^|\.)pitchdeck-v2-free-production\.up\.railway\.app$/;

  function limpo(s, n) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, n || 32);
  }

  // hostname do referrer → fonte. A ordem importa: os específicos vêm antes de google./bing.
  var REGRAS_HOST = [
    [/(^|\.)(gemini|bard)\.google\.com$/, 'gemini'],
    [/(^|\.)mail\.google\.com$/, 'email'],
    [/(^|\.)(outlook\.(live|office|office365)\.com|mail\.yahoo\.com|mail\.proton\.me|webmail\..+)$/, 'email'],
    [/(^|\.)(chatgpt\.com|openai\.com)$/, 'chatgpt'],
    [/(^|\.)perplexity\.ai$/, 'perplexity'],
    [/(^|\.)claude\.ai$/, 'claude'],
    [/(^|\.)(copilot\.microsoft\.com|copilot\.com)$/, 'copilot'],
    [/(^|\.)(deepseek\.com)$/, 'deepseek'],
    [/(^|\.)(grok\.com|x\.ai)$/, 'grok'],
    [/(^|\.)meta\.ai$/, 'meta-ai'],
    [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
    [/(^|\.)instagram\.com$/, 'instagram'],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'facebook'],
    [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
    [/(^|\.)google\.[a-z.]{2,6}$/, 'google'],
    [/(^|\.)bing\.com$/, 'bing']
  ];

  function fonteDoHost(host) {
    host = String(host || '').toLowerCase().replace(/^www\./, '');
    if (!host) return 'direto';
    for (var i = 0; i < REGRAS_HOST.length; i++) if (REGRAS_HOST[i][0].test(host)) return REGRAS_HOST[i][1];
    return 'outro';
  }

  // utm_source escrito de vários jeitos → a mesma fonte
  var APELIDOS = {
    'ig': 'instagram', 'insta': 'instagram', 'li': 'linkedin', 'lnkd': 'linkedin', 'fb': 'facebook',
    'meta': 'facebook', 'yt': 'youtube', 'e-mail': 'email', 'mail': 'email', 'newsletter': 'email',
    'gmail': 'email', 'resend': 'email', 'chatgpt-com': 'chatgpt', 'openai': 'chatgpt',
    'perplexity-ai': 'perplexity', 'gads': 'google', 'adwords': 'google', 'googleads': 'google',
    'google-ads': 'google'
  };
  var MEIO_PAGO = /^(cpc|ppc|paid|paidsocial|paid-social|ads|display|cpm)$/;

  function hostDe(url) {
    try { return new URL(url).hostname.toLowerCase(); } catch (e) { return ''; }
  }

  /* Lê a origem da 1ª página: busca (location.search), referrer e hostname da própria página.
   * Devolve {f: fonte, p: peça, m: meio, c: campanha}. Puro: não toca em window. */
  function capturar(busca, referrer, hostProprio) {
    var qs = new URLSearchParams(busca || '');
    var hostRef = hostDe(referrer).replace(/^www\./, '');
    var interno = !!hostRef && (hostRef === String(hostProprio || '').replace(/^www\./, '') || HOSTS_DA_CASA.test(hostRef));
    var o = { f: '', p: '', m: '', c: '' };
    if (interno) { o.f = 'direto'; return o; }   // navegação dentro do site não é origem (nem o ?ref= interno)

    var src = limpo(qs.get('utm_source'), 24), meio = limpo(qs.get('utm_medium'), 16);
    var pago = MEIO_PAGO.test(meio) || !!qs.get('gclid') || !!qs.get('msclkid');
    o.m = meio;
    o.c = limpo(qs.get('utm_campaign'), 32);
    // peça: o ?ref= (slug completo <canal>-<peça>) tem precedência; depois utm_content e utm_campaign
    o.p = limpo(qs.get('ref'), 32) || limpo(qs.get('utm_content'), 32) || o.c;

    if (src) o.f = APELIDOS[src] || src;
    else if (meio === 'email' || meio === 'newsletter') o.f = 'email';
    else if (pago && !hostRef) o.f = qs.get('msclkid') ? 'bing' : 'google';
    else o.f = fonteDoHost(hostRef);

    if (o.f === 'outro' && hostRef && !o.p) o.p = limpo(hostRef.split('.').slice(-3).join('-'), 32);
    if (pago && !/-ads$/.test(o.f)) o.f = (o.f === 'direto' || o.f === 'outro' ? 'pago' : o.f) + '-ads';
    return o;
  }

  function tokenDe(o) {
    if (!o || !o.f) return '';
    return o.p ? o.f + '.' + o.p : o.f;
  }

  var REF_RE = /\[\s*REF\s*:?\s*([A-Za-z0-9_-]+)(?:\s*~[^\]]*)?\s*\]/i;

  /* Devolve o href com a origem anexada, ou o mesmo href se não for link do agente. Puro. */
  function decorarHref(href, token, base) {
    if (!href || !token) return href;
    var u;
    var baseHost = '';
    try { u = new URL(href, base || 'https://pitchdeck.com.br/'); baseHost = new URL(base || 'https://pitchdeck.com.br/').hostname; } catch (e) { return href; }
    var host = u.hostname.toLowerCase();

    // link curto /w/<ref> (o servidor monta o wa.me): a origem vai no parâmetro s
    if (/^\/w(\/|$)/.test(u.pathname) && (HOSTS_DA_CASA.test(host) || host === baseHost)) {
      u.searchParams.set('s', token);
      return /^https?:/i.test(href) ? u.toString() : u.pathname + u.search + u.hash;
    }

    var ehWa = (host === 'wa.me' && u.pathname.replace(/\D/g, '') === NUMERO) ||
      ((host === 'api.whatsapp.com' || host === 'web.whatsapp.com') && (u.searchParams.get('phone') || '').replace(/\D/g, '') === NUMERO);
    if (!ehWa) return href;

    var texto = u.searchParams.get('text') || '';
    var m = REF_RE.exec(texto);
    if (m) texto = texto.replace(REF_RE, '[REF: ' + m[1] + '~' + token + ']');
    else texto = '[REF: site-link~' + token + '] ' + (texto || 'Oi!');
    return 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(texto);
  }

  var api = { capturar: capturar, tokenDe: tokenDe, decorarHref: decorarHref, fonteDoHost: fonteDoHost, limpo: limpo };

  // ---- Node (testes): exporta as funções puras e para aqui ----
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (!root || !root.document || root.PDOrigem) return;

  var doc = root.document, loc = root.location;

  function ler() {
    try {
      var o = JSON.parse(root.localStorage.getItem(CHAVE) || 'null');
      if (o && o.f && o.t && (Date.now() - o.t) < DIAS * 86400000) return o;
    } catch (e) {}
    return null;
  }

  var origem = ler();
  if (!origem) {
    origem = capturar(loc.search, doc.referrer, loc.hostname);
    origem.t = Date.now();
    try { root.localStorage.setItem(CHAVE, JSON.stringify(origem)); } catch (e) {}
  }
  var TOKEN = tokenDe(origem);

  function decorarLink(a) {
    if (!a || !a.getAttribute) return;
    var h = a.getAttribute('href');
    if (!h || (h.indexOf('wa.me') < 0 && h.indexOf('whatsapp.com') < 0 && h.indexOf('/w/') < 0 && !/\/w$/.test(h))) return;
    var novo = decorarHref(h, TOKEN, loc.href);
    if (novo && novo !== h) a.setAttribute('href', novo);
  }
  function decorarTodos() {
    try { [].forEach.call(doc.querySelectorAll('a[href]'), decorarLink); } catch (e) {}
  }
  // no clique (pega também os links criados depois: header, cards do Airtable, botões da /nota)
  function noClique(ev) {
    var el = ev.target;
    while (el && el !== doc && !(el.tagName === 'A' && el.getAttribute && el.getAttribute('href'))) el = el.parentNode;
    if (el && el !== doc) decorarLink(el);
  }
  ['pointerdown', 'mousedown', 'touchstart', 'click', 'auxclick', 'contextmenu', 'keydown'].forEach(function (t) {
    doc.addEventListener(t, noClique, true);
  });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', decorarTodos);
  else decorarTodos();
  root.addEventListener('load', decorarTodos);

  api.token = function () { return TOKEN; };
  api.dados = function () { return { fonte: origem.f, peca: origem.p || '', meio: origem.m || '', campanha: origem.c || '' }; };
  root.PDOrigem = api;

  // ---- Vercel Web Analytics (sem cookie). Só onde a Vercel serve /_vercel/insights ----
  if (/(^|\.)pitchdeck\.com\.br$|\.vercel\.app$/.test(loc.hostname) && !root.__pdVA) {
    root.__pdVA = true;
    root.va = root.va || function () { (root.vaq = root.vaq || []).push(arguments); };
    var s = doc.createElement('script');
    s.defer = true; s.src = '/_vercel/insights/script.js';
    (doc.head || doc.documentElement).appendChild(s);
  }
})(typeof window !== 'undefined' ? window : null);
