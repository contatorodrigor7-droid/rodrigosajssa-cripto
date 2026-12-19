'use strict';
/* ===== Rodapé do Painel: cotações (dólar, milho, soja, sorgo) =====
   Os valores abaixo foram coletados nas fontes citadas em 18/12/2026 (fechamento de 17/12/2026). Em 17/12 a PTAX de venda foi 5,7256 (divulgada pelo BCB, -0,75% sobre 16/12, conforme as notícias do dia); milho e soja em Luís Eduardo Magalhães/BA estavam "s/ cotação" na Notícias Agrícolas em 15/12, 16/12 e 17/12, e o sorgo em 15/12 e 16/12 (17/12 não confirmado na fonte), então mantêm o último valor cotado (milho 60 e soja 152 em 14/12; sorgo 50 em 14/12).
   A página não consulta a internet (o ambiente bloqueia): o valor atual está no link "Abrir fonte". */
const COT_COLETA = '18/12/2026';
const COT_DATAS = ['02/12', '03/12', '04/12', '07/12', '08/12', '09/12', '10/12', '11/12', '14/12', '15/12', '16/12', '17/12'];
const COT = [
  { k: 'usd', cor: '#1f6fd1', txt: '#fff', nome: 'Dólar', sub: 'PTAX venda · BCB', un: 'R$ por US$ 1', dec: 4,
    v: [5.5912, 5.6065, 5.6934, 5.6706, 5.7726, 5.6853, 5.7344, 5.7407, 5.7686, 5.7868, 5.7691, 5.7256],
    fonte: 'Banco Central do Brasil — série SGS 1 (dólar venda)', url: 'https://www.bcb.gov.br/estabilidadefinanceira/historicocotacoes' },
  { k: 'milho', cor: '#c98e00', txt: '#1a1300', nome: 'Milho', sub: 'Luís Eduardo Magalhães/BA', un: 'R$ por saca de 60 kg', dec: 2,
    v: [60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60],
    fonte: 'Notícias Agrícolas — Milho, mercado físico', url: 'https://www.noticiasagricolas.com.br/cotacoes/milho/milho-mercado-fisico-sindicatos-e-cooperativas' },
  { k: 'soja', cor: '#1b7f42', txt: '#fff', nome: 'Soja', sub: 'Luís Eduardo Magalhães/BA', un: 'R$ por saca de 60 kg', dec: 2,
    v: [150, 150, 150, 151, 151, 152, 152, 152, 152, 152, 152, 152],
    fonte: 'Notícias Agrícolas — Soja, mercado físico', url: 'https://www.noticiasagricolas.com.br/cotacoes/soja/soja-mercado-fisico-sindicatos-e-cooperativas' },
  { k: 'sorgo', cor: '#c2530f', txt: '#fff', nome: 'Sorgo', sub: 'Luís Eduardo Magalhães/BA', un: 'R$ por saca de 60 kg', dec: 2,
    v: [49, 49, 49, 50, 50, 50, 50, 50, 50, 50, 50, 50],
    fonte: 'Notícias Agrícolas — Sorgo, mercado físico', url: 'https://www.noticiasagricolas.com.br/cotacoes/sorgo/sorgo-mercado-fisico-media' }
];
let COT_SEL = null, COT_TIPO = 'l';
function cotTipo(t) { COT_TIPO = t; const el = document.getElementById('cot'); if (el) el.outerHTML = cotFooter(); }
const cotF = (v, d) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const cotPct = (a, b) => (a ? (b - a) / a * 100 : 0);
const cotSeta = p => (Math.abs(p) < 0.005 ? '■' : p > 0 ? '▲' : '▼');
const cotCls = p => (Math.abs(p) < 0.005 ? 'z' : p > 0 ? 'u' : 'd');
const cotPtc = p => (p > 0 ? '+' : '') + cotF(p, 2) + '%';

