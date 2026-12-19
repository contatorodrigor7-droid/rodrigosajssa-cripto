'use strict';
/* ===== Ticker Tape de Cotações — componente independente e reutilizável =====
   Uso:  TickerTape.mount(elementoPai, { antesDe: '#view' })
   Dados reais: cada ativo pode receber valores por TickerTape.update(id, { price, prev, open, high, low, time })
   (ponto de integração para APIs e WebSocket). Sem integração, os ativos marcados "demo" usam dados SIMULADOS
   e aparecem identificados como demonstrativos. Dólar e Sorgo usam os valores coletados em cotacoes.js (quando carregado). */
const TickerTape = (function () {
  const LS = 'gmx_ticker_v1', LSA = 'gmx_ticker_alertas_v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sg = (v, d) => (v > 0 ? '+' : v < 0 ? '-' : '') + fmt(Math.abs(v), d);
  const cls = v => (Math.abs(v) < 1e-9 ? 'tkr-z' : v > 0 ? 'tkr-u' : 'tkr-d');
  const hh = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  /* ---------- catálogo ---------- */
  const DEMO = 'Dados demonstrativos (simulados), sem fonte externa';
  const CAT = [
    { id: 'usd', nome: 'Dólar', full: 'Dólar Comercial (USD/BRL)', un: 'USD/BRL', dec: 4, price: 5.7407, prev: 5.7344, ic: 'usd', cor: '#2563EB', demo: 1 },
    { id: 'eur', nome: 'Euro', full: 'Euro (EUR/BRL)', un: 'EUR/BRL', dec: 4, price: 6.214, prev: 6.199, ic: 'eur', cor: '#4F46E5', demo: 1 },
    { id: 'soja', nome: 'Soja CBOT', full: 'Soja — CBOT (Chicago)', un: '¢/bu', dec: 2, price: 1238.25, prev: 1248.75, ic: 'soja', cor: '#15803D', venc: 'Jan/2027', demo: 1 },
    { id: 'milho', nome: 'Milho CBOT', full: 'Milho — CBOT (Chicago)', un: '¢/bu', dec: 2, price: 446.47, prev: 443.97, ic: 'milho', cor: '#CA8A04', venc: 'Mar/2027', demo: 1 },
    { id: 'trigo', nome: 'Trigo CBOT', full: 'Trigo — CBOT (Chicago)', un: '¢/bu', dec: 2, price: 548.75, prev: 551.25, ic: 'trigo', cor: '#B45309', venc: 'Mar/2027', demo: 1 },
    { id: 'farelo', nome: 'Farelo de Soja', full: 'Farelo de Soja — CBOT', un: 'US$/st', dec: 2, price: 304.8, prev: 302.1, ic: 'graos', cor: '#65A30D', venc: 'Jan/2027', demo: 1 },
    { id: 'oleo', nome: 'Óleo de Soja', full: 'Óleo de Soja — CBOT', un: '¢/lb', dec: 2, price: 43.62, prev: 43.95, ic: 'gota', cor: '#D97706', venc: 'Jan/2027', demo: 1 },
    { id: 'cafe', nome: 'Café Arábica', full: 'Café Arábica — ICE', un: '¢/lb', dec: 2, price: 308.4, prev: 304.15, ic: 'cafe', cor: '#78350F', venc: 'Mar/2027', demo: 1 },
    { id: 'algodao', nome: 'Algodão', full: 'Algodão — ICE', un: '¢/lb', dec: 2, price: 66.85, prev: 66.85, ic: 'algodao', cor: '#0891B2', venc: 'Mar/2027', demo: 1 },
    { id: 'boi', nome: 'Boi Gordo', full: 'Boi Gordo — B3', un: 'R$/@', dec: 2, price: 311.5, prev: 309.8, ic: 'boi', cor: '#92400E', venc: 'Jan/2027', demo: 1 },
    { id: 'wti', nome: 'Petróleo WTI', full: 'Petróleo WTI — NYMEX', un: 'US$/bbl', dec: 2, price: 61.72, prev: 62.34, ic: 'gota', cor: '#374151', venc: 'Jan/2027', demo: 1 },
    { id: 'milhob3', nome: 'Milho B3', full: 'Milho — B3', un: 'R$/sc', dec: 2, price: 70.85, prev: 70.2, ic: 'milho', cor: '#CA8A04', venc: 'Jan/2027', demo: 1 },
    { id: 'sojacepea', nome: 'Soja CEPEA', full: 'Soja — indicador CEPEA/ESALQ', un: 'R$/sc', dec: 2, price: 128.4, prev: 128.75, ic: 'soja', cor: '#15803D', demo: 1 },
    { id: 'milhocepea', nome: 'Milho CEPEA', full: 'Milho — indicador CEPEA/ESALQ', un: 'R$/sc', dec: 2, price: 68.95, prev: 68.6, ic: 'milho', cor: '#CA8A04', demo: 1 },
    { id: 'sorgo', nome: 'Sorgo Nacional', full: 'Sorgo — mercado físico (Luís Eduardo Magalhães/BA)', un: 'R$/sc', dec: 2, price: 50, prev: 50, ic: 'sorgo', cor: '#C2410C', demo: 1 }
  ];
  /* valores reais coletados (cotacoes.js), quando disponíveis */
  function aplicaReais() {
    if (typeof COT === 'undefined' || !Array.isArray(COT)) return;
    const mapa = { usd: 'usd', sorgo: 'sorgo' };
    CAT.forEach(a => {
      const c = COT.find(x => x.k === mapa[a.id]); if (!c || !c.v || c.v.length < 2) return;
      a.demo = 0; a.serie = c.v.slice(); a.datas = (typeof COT_DATAS !== 'undefined' ? COT_DATAS : []).slice();
      a.price = c.v[c.v.length - 1]; a.prev = c.v[c.v.length - 2]; a.dec = c.dec;
      a.fonte = c.fonte; a.url = c.url; a.coleta = typeof COT_COLETA !== 'undefined' ? COT_COLETA : '';
    });
  }

  /* ---------- séries simuladas (determinísticas) ---------- */
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  function gera(a, n, tag) { // n pontos terminando no preço atual
    const r = rng(hash(a.id + tag)), vol = Math.max(Math.abs(a.price - a.prev) / a.price, 0.004) * 0.9; const out = [a.price];
    for (let i = 1; i < n; i++) out.unshift(out[0] * (1 + (r() - 0.5) * 2 * vol));
    return out;
  }
  const PER = { '1D': { n: 48, rot: i => 'h-' + (47 - i) * 30 + ' min' }, '7D': { n: 56, rot: i => 'p. ' + (55 - i) }, '30D': { n: 30, rot: i => 'dia -' + (29 - i) }, '90D': { n: 90, rot: i => 'dia -' + (89 - i) }, '1A': { n: 52, rot: i => 'sem. -' + (51 - i) } };
  function serie(a, per) { // {cur:[...], ant:[...]|null, lab:[...]}
    if (!a.demo) {
      if (per !== '7D') return null;
      const s = a.serie.slice(-7), d = (a.datas || []).slice(-7); return { cur: s, ant: null, lab: s.map((_, i) => d[i] || ('p. ' + (i + 1))) };
    }
    const P = PER[per], all = gera(a, P.n * 2, per);
    return { cur: all.slice(P.n), ant: all.slice(0, P.n), lab: all.slice(P.n).map((_, i) => P.rot(i)) };
  }

  /* ---------- estado ---------- */
  const ST = { prefs: null, root: null, assets: {}, hover: false, drawer: null, per: '30D', timer: null, mount: null };
  function defPrefs() { return { ordem: CAT.map(a => a.id), vis: CAT.map(a => a.id), vel: 45, pausa: false, abs: true, pct: true, on: true }; }
  function loadPrefs() {
    let p = null; try { p = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { p = null; }
    const d = defPrefs(); if (!p || typeof p !== 'object') return d;
    const ids = CAT.map(a => a.id); const ordem = (Array.isArray(p.ordem) ? p.ordem : []).filter(i => ids.includes(i)); ids.forEach(i => { if (!ordem.includes(i)) ordem.push(i); });
    return { ordem, vis: (Array.isArray(p.vis) ? p.vis : d.vis).filter(i => ids.includes(i)), vel: Math.min(120, Math.max(15, +p.vel || 45)), pausa: !!p.pausa, abs: p.abs !== false, pct: p.pct !== false, on: p.on !== false };
  }
  function savePrefs() { try { localStorage.setItem(LS, JSON.stringify(ST.prefs)); } catch (e) { /* ignora */ } }
  function loadAl() { try { const a = JSON.parse(localStorage.getItem(LSA) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveAl(a) { try { localStorage.setItem(LSA, JSON.stringify(a)); } catch (e) { /* ignora */ } }

  function iniciaAtivos() {
    aplicaReais();
    CAT.forEach(a => {
      const r = rng(hash(a.id + 'sess'));
      ST.assets[a.id] = Object.assign({}, a, { open: a.demo ? a.prev * (1 + (r() - 0.5) * 0.004) : null, high: a.demo ? Math.max(a.price, a.prev) * (1 + r() * 0.003) : null, low: a.demo ? Math.min(a.price, a.prev) * (1 - r() * 0.003) : null, time: a.demo ? hh() : (a.coleta || '') });
    });
  }

  /* ---------- ícones ---------- */
  function icone(ic, cor, tam) {
    const g = {
      usd: '<text x="12" y="16.4" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="Inter,Roboto,Arial">$</text>',
      eur: '<text x="12" y="16.4" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="Inter,Roboto,Arial">€</text>',
      soja: '<ellipse cx="9.2" cy="12" rx="3" ry="4.2" fill="#fff"/><ellipse cx="14.8" cy="12" rx="3" ry="4.2" fill="#fff" opacity=".8"/>',
      milho: '<ellipse cx="12" cy="11.5" rx="3.2" ry="6" fill="#fff"/><path d="M12 19c-3-1-5-3-5-6M12 19c3-1 5-3 5-6" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
      trigo: '<path d="M12 19V8" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="9.6" cy="10" rx="1.6" ry="2.6" fill="#fff" transform="rotate(-25 9.6 10)"/><ellipse cx="14.4" cy="10" rx="1.6" ry="2.6" fill="#fff" transform="rotate(25 14.4 10)"/><ellipse cx="9.8" cy="14" rx="1.5" ry="2.4" fill="#fff" transform="rotate(-25 9.8 14)"/><ellipse cx="14.2" cy="14" rx="1.5" ry="2.4" fill="#fff" transform="rotate(25 14.2 14)"/>',
      graos: '<circle cx="9" cy="14" r="2.6" fill="#fff"/><circle cx="15" cy="14" r="2.6" fill="#fff"/><circle cx="12" cy="9.6" r="2.6" fill="#fff"/>',
      gota: '<path d="M12 5.5c3 3.6 5 6 5 8.6a5 5 0 0 1-10 0c0-2.6 2-5 5-8.6z" fill="#fff"/>',
      cafe: '<ellipse cx="12" cy="12" rx="4.6" ry="6.4" fill="#fff" transform="rotate(30 12 12)"/><path d="M9.6 17c2.6-2.2 2.6-4.6 4.8-9.4" stroke="' + cor + '" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
      algodao: '<circle cx="12" cy="8.8" r="3.2" fill="#fff"/><circle cx="8.6" cy="14" r="3.2" fill="#fff"/><circle cx="15.4" cy="14" r="3.2" fill="#fff"/>',
      boi: '<path d="M5.5 8c0 2.4 1.6 3 3 3M18.5 8c0 2.4-1.6 3-3 3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M8.5 10.5h7l-.8 6a2.7 2.7 0 0 1-5.4 0z" fill="#fff"/>',
      sorgo: '<circle cx="12" cy="8" r="1.9" fill="#fff"/><circle cx="9.4" cy="11" r="1.9" fill="#fff"/><circle cx="14.6" cy="11" r="1.9" fill="#fff"/><circle cx="12" cy="14" r="1.9" fill="#fff"/><path d="M12 15.5V19" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>'
    };
    return '<svg class="tkr-ic" width="' + (tam || 24) + '" height="' + (tam || 24) + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="' + cor + '"/>' + (g[ic] || '') + '</svg>';
  }

  /* ---------- CSS isolado ---------- */
  function css() {
    if (document.getElementById('tkr-css')) return;
    const s = document.createElement('style'); s.id = 'tkr-css';
    s.textContent = `
.tkr,.tkr *,.tkr-card,.tkr-card *,.tkr-dw,.tkr-dw *{box-sizing:border-box}
.tkr{background:#fff;border-bottom:1px solid #E5E7EB;height:52px;display:flex;align-items:center;font-family:Inter,Roboto,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:14px;color:#111827;color-scheme:light;position:relative;width:100%;min-width:0;overflow:visible}
.tkr-off{height:30px;justify-content:center;font-size:12px;color:#64748B;gap:8px}
.tkr-off button{font:inherit;font-size:12px;background:none;border:0;color:#1D4ED8;cursor:pointer;text-decoration:underline}
.tkr-lab{flex:none;display:flex;align-items:center;gap:6px;padding:0 12px;height:100%;border-right:1px solid #E5E7EB;font-size:11px;font-weight:600;letter-spacing:.4px;color:#64748B;text-transform:uppercase}
.tkr-lab i{font-style:normal;background:#FEF3C7;color:#92400E;border-radius:4px;padding:2px 6px;font-size:10px}
.tkr-vp{flex:1;min-width:0;height:100%;overflow:hidden;position:relative}
.tkr-trk{display:flex;width:max-content;height:100%;align-items:stretch;animation:tkr-mv var(--d,60s) linear infinite;will-change:transform;backface-visibility:hidden}
.tkr-trk.pz{animation-play-state:paused}
.tkr-g{display:flex;flex:none}
@keyframes tkr-mv{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}
.tkr-it{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:0 12px;height:100%;cursor:pointer;border-right:1px solid #E5E7EB;white-space:nowrap;flex:none;transition:background .15s}
.tkr-it:hover,.tkr-it:focus-visible{background:#F8FAFC}
.tkr-it:focus-visible{outline:2px solid #2563EB;outline-offset:-2px}
.tkr-nm{font-weight:600;color:#111827}.tkr-un{font-size:12px;color:#64748B;font-weight:400}
.tkr-pr{font-weight:500;color:#1F2937;font-variant-numeric:tabular-nums}
.tkr-ch{font-weight:500;font-variant-numeric:tabular-nums}
.tkr .tkr-u,.tkr-card .tkr-u,.tkr-dw .tkr-u{color:#16A34A}.tkr .tkr-d,.tkr-card .tkr-d,.tkr-dw .tkr-d{color:#EF4444}.tkr .tkr-z,.tkr-card .tkr-z,.tkr-dw .tkr-z{color:#64748B}
.tkr-dm{font-size:9px;font-weight:600;background:#F1F5F9;color:#64748B;border-radius:3px;padding:1px 4px;text-transform:uppercase}
@keyframes tkr-fu{from{background:rgba(22,163,74,.22)}to{background:rgba(22,163,74,0)}}
@keyframes tkr-fd{from{background:rgba(239,68,68,.22)}to{background:rgba(239,68,68,0)}}
.tkr .fl-u{animation:tkr-fu .5s ease-out}.tkr .fl-d{animation:tkr-fd .5s ease-out}
.tkr-ctl{flex:none;display:flex;align-items:center;height:100%;border-left:1px solid #E5E7EB}
.tkr-ctl button{all:unset;box-sizing:border-box;width:38px;height:100%;display:grid;place-items:center;cursor:pointer;color:#64748B}
.tkr-ctl button:hover,.tkr-ctl button:focus-visible{background:#F8FAFC;color:#111827}
.tkr-ctl button:focus-visible{outline:2px solid #2563EB;outline-offset:-2px}
/* tema escuro da faixa */
.tkr{background:#0B0F14;border-bottom:1px solid #1F2937;color:#F8FAFC;color-scheme:dark}
.tkr-lab{border-right-color:#1F2937;color:#CBD5E1}
.tkr-lab i{background:#FBBF24;color:#111827}
.tkr-it{border-right-color:#1F2937}
.tkr-it:hover,.tkr-it:focus-visible{background:#151B24}
.tkr-it:focus-visible{outline-color:#60A5FA}
.tkr-nm{color:#FFFFFF;font-weight:700;letter-spacing:.1px}
.tkr-un{color:#94A3B8}
.tkr-pr{color:#FFFFFF;font-weight:600;font-size:15px}
.tkr-ch{font-weight:600;border-radius:5px;padding:2px 7px}
.tkr .tkr-u{color:#4ADE80}.tkr .tkr-d{color:#F87171}.tkr .tkr-z{color:#94A3B8}
.tkr-ch.tkr-u{background:rgba(34,197,94,.16)}.tkr-ch.tkr-d{background:rgba(248,113,113,.16)}.tkr-ch.tkr-z{background:rgba(148,163,184,.14)}
.tkr-dm{background:#1F2937;color:#CBD5E1}
.tkr-ctl{border-left-color:#1F2937}
.tkr-ctl button{color:#CBD5E1}
.tkr-ctl button:hover,.tkr-ctl button:focus-visible{background:#151B24;color:#FFFFFF}
.tkr-off{color:#94A3B8}.tkr-off button{color:#93C5FD}
@keyframes tkr-fu{from{background:rgba(34,197,94,.38)}to{background:rgba(34,197,94,0)}}
@keyframes tkr-fd{from{background:rgba(248,113,113,.38)}to{background:rgba(248,113,113,0)}}
.tkr .tkr-pop,.tkr .tkr-pop *{color:#000;color-scheme:light}.tkr .tkr-pop h4{color:#000;font-weight:700}.tkr .tkr-pop button.tkr-sm{color:#000}
@media (prefers-reduced-motion:reduce){.tkr-trk{animation:none!important}.tkr-vp{overflow-x:auto;scrollbar-width:none}.tkr .fl-u,.tkr .fl-d{animation:none}}
.tkr-card{position:fixed;z-index:60;width:300px;max-width:calc(100vw - 16px);background:#fff;border:1px solid #E5E7EB;border-radius:10px;box-shadow:0 10px 30px rgba(15,23,42,.14);font-family:Inter,Roboto,system-ui,sans-serif;font-size:13px;color:#111827;opacity:0;pointer-events:none;transition:opacity .16s ease;color-scheme:light}
.tkr-card.on{opacity:1}
.tkr-card header{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:10px 10px 0 0;color:#fff;font-weight:600}
.tkr-card .tkr-cb{padding:10px 12px}.tkr-card .tkr-big{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
.tkr-kv{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin:8px 0}.tkr-kv div{display:flex;flex-direction:column}.tkr-kv small{color:#64748B;font-size:11px}.tkr-kv b{font-weight:500;font-variant-numeric:tabular-nums}
.tkr-card .tkr-ft{font-size:11px;color:#64748B;border-top:1px solid #E5E7EB;margin-top:8px;padding-top:8px;line-height:1.45}
.tkr-pop{position:absolute;right:0;top:100%;z-index:65;width:330px;max-width:100vw;max-height:70vh;overflow:auto;background:#fff;border:1px solid #E5E7EB;border-radius:0 0 10px 10px;box-shadow:0 10px 30px rgba(15,23,42,.14);padding:12px;font-size:13px;display:none}
.tkr-pop.on{display:block}.tkr-pop h4{margin:10px 0 6px;font-size:12px;color:#64748B;text-transform:uppercase;letter-spacing:.4px}.tkr-pop h4:first-child{margin-top:0}
.tkr-pop label{display:flex;align-items:center;gap:8px;padding:3px 0;cursor:pointer}
.tkr-pop .tkr-ln{display:flex;align-items:center;gap:6px;padding:2px 0}.tkr-pop .tkr-ln span{flex:1}
.tkr-pop button.tkr-sm{font:inherit;font-size:12px;border:1px solid #E5E7EB;background:#fff;border-radius:6px;padding:2px 8px;cursor:pointer;color:#111827}
.tkr-pop button.tkr-sm:hover{background:#F8FAFC}.tkr-pop input[type=range]{width:100%}
.tkr-bk{position:fixed;inset:0;background:rgba(15,23,42,.35);z-index:68;opacity:0;pointer-events:none;transition:opacity .2s}.tkr-bk.on{opacity:1;pointer-events:auto}
.tkr-dw{position:fixed;top:0;right:0;bottom:0;width:min(440px,100%);background:#fff;z-index:70;transform:translate3d(100%,0,0);transition:transform .25s ease;box-shadow:-10px 0 30px rgba(15,23,42,.15);display:flex;flex-direction:column;font-family:Inter,Roboto,system-ui,sans-serif;font-size:13px;color:#111827;color-scheme:light}
.tkr-dw.on{transform:translate3d(0,0,0)}
.tkr-dw .tkr-hd{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #E5E7EB}.tkr-dw .tkr-hd h3{margin:0;font-size:16px;flex:1}
.tkr-dw .tkr-bd{padding:14px 16px;overflow:auto;flex:1}.tkr-dw .tkr-big{font-size:28px;font-weight:600;font-variant-numeric:tabular-nums}
.tkr-dw .tkr-pers{display:flex;gap:6px;margin:12px 0}.tkr-dw .tkr-pers button{font:inherit;font-size:12px;border:1px solid #E5E7EB;background:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;color:#111827}
.tkr-dw .tkr-pers button.on{background:#111827;color:#fff;border-color:#111827}.tkr-dw .tkr-pers button[disabled]{opacity:.4;cursor:not-allowed}
.tkr-dw svg.tkr-gr{width:100%;height:auto;display:block;touch-action:none}
.tkr-dw .tkr-st{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.tkr-dw .tkr-st div{border:1px solid #E5E7EB;border-radius:8px;padding:8px 10px}.tkr-dw .tkr-st small{display:block;color:#64748B;font-size:11px}.tkr-dw .tkr-st b{font-weight:600;font-variant-numeric:tabular-nums}
.tkr-dw .tkr-al{border-top:1px solid #E5E7EB;margin-top:12px;padding-top:12px}.tkr-dw .tkr-al .row{display:flex;gap:6px;margin:6px 0;flex-wrap:wrap}
.tkr-dw input,.tkr-dw select{font:inherit;padding:6px 8px;border:1px solid #E5E7EB;border-radius:6px;background:#fff;color:#111827}
.tkr-dw .tkr-pri{font:inherit;border:0;background:#111827;color:#fff;border-radius:6px;padding:6px 12px;cursor:pointer}
.tkr-dw .tkr-x{all:unset;cursor:pointer;width:30px;height:30px;display:grid;place-items:center;border-radius:6px;color:#64748B;font-size:20px}.tkr-dw .tkr-x:hover{background:#F1F5F9}
.tkr-dw .tkr-nt{font-size:11px;color:#92400E;background:#FEF3C7;border-radius:6px;padding:6px 8px;margin-top:8px}
@media print{.tkr,.tkr-card,.tkr-dw,.tkr-bk{display:none!important}}`;
    document.head.appendChild(s);
  }

  /* ---------- faixa ---------- */
  const lista = () => ST.prefs.ordem.filter(i => ST.prefs.vis.includes(i)).map(i => ST.assets[i]);
  function varA(a) { const abs = a.price - a.prev, pct = a.prev ? abs / a.prev * 100 : 0; return { abs, pct, c: cls(Math.abs(abs) < Math.pow(10, -a.dec) / 2 ? 0 : abs) }; }
  function chHTML(a) {
    const v = varA(a), p = ST.prefs; let t = '';
    if (p.abs) t += sg(v.abs, a.dec) + ' ';
    if (p.pct) t += '(' + sg(v.pct, 2) + '%)';
    return { cls: v.c, txt: t.trim() };
  }
  function itemHTML(a, clone) {
    const c = chHTML(a);
    return '<button type="button" class="tkr-it" data-id="' + a.id + '"' + (clone ? ' tabindex="-1" aria-hidden="true"' : '') + ' aria-label="' + esc(a.full) + ', ' + fmt(a.price, a.dec) + ' ' + esc(a.un) + (a.demo ? ' (demonstrativo)' : '') + '">' + icone(a.ic, a.cor) +
      '<span class="tkr-nm">' + esc(a.nome) + '</span><span class="tkr-un">' + esc(a.un) + '</span>' + (a.demo ? '<span class="tkr-dm">demo</span>' : '') +
      '<span class="tkr-pr" data-f="pr">' + fmt(a.price, a.dec) + '</span><span class="tkr-ch ' + c.cls + '" data-f="ch">' + esc(c.txt) + '</span></button>';
  }
  function shell() {
    const p = ST.prefs;
    if (!p.on) return '<div class="tkr tkr-off" id="tkr">Cotações desativadas <button type="button" onclick="TickerTape.ativar(true)">Ativar faixa</button></div>';
    return '<div class="tkr" id="tkr" role="region" aria-label="Cotações de mercado (dados demonstrativos, exceto Dólar e Sorgo)">' +
      '<div class="tkr-vp" id="tkr_vp"><div class="tkr-trk" id="tkr_trk"></div></div>' +
      '<div class="tkr-ctl"><button type="button" id="tkr_pz" aria-pressed="false" aria-label="Pausar movimento" title="Pausar / reproduzir (P)"></button><button type="button" id="tkr_cfg" aria-label="Configurações da faixa de cotações" title="Configurações" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>' +
      '<div class="tkr-pop" id="tkr_pop"></div></div>';
  }
  const IC_PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>', IC_PAUSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';

  function offsetFrac() { // fração do ciclo já percorrida
    const t = document.getElementById('tkr_trk'); if (!t) return 0;
    const g = t.firstElementChild; if (!g) return 0; const w = g.getBoundingClientRect().width; if (!w) return 0;
    let tx = 0; try { tx = new DOMMatrix(getComputedStyle(t).transform).m41; } catch (e) { tx = 0; }
    return Math.min(1, Math.max(0, -tx / w));
  }
  function layout(preservar) {
    const trk = document.getElementById('tkr_trk'), vp = document.getElementById('tkr_vp'); if (!trk || !vp) return;
    const f = preservar ? offsetFrac() : 0, L = lista();
    const seq = L.map(a => itemHTML(a, false)).join('');
    trk.style.animation = 'none'; trk.innerHTML = '<div class="tkr-g" id="tkr_m">' + seq + '</div>';
    const w1 = trk.firstElementChild.getBoundingClientRect().width || 1, r = Math.max(1, Math.ceil(vp.clientWidth / w1));
    let um = ''; for (let i = 0; i < r; i++) um += (i ? L.map(a => itemHTML(a, true)).join('') : seq);
    trk.innerHTML = '<div class="tkr-g">' + um + '</div><div class="tkr-g" aria-hidden="true">' + L.map(a => itemHTML(a, true)).join('').repeat(r) + '</div>';
    const gw = trk.firstElementChild.getBoundingClientRect().width || w1, dur = Math.max(5, gw / ST.prefs.vel);
    trk.style.setProperty('--d', dur + 's'); void trk.offsetWidth;
    trk.style.animation = ''; trk.style.animationDelay = (-f * dur) + 's';
    trk.classList.toggle('pz', ST.prefs.pausa || ST.hover);
    pzBtn();
  }
  function pzBtn() { const b = document.getElementById('tkr_pz'); if (!b) return; b.innerHTML = ST.prefs.pausa ? IC_PLAY : IC_PAUSE; b.setAttribute('aria-pressed', ST.prefs.pausa ? 'true' : 'false'); b.setAttribute('aria-label', ST.prefs.pausa ? 'Reproduzir movimento' : 'Pausar movimento'); }
  function aplicaPausa() { const t = document.getElementById('tkr_trk'); if (t) t.classList.toggle('pz', ST.prefs.pausa || ST.hover); pzBtn(); }

  /* ---------- cartão flutuante ---------- */
  function spark(vals, cor, w, h) {
    const mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), sp = (mx - mn) || 1;
    const pts = vals.map((v, i) => (i / (vals.length - 1) * w).toFixed(1) + ',' + (h - 3 - (v - mn) / sp * (h - 6)).toFixed(1)).join(' ');
    return '<svg width="100%" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + cor + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function cardHTML(a) {
    const v = varA(a), sr = serie(a, a.demo ? '1D' : '7D'), corV = v.c === 'tkr-u' ? '#16A34A' : v.c === 'tkr-d' ? '#EF4444' : '#64748B', nd = x => (x == null ? 'n/d' : fmt(x, a.dec));
    return '<header style="background:' + a.cor + '">' + icone(a.ic, 'rgba(255,255,255,.25)') + '<span>' + esc(a.full) + '</span></header><div class="tkr-cb"><div class="tkr-big" data-f="cpr">' + fmt(a.price, a.dec) + ' <span class="tkr-un">' + esc(a.un) + '</span></div>' +
      '<div class="' + v.c + '" style="font-weight:500">' + sg(v.abs, a.dec) + ' (' + sg(v.pct, 2) + '%)</div>' +
      '<div style="margin:8px 0 2px;height:44px">' + (sr ? spark(sr.cur, corV, 200, 44) : '') + '</div>' +
      '<div class="tkr-kv"><div><small>Fechamento anterior</small><b>' + fmt(a.prev, a.dec) + '</b></div><div><small>Abertura</small><b>' + nd(a.open) + '</b></div><div><small>Máxima do dia</small><b>' + nd(a.high) + '</b></div><div><small>Mínima do dia</small><b>' + nd(a.low) + '</b></div>' +
      '<div><small>Vencimento</small><b>' + (a.venc ? esc(a.venc) : 'não se aplica') + '</b></div><div><small>Status do mercado</small><b>' + (a.demo ? 'Demonstrativo' : 'Referência diária') + '</b></div></div>' +
      '<div class="tkr-ft"><b>Fonte:</b> ' + esc(a.demo ? DEMO : a.fonte) + '<br><b>Última atualização:</b> ' + esc(a.demo ? a.time + ' (simulada)' : (a.coleta ? 'coleta de ' + a.coleta : a.time)) + '</div></div>';
  }
  function showCard(el) {
    const a = ST.assets[el.getAttribute('data-id')]; if (!a) return;
    let c = document.getElementById('tkr_card'); if (!c) { c = document.createElement('div'); c.id = 'tkr_card'; c.className = 'tkr-card'; c.setAttribute('role', 'tooltip'); document.body.appendChild(c); }
    c.innerHTML = cardHTML(a); c.setAttribute('data-id', a.id);
    const r = el.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16);
    c.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px'; c.style.top = (r.bottom + 6) + 'px';
    requestAnimationFrame(() => c.classList.add('on'));
  }
  function hideCard() { const c = document.getElementById('tkr_card'); if (c) { c.classList.remove('on'); c.removeAttribute('data-id'); } }

  /* ---------- drawer ---------- */
  function drawerHTML(a) {
    const v = varA(a), per = ST.per, sr = serie(a, per);
    const pers = ['1D', '7D', '30D', '90D', '1A'].map(p => { const ok = a.demo || p === '7D'; return '<button type="button" class="' + (p === per ? 'on' : '') + '" ' + (ok ? '' : 'disabled title="Histórico não coletado"') + ' onclick="TickerTape.periodo(\'' + p + '\')">' + p + '</button>'; }).join('');
    let st = '';
    if (sr) {
      const mx = Math.max.apply(null, sr.cur), mn = Math.min.apply(null, sr.cur), ini = sr.cur[0], fim = sr.cur[sr.cur.length - 1], vp = (fim - ini) / ini * 100;
      let cmp = '<small>Sem comparação</small><b>—</b>';
      if (sr.ant) { const ma = sr.ant.reduce((x, y) => x + y, 0) / sr.ant.length, mc = sr.cur.reduce((x, y) => x + y, 0) / sr.cur.length, d = (mc - ma) / ma * 100; cmp = '<small>Média vs período anterior</small><b class="' + cls(d) + '">' + sg(d, 2) + '%</b>'; }
      st = '<div class="tkr-st"><div><small>Máxima do período</small><b>' + fmt(mx, a.dec) + '</b></div><div><small>Mínima do período</small><b>' + fmt(mn, a.dec) + '</b></div><div><small>Variação no período</small><b class="' + cls(vp) + '">' + sg(vp, 2) + '%</b></div><div>' + cmp + '</div></div>';
    } else st = '<div class="tkr-st"><div style="grid-column:1/3"><small>Histórico</small><b>Sem histórico para este período</b></div></div>';
    const als = loadAl().filter(x => x.id === a.id).map(x => '<div class="tkr-row" style="align-items:center"><span style="flex:1">Avisar quando ' + (x.dir === '>=' ? 'subir até' : 'cair até') + ' <b>' + fmt(x.val, a.dec) + '</b></span><button type="button" class="tkr-x" style="font-size:16px" aria-label="Remover alerta" onclick="TickerTape.rmAlerta(\'' + x.n + '\')">&times;</button></div>').join('');
    return '<div class="tkr-hd">' + icone(a.ic, a.cor, 32) + '<h3>' + esc(a.full) + '</h3><button type="button" class="tkr-x" aria-label="Fechar painel" onclick="TickerTape.fechaDrawer()">&times;</button></div><div class="tkr-bd">' +
      '<div class="tkr-big"><span id="dw_pr">' + fmt(a.price, a.dec) + '</span> <span class="tkr-un">' + esc(a.un) + '</span></div><div class="' + v.c + '" id="dw_ch" style="font-weight:500">' + sg(v.abs, a.dec) + ' (' + sg(v.pct, 2) + '%) vs. fechamento anterior</div>' +
      '<div class="tkr-pers" role="group" aria-label="Período">' + pers + '</div><div id="dw_gr">' + (sr ? grafico(a, sr) : '<div style="color:#64748B;padding:30px 0;text-align:center">Sem histórico coletado para este período.</div>') + '</div>' + st +
      (a.demo ? '<div class="tkr-nt">Dados demonstrativos (simulados): não representam cotações reais.</div>' : '<div class="tkr-nt" style="background:#ECFDF5;color:#065F46">Fonte: ' + esc(a.fonte) + ' · coletado em ' + esc(a.coleta) + '</div>') +
      '<div class="tkr-al"><b>Alerta de preço</b><div class="tkr-row"><select id="al_dir" aria-label="Condição"><option value=">=">Subir até</option><option value="<=">Cair até</option></select><input id="al_val" inputmode="decimal" placeholder="Preço (' + esc(a.un) + ')" style="flex:1;min-width:110px"><button type="button" class="tkr-pri" onclick="TickerTape.criaAlerta()">Criar alerta</button></div><div id="al_msg" style="font-size:12px;color:#64748B"></div>' + als + '</div></div>';
  }
  function grafico(a, sr) {
    const W = 400, H = 190, pl = 6, pr = 6, pt = 10, pb = 18, v = sr.cur, mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), sp = (mx - mn) || 1;
    const X = i => pl + i / (v.length - 1) * (W - pl - pr), Y = x => pt + (1 - (x - mn) / sp) * (H - pt - pb);
    const cor = v[v.length - 1] >= v[0] ? '#16A34A' : '#EF4444', pts = v.map((x, i) => X(i).toFixed(1) + ',' + Y(x).toFixed(1)).join(' ');
    let ant = ''; if (sr.ant) { const a2 = sr.ant, mn2 = Math.min.apply(null, a2.concat(v)), mx2 = Math.max.apply(null, a2.concat(v)); /* mesma escala */ void mn2; void mx2; ant = '<polyline points="' + a2.map((x, i) => X(i).toFixed(1) + ',' + Math.max(pt, Math.min(H - pb, Y(x))).toFixed(1)).join(' ') + '" fill="none" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="4 3"/>'; }
    return '<svg class="tkr-gr" viewBox="0 0 ' + W + ' ' + H + '" id="dw_svg" role="img" aria-label="Gráfico histórico" data-n="' + v.length + '"><defs><linearGradient id="dw_g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + cor + '" stop-opacity=".25"/><stop offset="1" stop-color="' + cor + '" stop-opacity="0"/></linearGradient></defs>' +
      '<polygon points="' + X(0).toFixed(1) + ',' + (H - pb) + ' ' + pts + ' ' + X(v.length - 1).toFixed(1) + ',' + (H - pb) + '" fill="url(#dw_g)"/>' + ant + '<polyline points="' + pts + '" fill="none" stroke="' + cor + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<line id="dw_ln" x1="0" y1="' + pt + '" x2="0" y2="' + (H - pb) + '" stroke="#94A3B8" stroke-width="1" style="display:none"/><circle id="dw_dt" r="4" fill="' + cor + '" stroke="#fff" stroke-width="2" style="display:none"/>' +
      '<text id="dw_tx" x="8" y="' + (H - 4) + '" font-size="11" fill="#475569"></text>' + (sr.ant ? '<text x="' + (W - 6) + '" y="' + (H - 4) + '" text-anchor="end" font-size="10" fill="#94A3B8">tracejado: período anterior</text>' : '') + '</svg>';
  }
  function bindGrafico() {
    const svg = document.getElementById('dw_svg'); if (!svg) return; const a = ST.assets[ST.drawer], sr = serie(a, ST.per); if (!sr) return;
    const v = sr.cur, mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), sp = (mx - mn) || 1, W = 400, H = 190, pl = 6, pr = 6, pt = 10, pb = 18;
    const mv = e => {
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(v.length - 1, Math.round((x - pl) / (W - pl - pr) * (v.length - 1))));
      const cx = pl + i / (v.length - 1) * (W - pl - pr), cy = pt + (1 - (v[i] - mn) / sp) * (H - pt - pb);
      const ln = svg.querySelector('#dw_ln'), dt = svg.querySelector('#dw_dt'), tx = svg.querySelector('#dw_tx');
      ln.setAttribute('x1', cx); ln.setAttribute('x2', cx); ln.style.display = ''; dt.setAttribute('cx', cx); dt.setAttribute('cy', cy); dt.style.display = ''; tx.textContent = (sr.lab[i] || '') + ' · ' + fmt(v[i], a.dec) + ' ' + a.un;
    };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv);
    svg.addEventListener('pointerleave', () => { svg.querySelector('#dw_ln').style.display = 'none'; svg.querySelector('#dw_dt').style.display = 'none'; svg.querySelector('#dw_tx').textContent = ''; });
  }
  function abreDrawer(id) {
    if (!ST.assets[id]) return; hideCard(); ST.drawer = id; ST.per = ST.assets[id].demo ? '30D' : '7D';
    let bk = document.getElementById('tkr_bk'), dw = document.getElementById('tkr_dw');
    if (!bk) { bk = document.createElement('div'); bk.id = 'tkr_bk'; bk.className = 'tkr-bk'; bk.onclick = fechaDrawer; document.body.appendChild(bk); }
    if (!dw) { dw = document.createElement('aside'); dw.id = 'tkr_dw'; dw.className = 'tkr-dw'; dw.setAttribute('role', 'dialog'); dw.setAttribute('aria-modal', 'true'); document.body.appendChild(dw); }
    dw.innerHTML = drawerHTML(ST.assets[id]); bindGrafico();
    requestAnimationFrame(() => { bk.classList.add('on'); dw.classList.add('on'); const x = dw.querySelector('.tkr-x'); if (x) x.focus(); });
    ST.hover = true; aplicaPausa();
  }
  function fechaDrawer() {
    ST.drawer = null; const bk = document.getElementById('tkr_bk'), dw = document.getElementById('tkr_dw');
    if (bk) bk.classList.remove('on'); if (dw) { dw.classList.remove('on'); setTimeout(() => { if (!ST.drawer && dw.parentNode) dw.remove(); }, 300); } if (bk) setTimeout(() => { if (!ST.drawer && bk.parentNode) bk.remove(); }, 300);
    ST.hover = false; aplicaPausa();
  }
  function periodo(p) { ST.per = p; const dw = document.getElementById('tkr_dw'); if (dw && ST.drawer) { dw.innerHTML = drawerHTML(ST.assets[ST.drawer]); bindGrafico(); } }
  function criaAlerta() {
    const a = ST.assets[ST.drawer], v = parseFloat(String(document.getElementById('al_val').value).replace(/\./g, '').replace(',', '.')), m = document.getElementById('al_msg');
    if (!a || !isFinite(v) || v <= 0) { if (m) { m.style.color = '#EF4444'; m.textContent = 'Informe um preço válido.'; } return; }
    const l = loadAl(); l.push({ n: String(Date.now()), id: a.id, dir: document.getElementById('al_dir').value, val: v }); saveAl(l); periodo(ST.per);
    const m2 = document.getElementById('al_msg'); if (m2) m2.textContent = a.demo ? 'Alerta criado. Os preços deste ativo são simulados.' : 'Alerta criado.';
  }
  function rmAlerta(n) { saveAl(loadAl().filter(x => x.n !== n)); periodo(ST.per); }
  function checaAlertas(a) {
    const l = loadAl(); if (!l.length) return; let ch = false;
    l.slice().forEach(x => { if (x.id !== a.id) return; if ((x.dir === '>=' && a.price >= x.val) || (x.dir === '<=' && a.price <= x.val)) { ch = true; l.splice(l.indexOf(x), 1); const msg = 'Alerta: ' + a.nome + ' atingiu ' + fmt(a.price, a.dec) + ' ' + a.un + (a.demo ? ' (valor simulado)' : '') + '.'; if (typeof toast === 'function') toast(msg); } });
    if (ch) saveAl(l);
  }

  /* ---------- configurações ---------- */
  function popHTML() {
    const p = ST.prefs;
    return '<h4>Exibição</h4><label><input type="checkbox" ' + (p.abs ? 'checked' : '') + ' onchange="TickerTape.opt(\'abs\',this.checked)"> Variação absoluta</label><label><input type="checkbox" ' + (p.pct ? 'checked' : '') + ' onchange="TickerTape.opt(\'pct\',this.checked)"> Variação percentual</label>' +
      '<label><input type="checkbox" ' + (p.pausa ? '' : 'checked') + ' onchange="TickerTape.opt(\'pausa\',!this.checked)"> Movimento ativo</label><label><input type="checkbox" checked onchange="TickerTape.ativar(this.checked)"> Faixa ativada</label>' +
      '<h4>Velocidade: <span id="tkr_vv">' + p.vel + '</span> px/s</h4><input type="range" min="15" max="120" step="5" value="' + p.vel + '" aria-label="Velocidade da animação" oninput="document.getElementById(\'tkr_vv\').textContent=this.value" onchange="TickerTape.opt(\'vel\',+this.value)">' +
      '<h4>Ativos (favoritos e ordem)</h4>' + p.ordem.map((id, i) => '<div class="tkr-ln"><input type="checkbox" id="tkr_v_' + id + '" ' + (p.vis.includes(id) ? 'checked' : '') + ' onchange="TickerTape.vis(\'' + id + '\',this.checked)"><label for="tkr_v_' + id + '" style="flex:1;padding:0">' + esc(ST.assets[id].nome) + '</label><button type="button" class="tkr-sm" ' + (i === 0 ? 'disabled' : '') + ' aria-label="Mover para cima" onclick="TickerTape.mover(\'' + id + '\',-1)">▲</button><button type="button" class="tkr-sm" ' + (i === p.ordem.length - 1 ? 'disabled' : '') + ' aria-label="Mover para baixo" onclick="TickerTape.mover(\'' + id + '\',1)">▼</button></div>').join('') +
      '<div style="margin-top:10px;display:flex;gap:6px"><button type="button" class="tkr-sm" onclick="TickerTape.restaura()">Restaurar padrão</button><button type="button" class="tkr-sm" onclick="TickerTape.fechaPop()" aria-label="Fechar" title="Fechar">✕</button></div>';
  }
  function abrePop(abrir) {
    const pop = document.getElementById('tkr_pop'), b = document.getElementById('tkr_cfg'); if (!pop) return;
    const on = abrir == null ? !pop.classList.contains('on') : abrir; if (on) pop.innerHTML = popHTML();
    pop.classList.toggle('on', on); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function opt(k, v) { ST.prefs[k] = v; savePrefs(); if (k === 'vel') layout(true); else if (k === 'pausa') aplicaPausa(); else { layout(true); } if (k === 'pausa') abrePop(true); }
  function vis(id, on) { const p = ST.prefs; p.vis = on ? (p.vis.includes(id) ? p.vis : p.vis.concat(id)) : p.vis.filter(x => x !== id); if (!p.vis.length) { p.vis = [id]; } savePrefs(); layout(true); abrePop(true); }
  function mover(id, d) { const o = ST.prefs.ordem, i = o.indexOf(id), j = i + d; if (j < 0 || j >= o.length) return; o.splice(j, 0, o.splice(i, 1)[0]); savePrefs(); layout(true); abrePop(true); }
  function restaura() { ST.prefs = defPrefs(); savePrefs(); layout(true); abrePop(true); }
  function ativar(on) { ST.prefs.on = !!on; savePrefs(); remonta(); }

  /* ---------- atualização dinâmica ---------- */
  function pinta(a, dir) {
    const rt = document.getElementById('tkr'); if (!rt) return; const c = chHTML(a), red = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    rt.querySelectorAll('.tkr-it[data-id="' + a.id + '"]').forEach(el => {
      const pr = el.querySelector('[data-f="pr"]'), ch = el.querySelector('[data-f="ch"]'); if (pr) pr.textContent = fmt(a.price, a.dec); if (ch) { ch.textContent = c.txt; ch.className = 'tkr-ch ' + c.cls; }
      if (dir && !red) { el.classList.remove('fl-u', 'fl-d'); void el.offsetWidth; el.classList.add(dir > 0 ? 'fl-u' : 'fl-d'); setTimeout(() => el.classList.remove('fl-u', 'fl-d'), 520); }
    });
    if (ST.drawer === a.id) { const p = document.getElementById('dw_pr'), ch = document.getElementById('dw_ch'), v = varA(a); if (p) p.textContent = fmt(a.price, a.dec); if (ch) { ch.className = v.c; ch.textContent = sg(v.abs, a.dec) + ' (' + sg(v.pct, 2) + '%) vs. fechamento anterior'; } }
    const cd = document.getElementById('tkr_card'); if (cd && cd.getAttribute('data-id') === a.id) { const it = document.querySelector('.tkr-it[data-id="' + a.id + '"]'); const on = cd.classList.contains('on'); cd.innerHTML = cardHTML(a); if (on) cd.classList.add('on'); void it; }
  }
  function update(id, d) { // integração com APIs/WebSocket: atualiza só o que mudou, sem reiniciar a animação
    const a = ST.assets[id]; if (!a || !d) return; const antes = a.price;
    ['prev', 'open', 'high', 'low', 'time', 'venc'].forEach(k => { if (d[k] != null) a[k] = d[k]; });
    if (d.price != null && isFinite(d.price)) { a.price = +d.price; if (a.high == null || a.price > a.high) a.high = a.price; if (a.low == null || a.price < a.low) a.low = a.price; }
    if (d.demo != null) a.demo = d.demo ? 1 : 0; if (!d.time) a.time = hh();
    if (a.price !== antes) { pinta(a, a.price > antes ? 1 : -1); checaAlertas(a); } else pinta(a, 0);
  }
  function tick() {
    if (document.hidden || !ST.prefs.on) return; const ids = lista().filter(a => a.demo).map(a => a.id); if (!ids.length) return;
    const n = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) { const a = ST.assets[ids[Math.floor(Math.random() * ids.length)]], d = (Math.random() - 0.5) * 0.004; update(a.id, { price: +(a.price * (1 + d)).toFixed(a.dec), time: hh() }); }
  }

  /* ---------- montagem ---------- */
  function remonta() {
    const old = document.getElementById('tkr'); const tmp = document.createElement('div'); tmp.innerHTML = shell(); const nv = tmp.firstElementChild;
    if (old) old.replaceWith(nv); else if (ST.mount) { const ref = ST.antes ? ST.mount.querySelector(ST.antes) : null; ST.mount.insertBefore(nv, ref); }
    bind(); layout(false);
  }
  function bind() {
    const rt = document.getElementById('tkr'); if (!rt || !ST.prefs.on) return;
    const trk = document.getElementById('tkr_trk');
    trk.addEventListener('mouseover', e => { const it = e.target.closest('.tkr-it'); if (!it) return; ST.hover = true; aplicaPausa(); showCard(it); });
    trk.addEventListener('mouseout', e => { const it = e.target.closest('.tkr-it'); if (!it || (e.relatedTarget && it.contains(e.relatedTarget))) return; if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tkr-it')) return; ST.hover = !!ST.drawer; aplicaPausa(); hideCard(); });
    trk.addEventListener('focusin', e => { const it = e.target.closest('.tkr-it'); if (!it) return; ST.hover = true; aplicaPausa(); showCard(it); });
    trk.addEventListener('focusout', () => { ST.hover = !!ST.drawer; aplicaPausa(); hideCard(); });
    trk.addEventListener('click', e => { const it = e.target.closest('.tkr-it'); if (it) abreDrawer(it.getAttribute('data-id')); });
    document.getElementById('tkr_pz').addEventListener('click', () => { ST.prefs.pausa = !ST.prefs.pausa; savePrefs(); aplicaPausa(); });
    document.getElementById('tkr_cfg').addEventListener('click', e => { e.stopPropagation(); abrePop(); });
    rt.addEventListener('keydown', e => { if ((e.key === 'p' || e.key === 'P') && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { ST.prefs.pausa = !ST.prefs.pausa; savePrefs(); aplicaPausa(); } });
  }
  function mount(pai, o) {
    o = o || {}; const p = typeof pai === 'string' ? document.querySelector(pai) : pai; if (!p) return;
    css(); ST.mount = p; ST.antes = o.antesDe || null; ST.prefs = loadPrefs(); if (!Object.keys(ST.assets).length) iniciaAtivos();
    if (!document.getElementById('tkr')) remonta();
    if (!ST.timer) {
      ST.timer = setInterval(tick, 3500);
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (ST.drawer) fechaDrawer(); else { hideCard(); abrePop(false); } } });
      document.addEventListener('click', e => { const pop = document.getElementById('tkr_pop'); if (pop && pop.classList.contains('on') && !pop.contains(e.target) && e.target.id !== 'tkr_cfg') abrePop(false); });
      let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => layout(true), 150); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layout(true));
    }
  }
  return { mount, update, ativar, opt, vis, mover, restaura, fechaPop: () => abrePop(false), periodo, fechaDrawer, criaAlerta, rmAlerta, abre: abreDrawer, _st: ST };
})();