function cotSpark(v, cor) {
  const mn = Math.min(...v), mx = Math.max(...v), r = (mx - mn) || 1, w = 84, h = 26;
  const pts = v.map((x, i) => (i / (v.length - 1) * w).toFixed(1) + ',' + (h - 3 - (x - mn) / r * (h - 6)).toFixed(1)).join(' ');
  return '<svg class="cot-sp" style="color:' + cor + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function cotChart(c) {
  const W = 720, H = 150, L = 52, R = 14, T = 14, B = 26, v = c.v, n = v.length;
  let mn = Math.min(...v), mx = Math.max(...v); const pad = ((mx - mn) || mx * 0.01 || 1) * 0.18; mn -= pad; mx += pad; if (COT_TIPO === 'b') { mn = 0; mx = Math.max(...v) * 1.08; }
  const X = i => L + 12 + i / (n - 1) * (W - L - R - 24), Y = x => T + (1 - (x - mn) / (mx - mn)) * (H - T - B);
  const grid = [0, 1, 2, 3].map(g => { const val = mn + (mx - mn) * g / 3, y = Y(val); return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--bd)" stroke-width="1"/><text x="' + (L - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="var(--mut)">' + cotF(val, c.k === 'usd' ? 2 : 1) + '</text>'; }).join('');
  const xl = v.map((_, i) => '<text x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10.5" fill="var(--mut)">' + COT_DATAS[i] + '</text>').join('');
  const pts = v.map((x, i) => X(i).toFixed(1) + ',' + Y(x).toFixed(1)).join(' ');
  const bw = (W - L - R) / n * 0.56, bars = v.map((x, i) => '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + Y(x).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, H - B - Y(x)).toFixed(1) + '" rx="3" fill="' + c.cor + '" opacity="' + (i === n - 1 ? 1 : .78) + '"/>').join('');
  const area = L + ',' + (H - B) + ' ' + pts + ' ' + X(n - 1).toFixed(1) + ',' + (H - B);
  const dots = v.map((x, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(x).toFixed(1) + '" r="' + (i === n - 1 ? 4.2 : 2.6) + '" fill="' + c.cor + '"/>').join('');
  return '<svg id="cot-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de ' + esc(c.nome) + ', 10 pregões" onmousemove="cotHover(event,\'' + c.k + '\')" onmouseleave="cotHoverOff()" ontouchmove="cotHover(event.touches[0],\'' + c.k + '\')" style="width:100%;height:auto;display:block;touch-action:pan-y">' +
    grid + xl + (COT_TIPO === 'b' ? bars : '<polygon points="' + area + '" fill="' + c.cor + '" opacity=".12"/><polyline points="' + pts + '" fill="none" stroke="' + c.cor + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' + dots) +
    '<line id="cot-hl" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--mut)" stroke-dasharray="3 3" opacity="0"/><circle id="cot-hc" r="5.5" fill="var(--card)" stroke="' + c.cor + '" stroke-width="2.4" opacity="0"/></svg>' +
    '<div id="cot-tip" class="cot-tip">Passe o cursor sobre o gráfico para ver cada dia.</div>';
}
function cotHover(e, k) {
  const c = COT.find(x => x.k === k), svg = document.getElementById('cot-svg'); if (!c || !svg) return;
  const W = 720, H = 150, L = 52, R = 14, T = 14, B = 26, n = c.v.length, rc = svg.getBoundingClientRect();
  const px = (e.clientX - rc.left) / rc.width * W; let i = Math.round((px - L - 12) / (W - L - R - 24) * (n - 1)); i = Math.max(0, Math.min(n - 1, i));
  let mn = Math.min(...c.v), mx = Math.max(...c.v); const pad = ((mx - mn) || mx * 0.01 || 1) * 0.18; mn -= pad; mx += pad;
  const x = L + 12 + i / (n - 1) * (W - L - R - 24), y = T + (1 - (c.v[i] - mn) / (mx - mn)) * (H - T - B);
  const hl = document.getElementById('cot-hl'), hc = document.getElementById('cot-hc'), tp = document.getElementById('cot-tip');
  hl.setAttribute('x1', x); hl.setAttribute('x2', x); hl.setAttribute('opacity', 1); hc.setAttribute('cx', x); hc.setAttribute('cy', y); hc.setAttribute('opacity', COT_TIPO === 'b' ? 0 : 1);
  const d = i ? cotPct(c.v[i - 1], c.v[i]) : null;
  tp.innerHTML = '<b>' + COT_DATAS[i] + '/2026</b> · R$ ' + cotF(c.v[i], c.dec) + (d === null ? ' · primeiro dia da série' : ' · <span class="' + cotCls(d) + '">' + cotSeta(d) + ' ' + cotPtc(d) + ' no dia</span>');
}
function cotHoverOff() {
  ['cot-hl', 'cot-hc'].forEach(id => { const el = document.getElementById(id); if (el) el.setAttribute('opacity', 0); });
  const tp = document.getElementById('cot-tip'); if (tp) tp.textContent = 'Passe o cursor sobre o gráfico para ver cada dia.';
}
function cotSel(k) { COT_SEL = COT_SEL === k ? null : k; const el = document.getElementById('cot'); if (el) el.outerHTML = cotFooter(); }
function cotCss() {
  if (document.getElementById('cotcss')) return;
  const s = document.createElement('style'); s.id = 'cotcss';
  s.textContent = '#view:has(#cot){flex:1;display:flex;flex-direction:column}#view:has(#cot)>*{flex:none}#view:has(#cot)>#cot{flex:none}#cot{position:sticky;bottom:0;z-index:15;margin:16px -18px -18px;margin-top:auto;background:var(--card);color:var(--tx);border-top:2px solid var(--ac);box-shadow:0 -4px 14px rgba(0,0,0,.10)}' +
    '#cot .cot-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 14px 0;font-size:11px;color:var(--mut)}' +
    '#cot .cot-t{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;padding:8px 14px 10px}' +
    '#cot .cot-i{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;border:1px solid var(--bd);background:var(--bg);color:var(--tx);border-radius:9px;padding:7px 10px;cursor:pointer;font:inherit}' +
    '#cot .cot-i{border-left:4px solid var(--c)}#cot .cot-i:hover{border-color:var(--c)}#cot .cot-i.on{border-color:var(--c);background:var(--ac2);box-shadow:inset 0 0 0 1px var(--c)}' +
    '#cot .cot-i b{display:block;font-size:12px}#cot .cot-i small{display:block;color:var(--mut);font-size:10.5px}#cot .cot-v{font-size:16px;font-weight:700;margin:1px 0}' +
    '#cot .u{color:var(--ok)}#cot .d{color:var(--err)}#cot .z{color:var(--mut)}#cot .cot-sp{flex:none}' +
    '#cot .cot-p{border-top:1px solid var(--bd);padding:12px 14px;max-height:62vh;overflow:auto}' +
    '#cot .cot-p h4{margin:0 0 2px;font-size:15px}#cot .cot-tip{margin-top:6px;font-size:12.5px;min-height:20px}' +
    '#cot .cot-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0}#cot .cot-k div{border:1px solid var(--bd);border-radius:8px;padding:6px 9px}#cot .cot-k small{display:block;color:var(--mut);font-size:10.5px}#cot .cot-k b{font-size:14px}' +
    '#cot .cot-a{display:inline-block;margin-top:6px;padding:7px 12px;border-radius:8px;background:var(--c);color:var(--t);text-decoration:none;font-weight:700;font-size:13px}#cot .cot-g{display:inline-flex;border:1px solid var(--bd);border-radius:8px;overflow:hidden}#cot .cot-g button{border:0;background:var(--card);color:var(--tx);padding:6px 10px;font:inherit;font-size:12px;cursor:pointer}#cot .cot-g button.on{background:var(--c);color:var(--t);font-weight:700}#cot .cot-a:hover{filter:brightness(1.12)}' +
    '#cot .cot-x{border:1px solid var(--bd);background:var(--card);color:var(--tx);border-radius:50%;width:26px;height:26px;cursor:pointer;font-size:15px;line-height:1;padding:0}';
  document.head.appendChild(s);
}
function cotFooter() {
  cotCss();
  const tiles = COT.map(c => { const a = c.v[c.v.length - 1], b = c.v[c.v.length - 2], p = cotPct(b, a);
    return '<button type="button" style="--c:' + c.cor + '" class="cot-i ' + (COT_SEL === c.k ? 'on' : '') + '" onclick="cotSel(\'' + c.k + '\')" aria-pressed="' + (COT_SEL === c.k) + '" title="Ver gráfico de ' + esc(c.nome) + '"><span><b>' + c.nome + '</b><span class="cot-v">R$ ' + cotF(a, c.dec) + '</span><small class="' + cotCls(p) + '">' + cotSeta(p) + ' ' + cotPtc(p) + ' · ' + COT_DATAS[COT_DATAS.length - 1] + '</small></span>' + cotSpark(c.v, c.cor) + '</button>'; }).join('');
  const c = COT.find(x => x.k === COT_SEL); let painel = '';
  if (c) {
    const a = c.v[c.v.length - 1], b = c.v[c.v.length - 2], f = c.v[0], mx = Math.max(...c.v), mn = Math.min(...c.v), pd = cotPct(b, a), pp = cotPct(f, a);
    painel = '<div class="cot-p" style="--c:' + c.cor + ';--t:' + c.txt + '"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div><h4><span style="color:' + c.cor + '">\u25CF</span> ' + esc(c.nome) + ' · ' + esc(c.sub) + '</h4><div class="sm mut" style="font-size:12px">' + esc(c.un) + ' · fechamentos de 30/11/2026 a 11/12/2026 (10 pregões)</div></div><div style="display:flex;gap:8px;align-items:center;flex:none;flex-wrap:wrap;justify-content:flex-end"><span class="cot-g"><button type="button" class="' + (COT_TIPO === 'l' ? 'on' : '') + '" onclick="cotTipo(\'l\')">Linha</button><button type="button" class="' + (COT_TIPO === 'b' ? 'on' : '') + '" onclick="cotTipo(\'b\')">Barras</button></span><a class="cot-a" style="margin:0" href="' + c.url + '" target="_blank" rel="noopener noreferrer">Abrir fonte da pesquisa \u2197</a><button type="button" class="cot-x" aria-label="Fechar gráfico" title="Fechar" onclick="cotSel(\'' + c.k + '\')">&times;</button></div></div>' +
      '<div class="cot-k"><div><small>Último fechamento (11/12)</small><b>R$ ' + cotF(a, c.dec) + '</b></div><div><small>Variação no dia</small><b class="' + cotCls(pd) + '">' + cotSeta(pd) + ' ' + cotPtc(pd) + '</b></div><div><small>Variação no período</small><b class="' + cotCls(pp) + '">' + cotSeta(pp) + ' ' + cotPtc(pp) + '</b></div><div><small>Máxima / Mínima</small><b>' + cotF(mx, c.dec) + ' / ' + cotF(mn, c.dec) + '</b></div></div>' +
      cotChart(c) + '<div class="sm mut" style="font-size:12px;margin-top:6px">Fonte: ' + esc(c.fonte) + '. Coleta em ' + COT_COLETA + '.</div>' +
      '</div>';
  }
  return '<div id="cot"><div class="cot-h"><span><b style="color:var(--tx)">Cotações</b> · último fechamento publicado: 11/12/2026 (o de 14/12 ainda não constava nas fontes na coleta, em ' + COT_COLETA + ') · valores fixos: a página não acessa a internet; use "Abrir fonte" para o valor do dia</span></div>' + painel + '<div class="cot-t">' + tiles + '</div></div>';
}
