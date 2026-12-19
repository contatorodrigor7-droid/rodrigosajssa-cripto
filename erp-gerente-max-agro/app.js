'use strict';
/* ===== Núcleo, cadastros, operações fiscais, painel, estoque, financeiro, fiscal ===== */
const KEY = 'gmax_agro_erp_v1';
let DB;
function load(){ try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); if (d && d.v === 1) return d; } } catch (e) {} return seedDB(); }
function save(){ if (DB && DB.empresa && DB.empresa.uf) HOME = DB.empresa.uf; try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; } catch (e) { return false; } }

const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + Math.random().toString(36).slice(2, 8);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const fdate = d => d ? d.split('-').reverse().join('/') : '';
const nf = (v, d) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
const brl = v => 'R$ ' + nf(v);
const kgf = v => nf(v, 0) + ' kg';
// REGRA DE QUANTIDADE: nunca exibir vírgula nem zeros após ela (10,00 → 10). Use SEMPRE nq/kgf/scf para quantidades.
const nq = (v, max) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: max == null ? 4 : max });
const scf = kg => nq(kg / 60, 1) + ' sc';
// Leitura única de números digitados/colados (pt-BR): vírgula = decimal; pontos = milhar; ignora R$, espaços e unidades.
// Com um único ponto e sem vírgula (ex.: 1.234) o ponto é tratado como decimal, para aceitar valores gravados em formato JS.
const numIn = v => { let s = String(v == null ? '' : v).replace(/[^\d.,\-]/g, ''); if (!s) return 0; const neg = s[0] === '-'; s = s.replace(/-/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const x = parseFloat(s); return isNaN(x) ? 0 : (neg ? -x : x); };
const num = numIn;
const regime = () => DB.empresa.regime;
const regNome = () => regime() === 'SN' ? 'Simples Nacional' : 'Lucro Presumido/Real';
const opById = id => DB.ops.find(o => o.id === id);
const prodById = id => DB.produtos.find(p => p.id === id);
const localNome = id => { const s = DB.silos.find(x => x.id === id); return s ? s.nome : id; };
const ctxBase = (ufOrig, ufDest, extra) => Object.assign({ regime: regime(), ufOrig, ufDest, aliqInt: DB.empresa.aliqInt }, extra || {});

function toast(msg, type){ const t = $('#toast'); const d = document.createElement('div'); if (type === 'err') d.className = 'err'; d.textContent = msg; t.appendChild(d); setTimeout(() => d.remove(), type === 'err' ? 5500 : 2800); }
function modalSize(html, size){
  if (size === true) return 'xl';
  if (size === 'sm' || size === 'md' || size === 'lg' || size === 'xl') return size;
  const txt = String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return (txt.length <= 240 && !/<(table|input|select|textarea|canvas|video|iframe)\b/i.test(html) && !/class="[^"]*\b(tw|fgrid|es5|qs)\b/.test(html)) ? 'sm' : 'md';
}
function modal(html, size){
  const had = document.querySelector('.ov'), prevFocus = (had && had._prev) || document.activeElement;
  document.querySelectorAll('.ov,.ovx').forEach(x => x.remove());
  const m = document.createElement('div'); m.className = 'ov' + (had ? ' swap' : ''); m._prev = prevFocus;
  m.innerHTML = '<div class="md ' + modalSize(html, size) + '" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div>';
  const md = m.firstChild, h = md.querySelector('h2,h3');
  if (h) { if (!h.id) h.id = 'md-t' + Date.now(); md.setAttribute('aria-labelledby', h.id); }
  m.addEventListener('mousedown', e => { if (e.target === m) closeModal(); });
  m.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = [...md.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); md.focus(); return; }
    const first = f[0], last = f[f.length - 1], cur = document.activeElement;
    if (e.shiftKey && (cur === first || cur === md)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
  });
  document.body.appendChild(m);
  try { (md.querySelector('[autofocus]') || md).focus({ preventScroll: true }); } catch (e) {}
}
function mvCss(){
  if (document.getElementById('mv-css')) return;
  const st = document.createElement('style'); st.id = 'mv-css';
  st.textContent = '@keyframes mvUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}@keyframes mvPop{from{opacity:0;transform:scale(.88)}to{opacity:1;transform:none}}@keyframes mvSwap{from{opacity:0;transform:translateX(10px)}to{opacity:1;transform:none}}' +
  '.mv{opacity:0}.mv.in{animation:mvUp .6s cubic-bezier(.2,.7,.2,1) both;animation-delay:var(--d,0s)}' +
  '.stt{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.stt>div{border:1px solid var(--bd);border-radius:10px;padding:12px 10px;text-align:center;background:var(--card);transition:transform .25s,box-shadow .25s,border-color .25s}.stt>div:hover{transform:translateY(-3px);box-shadow:0 8px 20px rgba(0,0,0,.08);border-color:var(--ac)}.stt b{display:block;font-size:26px;line-height:30px;color:var(--ac);font-variant-numeric:tabular-nums}.stt span{font-size:12px;color:var(--mut)}' +
  '.jr{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.jr .jl{font-size:12px;color:var(--mut);margin-right:2px}.jr button,.pcf button{font:inherit;font-size:13px;line-height:18px;padding:6px 12px;border-radius:999px;border:1px solid var(--bd);background:var(--card);color:inherit;cursor:pointer;transition:background .2s,color .2s,border-color .2s,transform .2s}.jr button:hover,.pcf button:hover{border-color:var(--ac);transform:translateY(-1px)}.jr button[aria-pressed=true],.pcf button[aria-pressed=true]{background:var(--ac);color:#fff;border-color:var(--ac)}.jr button:focus-visible,.pcf button:focus-visible,.pcg .pc:focus-visible,.pcs:focus-visible{outline:2px solid var(--ac);outline-offset:2px}' +
  '.qs .jp{padding:8px 12px;border-left:4px solid transparent;border-radius:0 8px 8px 0;transition:background .35s,border-color .35s}.qs .jp.on{background:rgba(26,107,74,.09);border-left-color:var(--ac)}' +
  '.qs .cv>div{transition:transform .25s,box-shadow .25s}.qs .cv>div:hover{transform:translateY(-4px);box-shadow:0 10px 24px rgba(0,0,0,.09)}' +
  '.pcf{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pcs{font:inherit;font-size:13px;padding:7px 12px;border:1px solid var(--bd);border-radius:8px;background:var(--card);color:inherit;min-width:180px;flex:1 1 180px;max-width:280px}' +
  '.pcm{font-size:12px;color:var(--mut);margin-left:auto}' +
  '.pcg .pc{width:100%;min-width:0;box-sizing:border-box;font:inherit;color:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;border:1px solid var(--bd);border-radius:10px;padding:14px 8px 12px;background:var(--card);transition:transform .25s,box-shadow .25s,border-color .25s}.pcg .pc:hover{transform:translateY(-4px);box-shadow:0 10px 24px rgba(0,0,0,.1);border-color:var(--ac)}.pcg .pc[aria-pressed=true]{border-color:var(--ac);box-shadow:0 0 0 2px var(--ac) inset}.pcg .pc[hidden]{display:none}.pcg .pc.pop{animation:mvPop .4s cubic-bezier(.2,.7,.2,1) both;animation-delay:var(--d,0s)}' +
  '.pcg .pl{transition:transform .35s cubic-bezier(.2,.7,.2,1)}.pcg .pc:hover .pl{transform:rotate(-8deg) scale(1.12)}.pcg .pc.hl{animation:mvPop .5s both;box-shadow:0 0 0 3px var(--ac)}' +
  '.pcd{display:flex;align-items:center;gap:12px;min-height:64px;border:1px dashed var(--bd);border-radius:10px;padding:10px 14px;background:rgba(26,107,74,.05)}.pcd.fill{animation:mvSwap .35s both}.pcd p{margin:0;font-size:13px;line-height:18px}.pcd b{font-size:14px}' +
  '.pce{text-align:center;padding:22px 8px;color:var(--mut);font-size:13px}.pce[hidden]{display:none}' +
  '@media(max-width:700px){.stt{grid-template-columns:repeat(2,minmax(0,1fr))}.pcm{margin-left:0;width:100%}}' +
  '@media(prefers-reduced-motion:reduce){.mv{opacity:1!important}.mv.in,.pcg .pc.pop,.pcd.fill,.pcg .pc.hl{animation:none!important}*{transition:none!important}.pcg .pc:hover .pl{transform:none}}';
  document.head.appendChild(st);
}
const MV_RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function mvReveal(root, sel) {
  const els = [...root.querySelectorAll(sel)];
  if (MV_RM() || !('IntersectionObserver' in window)) return;
  els.forEach((el, i) => { el.classList.add('mv'); el.style.setProperty('--d', Math.min(i, 6) * 0.07 + 's'); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  els.forEach(el => io.observe(el));
  setTimeout(() => els.forEach(el => el.classList.add('in')), 4000);
}
function mvCount(el) {
  const n = +el.dataset.n, p = el.dataset.p || '';
  if (MV_RM()) { el.textContent = p + n; return; }
  const t0 = performance.now(), d = 1100;
  const f = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = p + Math.round(n * e); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function mvStory() {
  const root = document.querySelector('.ov .qs'); if (!root) return;
  mvReveal(root, '.qh, .stt, .jr, .jp, .qt, .cv, .tl');
  const cs = root.querySelectorAll('.stt b[data-n]');
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { mvCount(e.target); io.unobserve(e.target); } }), { threshold: 0.5 }); cs.forEach(c => io.observe(c)); } else cs.forEach(mvCount);
  const ps = [...root.querySelectorAll('.jp')], bs = [...root.querySelectorAll('.jr button')];
  bs.forEach((b, i) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    bs.forEach(x => x.setAttribute('aria-pressed', 'false')); ps.forEach(p => p.classList.remove('on'));
    if (on) { b.setAttribute('aria-pressed', 'true'); ps[i].classList.add('on'); ps[i].scrollIntoView({ behavior: MV_RM() ? 'auto' : 'smooth', block: 'center' }); }
  }));
}
function quemSomos(soCss){
  mvCss();
  if (!document.getElementById('qs-css')) { const st = document.createElement('style'); st.id = 'qs-css'; st.textContent = '.qs{display:flex;flex-direction:column;gap:16px}.qs .qh{display:flex;align-items:center;gap:12px}.qs .qh .lg{flex:none;width:44px;height:44px;border-radius:10px;background:var(--ac);color:#fff;display:grid;place-items:center;font-weight:800;font-size:18px}.qs .qh h3{margin:0}.qs .qh .sm{margin:0}.qs .lead{margin:0;line-height:1.55}.qs .qt{margin:0;padding:10px 14px;border-left:4px solid var(--ac);background:rgba(26,107,74,.07);border-radius:0 8px 8px 0;font-weight:600;line-height:1.45}.qs .lead+.lead{margin-top:-4px}.qs .cv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.qs .cv>div{border:1px solid var(--bd);border-top:3px solid var(--ac);border-radius:10px;padding:12px 14px;background:var(--card)}.qs .cv b{display:block;margin-bottom:4px;color:var(--ac)}.qs .cv p{margin:0;font-size:13.5px;line-height:1.5}@media(max-width:560px){.qs .cv{grid-template-columns:minmax(0,1fr)}}.qs .st4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.qs .st4>div{border:1px solid var(--bd);border-radius:10px;padding:12px 10px;text-align:center}.qs .st4 b{display:block;font-size:22px;line-height:28px;color:var(--ac);font-variant-numeric:tabular-nums}.qs .st4 span{font-size:12px;line-height:16px;color:var(--mut)}.qs .tl{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--mut);margin:0 0 8px}.qs .fz{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.qs .fz>div{border:1px solid var(--bd);border-radius:10px;padding:12px}.qs .fz b{display:block;margin-bottom:4px}.qs .fz p{margin:0;font-size:13px;line-height:1.45;color:var(--mut)}.qs .gr{display:flex;flex-wrap:wrap;gap:6px}.qs .gr span{border:1px solid var(--bd);border-radius:999px;padding:3px 10px;font-size:13px}@media(max-width:560px){.qs .st4{grid-template-columns:repeat(2,minmax(0,1fr))}.qs .fz{grid-template-columns:minmax(0,1fr)}}'; document.head.appendChild(st); }
  if (soCss) return;
  modal('<div class="qs"><div class="qh"><div class="lg" aria-hidden="true">GM</div><div><h3>Nossa história</h3><p class="sm mut">Gerente Max AgroBusiness Ltda · Luís Eduardo Magalhães, Bahia</p></div></div>' +
    '<div class="stt"><div><b data-n="6">0</b><span>silos</span></div><div><b data-n="80">0</b><span>toneladas por silo</span></div><div><b data-n="10" data-p="+">0</b><span>Estados atendidos</span></div><div><b data-n="3" data-p="+">0</b><span>países</span></div></div><div class="jr" role="group" aria-label="Jornada do grão"><span class="jl">Siga a jornada do grão:</span><button type="button" aria-pressed="false">1 · A raiz</button><button type="button" aria-pressed="false">2 · O silo</button><button type="button" aria-pressed="false">3 · A estrada</button><button type="button" aria-pressed="false">4 · A corretagem</button></div>' +
    '<p class="lead jp">Tudo começa no Oeste da Bahia, em Luís Eduardo Magalhães, onde a terra é generosa e a safra move a cidade. Foi ali que a Gerente Max escolheu plantar a sua raiz: <b>comprar o grão do produtor com seriedade e dar a ele o melhor caminho até o mercado</b>.</p>' +
    '<p class="lead jp">Do campo, o milho, a soja e o sorgo chegam em sacas de 60 kg e encontram abrigo nos nossos <b>6 silos de 80 t</b>. Guardar bem é o primeiro cuidado: é no silo que o grão espera o momento certo de seguir viagem.</p>' +
    '<p class="lead jp">Depois, o grão ganha estrada. Primeiro pela Bahia, depois por outros Estados, até que <b>passamos a ter clientes em mais de 10 Estados</b>. Quando o mercado de dentro já não bastava, a viagem seguiu adiante: hoje a nossa revenda atravessou continentes e <b>distribui para mais de 3 países</b>.</p>' +
    '<p class="lead jp">No caminho, aprendemos que nem toda venda começa com um estoque nosso. Por isso também atuamos como <b>corretora de grãos</b>: aproximamos quem produz de quem precisa comprar, e fazemos o negócio andar com confiança.</p>' +
    '<blockquote class="qt">Do silo da Bahia à mesa de outros países: a mesma preocupação com cada saca.</blockquote>' +
    '<div><p class="tl">Gestão da Cultura Organizacional</p><p class="lead" style="margin:0 0 10px">O que nos move é o que acreditamos. É isso que guia cada decisão, do silo à entrega.</p><div class="cv"><div><b>Missão</b><p>Atender nossos clientes de forma rápida, segura e com produtos de alta qualidade, para garantir que a cadeia alimentar siga sem riscos à saúde humana e animal.</p></div><div><b>Valores</b><p>Preservamos o bem-estar dos nossos colaboradores, que são o nosso maior patrimônio.</p></div></div></div>' +
    '<p class="sm mut" style="margin:0">Este simulador de NF-e e ERP fiscal reproduz a rotina de entrada e saída de grãos, estoque por silo e financeiro da empresa. Os dados são de demonstração.</p>' +
    '<div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div></div>');
  mvStory();
}
const PARC_ICO = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  leaf: '<path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14z"/><path d="M5 19l8-8"/>',
  ear: '<path d="M12 21V8"/><path d="M12 8c-2-1-3-3-3-5 2 1 3 3 3 5zM12 8c2-1 3-3 3-5-2 1-3 3-3 5zM12 13c-2-1-3-3-3-5M12 13c2-1 3-3 3-5M12 18c-2-1-3-3-3-5M12 18c2-1 3-3 3-5"/>',
  silo: '<path d="M6 21V9a6 6 0 0 1 12 0v12"/><path d="M6 13h12M6 17h12M3 21h18"/>',
  drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  mountain: '<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
  wave: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3 0 4 0"/>',
  wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6M12 14v6M4 12h6M14 12h6"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  hex: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 8l4 2.3v4.5L12 17l-4-2.3v-4.5z"/>',
  sack: '<path d="M9 3h6l-1 3h-4zM10 6C6 9 5 13 5 16a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3c0-3-1-7-5-10"/><path d="M12 11v5"/>'
};
const PARC = [
  ['Campo Alto Grãos', 'Produção de grãos', '#1A6B4A', 'ear', 'r'], ['Safrinha Brasil Cereais', 'Cereais', '#B7791F', 'sun', 'c'],
  ['Terra Viva Agro', 'Produtor rural', '#2F855A', 'sprout', 'r'], ['Horizonte Verde Armazéns', 'Armazenagem', '#276749', 'silo', 'h'],
  ['Rio Dourado Sementes', 'Sementes', '#C05621', 'leaf', 'c'], ['Cerrado Prime Trading', 'Comercialização', '#2C5282', 'mountain', 'r'],
  ['Vale Fértil Insumos', 'Insumos agrícolas', '#6B46C1', 'drop', 'h'], ['Pampa Norte Cooperativa', 'Cooperativa', '#9C4221', 'wheel', 'c'],
  ['Aurora Agrícola', 'Produtor rural', '#D69E2E', 'sun', 'h'], ['Celeiro Central Logística', 'Logística', '#2B6CB0', 'hex', 'r'],
  ['Grão Real Exportadora', 'Exportação', '#744210', 'globe', 'c'], ['Planalto Agroindustrial', 'Agroindústria', '#285E61', 'mountain', 'h'],
  ['Solo Forte Fertilizantes', 'Fertilizantes', '#702459', 'sack', 'r'], ['Colheita Azul Transportes', 'Transporte de grãos', '#2A4365', 'wheel', 'c'],
  ['Raízes do Oeste Agro', 'Produtor rural', '#38A169', 'sprout', 'h'], ['Silo Norte Armazenagem', 'Armazenagem', '#4A5568', 'silo', 'r'],
  ['Brasa Verde Nutrição Animal', 'Nutrição animal', '#C53030', 'leaf', 'c'], ['Mar de Soja Trading', 'Comercialização', '#00838F', 'wave', 'h'],
  ['Trigal Dourado Moinhos', 'Moagem', '#B7791F', 'ear', 'r'], ['Ipê Amarelo Agro', 'Consultoria agrícola', '#B7950B', 'globe', 'c']
];
let PL_N = 0;
function plShade(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
function parcLogo(p) {
  if (!document.getElementById('pl-css')) {
    const st = document.createElement('style'); st.id = 'pl-css';
    st.textContent = '@keyframes plFl{0%,100%{transform:translateY(1.5px)}50%{transform:translateY(-2.5px)}}@keyframes plSw{0%,62%{transform:translateX(0)}100%{transform:translateX(110px)}}@keyframes plRing{0%{opacity:.55;transform:scale(1)}100%{opacity:0;transform:scale(1.32)}}@keyframes plTw{0%,100%{opacity:.25;transform:scale(.7)}50%{opacity:1;transform:scale(1.25)}}' +
      '.pl .fl{animation:plFl 4.2s ease-in-out infinite;animation-delay:var(--fd,0s)}.pl .sw{animation:plSw 5s ease-in-out infinite;animation-delay:var(--sd,0s)}.pl .rg{transform-box:fill-box;transform-origin:center;animation:plRing 3.2s ease-out infinite;animation-delay:var(--sd,0s)}.pl .tw{transform-box:fill-box;transform-origin:center;animation:plTw 2.6s ease-in-out infinite;animation-delay:var(--sd,0s)}' +
      '@media(prefers-reduced-motion:reduce){.pl .fl,.pl .sw,.pl .rg,.pl .tw{animation:none!important}.pl .rg{opacity:0}}';
    document.head.appendChild(st);
  }
  const k = ++PL_N, id = 'pl' + k, col = p[2], f = p[4];
  const shp = (extra) => f === 'c' ? '<circle cx="32" cy="32" r="27" ' + extra + '/>' : f === 'h' ? '<path d="M32 5l24 13.800v27.400L32 59 8 45.200V17.800z" stroke-linejoin="round" ' + extra + '/>' : '<rect x="5" y="5" width="54" height="54" rx="15" ' + extra + '/>';
  const dly = (k % 7) * 0.45, sw = (k % 5) * 0.7;
  return '<svg class="pl" viewBox="0 0 64 68" width="58" height="62" role="img" aria-label="Logomarca da ' + esc(p[0]) + '" style="overflow:visible;--fd:-' + dly.toFixed(2) + 's;--sd:' + sw.toFixed(2) + 's">' +
    '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + plShade(col, 0.32) + '"/><stop offset=".5" stop-color="' + col + '"/><stop offset="1" stop-color="' + plShade(col, -0.32) + '"/></linearGradient>' +
    '<linearGradient id="' + id + 'h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<clipPath id="' + id + 'c">' + shp('') + '</clipPath><filter id="' + id + 'b" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2"/></filter></defs>' +
    '<ellipse cx="32" cy="64" rx="19" ry="3" fill="' + plShade(col, -0.6) + '" opacity=".35" filter="url(#' + id + 'b)"/>' +
    shp('fill="none" stroke="' + col + '" stroke-width="1.6" class="rg"') +
    '<g class="fl">' + shp('fill="url(#' + id + 'g)"') +
    '<g clip-path="url(#' + id + 'c)"><ellipse cx="26" cy="12" rx="34" ry="26" fill="url(#' + id + 'h)" opacity=".7"/><g class="sw"><rect x="-34" y="-8" width="13" height="84" fill="#fff" opacity=".28" transform="rotate(22 0 32)"/></g></g>' +
    shp('fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.2" transform="translate(32 32) scale(.9) translate(-32 -32)"') +
    '<circle cx="32" cy="32" r="17" fill="#fff" opacity=".14"/>' +
    '<g transform="translate(14 14) scale(1.5)" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" transform-origin="0 0"><g transform="translate(0 .7)">' + PARC_ICO[p[3]] + '</g></g>' +
    '<g transform="translate(14 14) scale(1.5)" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + PARC_ICO[p[3]] + '</g>' +
    '<circle class="tw" cx="50" cy="15" r="1.8" fill="#fff"/><circle class="tw" cx="14" cy="50" r="1.2" fill="#fff" style="animation-delay:1.1s"/></g></svg>';
}
const PARC_GRP = {'Produção de grãos':'Produção','Cereais':'Produção','Produtor rural':'Produção','Sementes':'Produção','Cooperativa':'Produção','Armazenagem':'Armazenagem e logística','Logística':'Armazenagem e logística','Transporte de grãos':'Armazenagem e logística','Comercialização':'Comércio e exportação','Exportação':'Comércio e exportação','Insumos agrícolas':'Insumos','Fertilizantes':'Insumos','Nutrição animal':'Insumos','Agroindústria':'Indústria e serviços','Moagem':'Indústria e serviços','Consultoria agrícola':'Indústria e serviços'};
const PARC_DESC = {'Produção':'Quem planta, colhe e cuida da semente: produtores rurais, cooperativas e fornecedores de sementes.','Armazenagem e logística':'Onde o grão descansa e de onde ele parte: silos, armazéns e transporte.','Comércio e exportação':'Quem leva o grão até o comprador, no Brasil e no exterior.','Insumos':'O que faz a lavoura e a criação renderem: insumos, fertilizantes e nutrição animal.','Indústria e serviços':'Transformação do grão e conhecimento técnico para o campo.'};
function parceiros(){
  if (!document.getElementById('qs-css')) quemSomos(true);
  mvCss();
  if (!document.getElementById('pp-css')) { const st = document.createElement('style'); st.id = 'pp-css'; st.textContent =
    '@keyframes ppIn{from{opacity:0;transform:translateY(18px) scale(.85)}to{opacity:1;transform:none}}@keyframes ppFade{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:none}}' +
    '.pp .ppstage{min-height:400px;display:flex;flex-direction:column;justify-content:center;gap:22px;padding:8px 4px}.pp .ppsl{display:flex;flex-direction:column;gap:22px;animation:ppFade .5s both}' +
    '.pp .pphd{display:flex;align-items:flex-end;gap:16px;border-bottom:1px solid var(--bd);padding-bottom:14px}.pp .ppnm{font-size:44px;line-height:44px;font-weight:800;color:var(--ac);opacity:.9;font-variant-numeric:tabular-nums}.pp .pphd h2{margin:0;font-size:26px;line-height:30px}.pp .pphd p{margin:4px 0 0;font-size:14px;line-height:20px;color:var(--mut);max-width:560px}.pp .pphd .ppct{margin-left:auto;font-size:12px;color:var(--mut);white-space:nowrap}' +
    '.pp .pplg2{display:flex;flex-wrap:wrap;justify-content:center;gap:22px 28px}.pp .ppit{width:150px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;opacity:0;animation:ppIn .6s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d,0s)}.pp .ppit .pl{width:88px;height:94px;transition:transform .3s}.pp .ppit:hover .pl{transform:rotate(-8deg) scale(1.1)}.pp .ppit b{font-size:13px;line-height:17px}.pp .ppit span{font-size:11px;line-height:14px;color:var(--mut)}' +
    '.pp .ppall .ppit{width:64px;gap:0}.pp .ppall .ppit .pl{width:58px;height:62px}.pp .ppall .pplg2{gap:14px 16px}.pp .ppintro{text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px}.pp .ppintro h2{margin:0;font-size:30px;line-height:34px}.pp .ppintro .ppbig{font-size:64px;line-height:64px;font-weight:800;color:var(--ac)}.pp .ppintro p{margin:0;max-width:560px;line-height:1.55}' +
    '.pp .ppctl{display:flex;align-items:center;gap:8px}.pp .ppctl button.ic{font:inherit;width:36px;height:36px;border-radius:50%;border:1px solid var(--bd);background:var(--card);color:inherit;cursor:pointer;display:grid;place-items:center;transition:background .2s,color .2s,border-color .2s}.pp .ppctl button.ic:hover{background:var(--ac);color:#fff;border-color:var(--ac)}.pp .ppctl button:focus-visible,.pp .ppdots button:focus-visible{outline:2px solid var(--ac);outline-offset:2px}' +
    '.pp .ppdots{display:flex;gap:6px;flex:1;justify-content:center;flex-wrap:wrap}.pp .ppdots button{font:inherit;font-size:12px;border:1px solid var(--bd);background:var(--card);color:inherit;border-radius:999px;padding:4px 10px;cursor:pointer;transition:background .2s,color .2s}.pp .ppdots button[aria-current=true]{background:var(--ac);color:#fff;border-color:var(--ac)}.pp .pppb{height:3px;background:var(--bd);border-radius:2px;overflow:hidden}.pp .pppb i{display:block;height:100%;width:0;background:var(--ac)}' +
    '@media(max-width:700px){.pp .ppstage{min-height:480px}.pp .pphd{flex-wrap:wrap}.pp .pphd .ppct{margin-left:0}.pp .ppit{width:44%}.pp .ppall .ppit{width:56px}.pp .ppnm{font-size:34px}.pp .pphd h2{font-size:21px}.pp .ppdots button{padding:4px 8px}}' +
    '@media(prefers-reduced-motion:reduce){.pp .ppsl,.pp .ppit{animation:none!important;opacity:1!important}}'; document.head.appendChild(st);
    const s2 = document.createElement('style'); s2.id = 'pp2-css';
    s2.textContent = '@keyframes ppGl{from{opacity:0}to{opacity:1}}@keyframes ppDr{from{transform:translate(0,0) scale(1)}to{transform:translate(16px,-10px) scale(1.07)}}@keyframes ppGh{from{opacity:0;transform:translateY(34px)}to{opacity:.07;transform:none}}@keyframes ppXo{from{opacity:1;transform:none}to{opacity:0;transform:translateX(-22px)}}@keyframes ppBr{from{transform:scaleX(0)}to{transform:none}}' +
    '.pp .ppsl{position:relative;isolation:isolate}.pp .ppsl::before{content:"";position:absolute;inset:-26px -18px;z-index:-1;border-radius:20px;background:radial-gradient(ellipse 62% 55% at 16% 18%,color-mix(in srgb,var(--acc,#1A6B4A) 17%,transparent),transparent 70%),radial-gradient(ellipse 50% 50% at 88% 88%,color-mix(in srgb,var(--acc,#1A6B4A) 11%,transparent),transparent 70%);animation:ppGl 1.2s ease both,ppDr 14s ease-in-out infinite alternate}' +
    '.pp .ppsl::after{content:attr(data-g);position:absolute;right:4px;bottom:-34px;font-size:210px;line-height:1;font-weight:800;color:var(--acc,#1A6B4A);opacity:.07;z-index:-1;pointer-events:none;animation:ppGh 1.4s cubic-bezier(.22,.61,.36,1) .15s both}' +
    '.pp .ppsl.ppx{animation:ppXo .42s cubic-bezier(.4,0,.6,1) both}.pp .ppsl .ppnm,.pp .ppsl .ppbig{color:var(--acc,var(--ac))}.pp .pphd{position:relative}.pp .pphd::after{content:"";position:absolute;left:0;bottom:-1px;height:3px;width:130px;border-radius:2px;background:var(--acc,var(--ac));transform-origin:left;animation:ppBr 1s cubic-bezier(.22,.61,.36,1) .25s both}' +
    '.pp .ppit b{transition:color .3s}.pp .ppit:hover b{color:var(--acc,var(--ac))}.pp .ppdots button{position:relative;overflow:hidden}.pp .ppdots button[aria-current=true]::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:var(--p,0%);background:rgba(255,255,255,.8)}.pp .ppcnt{font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}.pp .ppstage{touch-action:pan-y;overflow-x:clip}' +
    '@media(max-width:700px){.pp .ppsl::after{font-size:120px;bottom:-14px}}@media(prefers-reduced-motion:reduce){.pp .ppsl::before,.pp .ppsl::after,.pp .pphd::after{animation:none!important}.pp .ppsl::after{opacity:.07}}';
    document.head.appendChild(s2); }
  const grupos = [...new Set(PARC.map(p => PARC_GRP[p[1]]))];
  const item = (p, d) => '<div class="ppit" style="--d:' + d.toFixed(2) + 's">' + parcLogo(p) + '<b>' + esc(p[0]) + '</b><span>' + esc(p[1]) + '</span></div>';
  const slides = [
    { t: 'Início', d: 4, c: '#1A6B4A', h: () => '<div class="ppintro"><div class="ppbig" data-n="' + PARC.length + '">0</div><h2>Nossa rede de parceiros</h2><p>Nenhum grão chega longe sozinho. Entre o campo e o destino final existe uma cadeia de empresas, e é com elas que construímos a nossa confiança. Vamos percorrer essa cadeia, área por área.</p></div>' },
    ...grupos.map((g, k) => { const L = PARC.filter(p => PARC_GRP[p[1]] === g); return { t: g, d: 1.4 + L.length * 0.5 + 3, c: L[0][2], h: () => '<div class="pphd"><div class="ppnm">' + String(k + 1).padStart(2, '0') + '</div><div><h2>' + esc(g) + '</h2><p>' + esc(PARC_DESC[g] || '') + '</p></div><div class="ppct">' + L.length + (L.length === 1 ? ' empresa' : ' empresas') + '</div></div><div class="pplg2">' + L.map((p, i) => item(p, 1 + i * 0.5)).join('') + '</div>' }; }),
    { t: 'Toda a rede', all: 1, c: '#1A6B4A', d: 1 + PARC.length * 0.08 + 3.5, h: () => '<div class="pphd"><div class="ppnm">' + PARC.length + '</div><div><h2>Uma rede, ' + PARC.length + ' parceiros</h2><p>Do campo ao destino final, juntos.</p></div></div><div class="pplg2">' + PARC.map((p, i) => '<div class="ppit" title="' + esc(p[0]) + '" style="--d:' + (0.3 + i * 0.08).toFixed(2) + 's">' + parcLogo(p) + '</div>').join('') + '</div>' }
  ];
  const ICO = { prev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>', next: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>', pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>', play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.500v15l13-7.500z"/></svg>' };
  modal('<div class="qs pp"><div class="qh"><div class="lg" aria-hidden="true">GM</div><div><h3>Parceiros</h3><p class="sm mut">Gerente Max AgroBusiness Ltda · Luís Eduardo Magalhães, Bahia</p></div></div>' +
    '<div class="ppstage" aria-live="polite"></div>' +
    '<div class="ppctl" style="justify-content:flex-end"><span class="ppcnt" id="pp-cnt"></span></div>' +
    '<p class="sm mut" style="margin:0">Empresas fictícias, criadas apenas para demonstração. Nomes e logomarcas não representam empresas reais.</p>' +
    '<div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div></div>', true);
  const root = document.querySelector('.ov .pp'); if (!root) return;
  const stage = root.querySelector('.ppstage'), bar = { style: {} }, dots = [...root.querySelectorAll('.ppdots button')], playB = null;
  const rm = MV_RM(); let cur = 0, el = 0, playing = !rm;
  const setPlay = v => { playing = v; };
  let leaving = false, hov = false; const cnt = root.querySelector('#pp-cnt');
  const render = i => {
    cur = (i + slides.length) % slides.length; el = 0; bar.style.width = '0'; dots.forEach(d => d.style.setProperty('--p', '0%'));
    const sl = slides[cur];
    stage.innerHTML = '<div class="ppsl' + (sl.all ? ' ppall' : '') + '" style="--acc:' + sl.c + '" data-g="' + (sl.all ? PARC.length : cur === 0 ? '' : String(cur).padStart(2, '0')) + '">' + sl.h() + '</div>';
    stage.querySelectorAll('.ppbig[data-n]').forEach(mvCount);
    if (rm) stage.querySelectorAll('.ppit').forEach(x => { x.style.opacity = 1; });
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === cur)));
    cnt.textContent = (cur + 1) + ' / ' + slides.length; leaving = false;
  };
  const go = i => {
    if (leaving) return; const o = stage.firstElementChild;
    if (o && !rm) { leaving = true; o.classList.add('ppx'); setTimeout(() => { if (document.body.contains(root)) render(i); }, 430); } else render(i);
  };
  setPlay(playing); render(0);
  stage.addEventListener('mouseenter', () => { hov = true; }); stage.addEventListener('mouseleave', () => { hov = false; });
  let sx = null; stage.addEventListener('pointerdown', e => { sx = e.clientX; }); stage.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) go(cur + (e.clientX < sx ? 1 : -1)); sx = null; });
  const tick = setInterval(() => {
    if (!document.body.contains(root)) { clearInterval(tick); document.removeEventListener('keydown', key); return; }
    if (!playing || leaving || hov) return;
    el += 0.1; const D = slides[cur].d; bar.style.width = Math.min(100, el / D * 100) + '%'; 
    if (el >= D) { go(cur + 1); }
  }, 100);
  function key(e) { if (!document.body.contains(root)) return; if (e.key === 'ArrowRight') { go(cur + 1); } else if (e.key === 'ArrowLeft') { go(cur - 1); } else if (e.key === ' ' && document.activeElement && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); setPlay(!playing); } }
  document.addEventListener('keydown', key);
  dots.forEach(d => d.addEventListener('click', () => { if (!rm) setPlay(true); go(+d.dataset.i); }));
  mvReveal(root, '.qh');
}
function videoInst(){
  if (!document.getElementById('qs-css')) quemSomos(true);
  if (!document.getElementById('vi-css')) {
    const st = document.createElement('style'); st.id = 'vi-css';
    st.textContent = '.vi .vw{position:relative;width:100%;max-width:min(100%,calc(62vh*1.7778));margin:0 auto;aspect-ratio:16/9;background:#000;border-radius:14px;overflow:hidden}.vi video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;display:block}' +
    '.vi .vpl{position:absolute;inset:0;display:grid;place-items:center;border:0;background:rgba(0,0,0,.28);cursor:pointer;transition:opacity .25s;padding:0}.vi .vpl[hidden]{display:none}.vi .vpl span{width:76px;height:76px;border-radius:50%;background:rgba(255,255,255,.95);display:grid;place-items:center;box-shadow:0 8px 30px rgba(0,0,0,.4);transition:transform .2s}.vi .vpl:hover span{transform:scale(1.08)}.vi .vpl:focus-visible{outline:3px solid #F2B544;outline-offset:-3px}.vi .vpl svg{margin-left:5px}' +
    '.vi .vme{position:absolute;inset:0;display:none;place-items:center;text-align:center;color:#fff;padding:20px;background:#111;font-size:14px}.vi .vme.on{display:grid}';
    document.head.appendChild(st);
  }
  modal('<div class="qs vi"><div class="qh"><div class="lg" aria-hidden="true">GM</div><div><h3>Vídeo Institucional</h3><p class="sm mut">Gerente Max AgroBusiness Ltda · Luís Eduardo Magalhães, Bahia</p></div></div>' +
    '<div class="vw"><video id="vi-v" controls playsinline preload="metadata" aria-label="Vídeo institucional da Gerente Max AgroBusiness"><source src="gerente-max-50s.mp4" type="video/mp4">Seu navegador não reproduz este vídeo.</video>' +
    '<button type="button" class="vpl" id="vi-pl" aria-label="Reproduzir vídeo"><span><svg width="30" height="30" viewBox="0 0 24 24" fill="#14573C" aria-hidden="true"><path d="M7 4.500v15l13-7.500z"/></svg></span></button>' +
    '<div class="vme" id="vi-er" role="alert">Não foi possível carregar o vídeo.</div></div>' +
    '<div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div></div>', true);
  const v = document.getElementById('vi-v'), pl = document.getElementById('vi-pl'), er = document.getElementById('vi-er'); if (!v) return;
  const go = () => { const p = v.play(); if (p && p.catch) p.catch(() => { pl.hidden = false; }); };
  pl.addEventListener('click', go);
  v.addEventListener('play', () => { pl.hidden = true; });
  v.addEventListener('pause', () => { if (!v.ended) pl.hidden = false; });
  v.addEventListener('ended', () => { pl.hidden = false; });
  v.addEventListener('error', () => { er.classList.add('on'); pl.hidden = true; });
  v.querySelector('source').addEventListener('error', () => { er.classList.add('on'); pl.hidden = true; });
}
function closeModal(){
  document.querySelectorAll('.ov video').forEach(v => { try { v.pause(); v.removeAttribute('src'); v.querySelectorAll('source').forEach(x => x.remove()); v.load(); } catch (e) {} });
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  document.querySelectorAll('.ov').forEach(x => {
    const prev = x._prev; x.removeAttribute('data-cplock');
    if (reduce) x.remove();
    else { x.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); x.querySelectorAll('[name]').forEach(e => e.removeAttribute('name')); x.classList.remove('ov', 'swap'); x.classList.add('ovx'); setTimeout(() => x.remove(), 240); }
    if (prev && prev.focus && document.body.contains(prev) && !document.querySelector('.ov')) { try { prev.focus({ preventScroll: true }); } catch (e) {} }
  });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function fieldHTML(f, v){
  const id = 'f_' + f.k, cl = f.w ? ' class="w2"' : '';
  if (f.t === 'check') return '<label class="ck"><input type="checkbox" id="' + id + '" ' + (v ? 'checked' : '') + '> ' + esc(f.l) + '</label>';
  let inp;
  if (f.t === 'select') inp = '<select id="' + id + '">' + f.o.map(o => { const a = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(a[0]) + '" ' + (String(a[0]) === String(v) ? 'selected' : '') + '>' + esc(a[1]) + '</option>'; }).join('') + '</select>';
  else if (f.t === 'area') inp = '<textarea id="' + id + '" rows="3">' + esc(v) + '</textarea>';
  else inp = '<input id="' + id + '" type="text" value="' + esc(v == null ? '' : v) + '" ' + (f.ro ? 'readonly' : '') + '>';
  return '<label' + cl + '>' + esc(f.l) + inp + '</label>';
}
function formModal(title, fields, vals, onSave, wide, extraBtns){
  modal('<h3>' + esc(title) + '</h3><div class="fgrid">' + fields.map(f => fieldHTML(f, vals[f.k])).join('') + '</div><div class="mf">' + (extraBtns || '') + '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn pri" id="fmok">Salvar</button></div>', wide);
  $('#fmok').onclick = () => {
    const o = {};
    for (const f of fields) { const el = $('#f_' + f.k); o[f.k] = f.t === 'check' ? el.checked : f.t === 'number' ? numIn(el.value) : el.value; }
    const err = onSave(o); if (err) toast(err, 'err'); else { closeModal(); save(); render(); }
  };
}

/* ---------- Navegação ---------- */
const NAV = [['painel', 'Painel'], ['sec', 'Processos'], ['entrada', 'Compras · Entrada de NF-e'], ['saida', 'Vendas · Saída de NF-e'], ['estoque', 'Estoque e silos'], ['risco', 'Risco dos silos'], ['financeiro', 'Financeiro'], ['fiscal', 'Fiscal'], ['sec', 'Parametrização'], ['operacoes', 'Operações fiscais'], ['cadastros', 'Cadastros'], ['config', 'Empresa e sistema']];
function route(){ const h = location.hash.replace('#', ''); return NAV.some(n => n[0] === h) ? h : 'painel'; }
function go(r){ if (location.hash === '#' + r) render(); else location.hash = r; }
function renderNav(){
  const r = route();
  const IC = { painel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>', entrada: '<path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>', saida: '<path d="M12 15V3m0 0L8 7m4-4l4 4"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>', estoque: '<path d="M4 8l8-4 8 4v10l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v10"/>', risco: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>', financeiro: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>', fiscal: '<path d="M7 3h8l4 4v14H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>', operacoes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>', cadastros: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.3c2.2.7 3.5 2.6 3.5 5.7"/>', config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>' };
  const svg = k => '<svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  $('#sb').innerHTML = '<div class="lg"><span class="lgs" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1f7a3d"/><path d="M21.5 11.2A7 7 0 1016 23c2.4 0 4.3-1 5.5-2.6V16H16" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="lgt"><b>GerenteMAX</b><small>AgroBusiness</small></span></div>' +
    NAV.map(n => {
      if (n[0] === 'sec') return '<div class="sec"><span>' + n[1] + '</span></div>';
      const on = r === n[0], sub = n[3];
      const lab = '<span class="in">' + svg(n[0]) + '<span class="lb">' + n[1] + '</span></span>';
      if (sub && sub.length) {
        const op = window.SB_OPEN && window.SB_OPEN[n[0]];
        return '<div class="grp' + (op ? ' open' : '') + '"><a class="it has' + (on ? ' on' : '') + '" tabindex="0" role="button" title="' + esc(n[1]) + '" aria-label="' + esc(n[1]) + '" aria-expanded="' + (op ? 'true' : 'false') + '" data-r="' + n[0] + '" onclick="sbTog(this)">' + lab + '<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a><div class="subw"><div class="subi">' +
          sub.map((c, i) => '<a class="sub' + (r === c[0] ? ' on' : '') + '" tabindex="0" role="link" style="--i:' + i + '" onclick="go(\'' + c[0] + '\');document.getElementById(\'sb\').classList.remove(\'open\')">' + esc(c[1]) + '</a>').join('') + '</div></div></div>';
      }
      return '<a class="it' + (on ? ' on' : '') + '" tabindex="0" role="link" title="' + esc(n[1]) + '" aria-label="' + esc(n[1]) + '"' + (on ? ' aria-current="page"' : '') + ' data-r="' + n[0] + '" onclick="go(\'' + n[0] + '\');document.getElementById(\'sb\').classList.remove(\'open\')">' + lab + '</a>';
    }).join('') + '<a class="it" tabindex="0" role="button" id="sb-quem" title="Quem Somos" aria-label="Quem Somos" onclick="document.getElementById(\'sb\').classList.remove(\'open\');quemSomos()"><span class="in"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 20h10"/><path d="M10 20c5.500-2.500.8-6.400 3-10"/><path d="M9.500 9.400c1.100.8 1.800 2.200 2.300 3.700-2 .4-3.500.4-4.800-.3-1.200-.6-2.300-1.900-3-4.200 2.800-.5 4.400 0 5.500.8z"/><path d="M14.100 6a7 7 0 0 0-1.100 4c1.900-.1 3.300-.6 4.300-1.400 1-1 1.600-2.300 1.700-4.600-2.700.1-4 1-4.900 2z"/></svg><span class="lb">Quem Somos</span></span></a>' + '<a class="it" tabindex="0" role="button" id="sb-parc" title="Parceiros" aria-label="Parceiros" onclick="document.getElementById(\'sb\').classList.remove(\'open\');parceiros()"><span class="in"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/></svg><span class="lb">Parceiros</span></span></a>' + '<a class="it" tabindex="0" role="button" id="sb-vid" title="Vídeo Institucional" aria-label="Vídeo Institucional" aria-haspopup="dialog" onclick="document.getElementById(\'sb\').classList.remove(\'open\');videoInst()"><span class="in"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9.500v5l4.500-2.500z"/></svg><span class="lb">Vídeo Institucional</span></span></a>' + '<a class="it" tabindex="0" role="button" id="sb-calc" title="Calculadora de Preço" aria-label="Calculadora de Preço" aria-haspopup="dialog" onclick="document.getElementById(\'sb\').classList.remove(\'open\');window.CalculadoraPreco&&CalculadoraPreco.abrir({gatilho:this})"><span class="in"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/></svg><span class="lb">Calculadora de Preço</span></span></a><a class="it sair" tabindex="0" role="button" title="Sair" aria-label="Sair do sistema" onclick="document.getElementById(\'sb\').classList.remove(\'open\');window.Auth&&Auth.sair()">' + '<span class="in"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.500v9.500"/><path d="M17.700 6.300a8.200 8.200 0 11-11.400 0"/></svg><span class="lb">Sair</span></span></a>';
  $('#ttl').textContent = (NAV.find(n => n[0] === r) || [0, ''])[1];
  $('#regsel').innerHTML = '<span class="sm mut">Regime:</span> <select onchange="setRegime(this.value)"><option value="SN" ' + (regime() === 'SN' ? 'selected' : '') + '>Simples Nacional</option><option value="LP" ' + (regime() === 'LP' ? 'selected' : '') + '>Lucro Presumido/Real</option></select> <button class="btn dg" onclick="zerarPainel()">Zerar Painel</button>';
}
function zerarPainel(){ modal('<h3>Zerar Painel?</h3><p>Todas as telas serão zeradas: notas de entrada e saída, estoque e silos, movimentações, financeiro, fiscal, fornecedores, clientes, produtos e grupos. Esta ação não pode ser desfeita.</p><p class="sm mut">Permanecem apenas a parametrização: dados da empresa, regime, silos (estrutura) e operações fiscais.</p><div class="mf"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn dg" onclick="doZerar()">Sim, zerar tudo</button></div>'); }
function doZerar(){ Object.assign(DB, { notas: [], est: [], movs: [], titulos: [], fornecedores: [], clientes: [], produtos: [], grupos: [], seq: { nfe: 1, lote: 1, prod: 1, ent: 1 } }); W = null; S = null; CAD = 'fornecedores'; save(); closeModal(); go('painel'); render(); toast('Painel zerado: todas as telas estão vazias.'); }
function setRegime(v){ DB.empresa.regime = v; save(); render(); toast('Regime alterado para ' + regNome() + '. Cálculos e CSTs atualizados.'); }
function render(){
  renderNav();
  const r = route(), v = $('#view');
  try { v.innerHTML = ({ painel: vPainel, entrada: vEntrada, saida: vSaida, estoque: vEstoque, risco: vRisco, financeiro: vFinanceiro, fiscal: vFiscal, operacoes: vOperacoes, cadastros: vCadastros, config: vConfig })[r](); } catch (e) { v.innerHTML = '<div class="box e">Erro ao montar a tela: ' + esc(e.message) + '</div>'; console.error(e); }
  if (r === 'operacoes') simRun();
  if (r === 'estoque') posAtualiza();
}
window.addEventListener('hashchange', render);

/* ---------- Estoque: agregações ---------- */
// Disponibilidade única (integridade.js): 'lib' = livre para a operação (mercado interno, ou exportação quando ext=true).
function stockProd(pid, ext, usado){ const d = estoqueDisp(DB.est, pid, usado); return { kg: d.fisico, res: d.reservado, fe: d.fimEspecifico, lib: ext ? d.dispExp : d.dispMI, libTotal: d.dispTotalLivre, comprometido: d.comprometido }; }
function siloAtual(id){ const p = DB.est.filter(e => e.local === id && e.kg > 0); const kg = p.reduce((a, e) => a + e.kg, 0), res = p.reduce((a, e) => a + e.resKg, 0); const prods = [...new Set(p.map(e => e.prodId))]; return { kg, res, prods }; }
function addMov(tipo, e, kg, nf, extra){ DB.movs.unshift(Object.assign({ id: uid('M'), data: today(), tipo, prodId: e.prodId, local: e.local, lote: e.lote, kg, nf: nf || '—' }, extra || {})); }

/* ---------- Painel ---------- */

function vPainel(){
  const tot = DB.est.reduce((a, e) => a + e.kg, 0), res = DB.est.reduce((a, e) => a + e.resKg, 0);
  const cap = DB.silos.filter(s => s.tipo === 'SILO').reduce((a, s) => a + s.capKg, 0);
  const grao = DB.est.filter(e => prodById(e.prodId) && prodById(e.prodId).grao).reduce((a, e) => a + e.kg, 0);
  const ab = t => DB.titulos.filter(x => x.tipo === t && x.status === 'Aberto').reduce((a, x) => a + x.valor, 0);
  const nE = DB.notas.filter(n => n.dir === 'E').length, nS = DB.notas.filter(n => n.dir === 'S').length;
  const silos = DB.silos.filter(s => s.tipo === 'SILO').map(s => { const a = siloAtual(s.id); const p = a.prods.map(i => prodById(i) ? prodById(i).nome.split(' (')[0] : '').join(', ') || 'vazio'; return '<div class="silo" style="cursor:pointer" title="Ver detalhes do silo" onclick="siloModal(\'' + s.id + '\')"><h4>' + esc(s.nome) + ' <span class="mut sm">· ' + esc(p) + '</span></h4><div class="bar"><i style="width:' + Math.min(100, a.kg / s.capKg * 100) + '%"></i></div><div class="sm mut" style="margin-top:4px">' + kgf(a.kg) + ' de ' + kgf(s.capKg) + ' (' + nf(a.kg / s.capKg * 100, 0) + '%) · reservado ' + kgf(a.res) + '</div></div>'; }).join('');
  return '<div class="grid g4"><div class="kpi"><div class="l">Grãos em estoque</div><div class="v">' + nq(grao / 1000, 1) + '</div><div class="s">' + scf(grao) + '</div></div>' +
    '<div class="kpi"><div class="l">Reservado p/ venda futura</div><div class="v">' + nq(res / 1000, 1) + '</div><div class="s">' + scf(res) + '</div></div>' +
    '<div class="kpi"><div class="l">Ocupação dos ' + DB.silos.filter(s => s.tipo === 'SILO').length + ' silos</div><div class="v">' + nf(grao / cap * 100, 0) + '%</div><div class="s">capacidade ' + nf(cap / 1000, 0) + ' t</div></div>' +
    '<div class="kpi"><div class="l">A pagar (aberto)</div><div class="v">' + brl(ab('P')) + '</div></div>' +
    '<div class="kpi"><div class="l">A receber (aberto)</div><div class="v">' + brl(ab('R')) + '</div></div>' +
    '<div class="kpi"><div class="l">Notas lançadas</div><div class="v">' + (nE + nS) + '</div><div class="s">' + nE + ' entradas · ' + nS + ' saídas</div></div></div>' +
    '<div class="card" style="margin-top:14px"><h3>Silos</h3><div class="grid g3">' + silos + '</div></div>' +
    '<div class="card"><h3>Últimas movimentações de estoque</h3><div class="tw"><table><tr><th>Data</th><th>Tipo</th><th>Produto</th><th>Local</th><th>Lote</th><th class="n">Qtd (kg)</th><th>NF</th><th>Origem do Produto</th><th>Conferente</th></tr>' +
    (DB.movs.slice(0, 8).map(m => '<tr><td>' + fdate(m.data) + '</td><td>' + esc(m.tipo) + '</td><td>' + esc(prodById(m.prodId) ? prodById(m.prodId).nome : '') + '</td><td>' + esc(localNome(m.local)) + '</td><td>' + esc(m.lote) + '</td><td class="n">' + nf(m.kg, 0) + '</td><td>' + esc(m.nf) + '</td><td>' + esc(m.origem || '—') + '</td><td>' + esc(m.conf || '—') + '</td></tr>').join('') || '<tr><td colspan="9" class="mut">Sem movimentações.</td></tr>') + '</table></div></div>' +
    '<div class="box i">Dados de cadastro e saldo inicial são fictícios, para demonstração. Fluxo: <b>Compras</b> (importe uma NF-e e siga as 7 etapas) → <b>Estoque</b> → <b>Vendas</b> → <b>Financeiro</b> / <b>Fiscal</b>.</div>';
}

/* ---------- Estoque ---------- */
function vEstoque(){
  const silos = DB.silos.filter(s => s.tipo === 'SILO').map(s => { const a = siloAtual(s.id); const p = a.prods.map(i => prodById(i).nome.split(' (')[0]).join(', ') || 'vazio'; const pr = a.kg ? a.res / s.capKg * 100 : 0, pl = (a.kg - a.res) / s.capKg * 100; const L = (l, v, x, b) => '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid var(--bd)"><span class="mut">' + l + '</span><span style="text-align:right">' + (b ? '<b>' + v + '</b>' : v) + (x ? ' <span class="mut">· ' + x + '</span>' : '') + '</span></div>';
    return '<div class="silo" style="cursor:pointer" title="Ver detalhes do silo" onclick="siloModal(\'' + s.id + '\')"><h4>' + esc(s.nome) + ' <span class="tag ' + (a.kg ? '' : 'i') + '">' + esc(p) + '</span></h4><div class="bar"><i style="width:' + pl + '%"></i><i class="rs" style="left:' + pl + '%;width:' + pr + '%"></i></div><div class="sm" style="margin-top:8px">' + L('Ocupação', nf(a.kg / s.capKg * 100, 1) + '%', 'cap. ' + kgf(s.capKg), 1) + L('Total armazenado', kgf(a.kg), scf(a.kg), 1) + L('Livre p/ venda', kgf(a.kg - a.res), scf(a.kg - a.res)) + L('Reservado', kgf(a.res), scf(a.res)) + L('Espaço livre', kgf(s.capKg - a.kg), scf(s.capKg - a.kg)) + '</div></div>'; }).join('');
  const pos = posRowsHTML();
  const alm = DB.est.filter(e => e.local === 'ALM' && e.kg > 0).length;
  const lg = (c, t) => '<span style="display:inline-flex;align-items:center;gap:6px"><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:' + c + '"></i>' + t + '</span>';
  return '<div class="row sm" style="gap:16px;margin-bottom:10px"><b>Legenda da barra:</b>' + lg('var(--ac)', 'Livre para venda') + lg('#d9a21b', 'Reservado') + lg('var(--bd)', 'Espaço livre') + '</div><div class="grid g3">' + silos + '</div><div class="card" style="margin-top:14px"><h3>Posições de estoque (lote × local)</h3>' + posFiltrosHTML() + '<div class="tw"><table><thead><tr><th>Lote</th><th>Produto</th><th>Local</th><th class="n">Total kg</th><th class="n">Reservado kg</th><th class="n">Livre kg</th><th class="n">Preço-alvo</th><th></th><th>Entrada</th><th></th></tr></thead><tbody id="pos_tb">' + pos + '</tbody></table></div>' + (alm ? '<div class="sm mut" style="margin-top:6px">Itens de uso e consumo (almoxarifado) são controlados em unidades da NF.</div>' : '') + '</div>';
}

/* ---------- Estoque: filtros das posições ---------- */
window.POSF = window.POSF || { prod: '', local: '', lote: '', sit: '' };
function posLista(){
  const f = POSF, q = (f.lote || '').trim().toLowerCase();
  return DB.est.filter(e => e.kg > 0).filter(e => (!f.prod || e.prodId === f.prod) && (!f.local || e.local === f.local) && (!q || String(e.lote || '').toLowerCase().includes(q)) &&
    (!f.sit || (f.sit === 'res' && e.resKg > 0) || (f.sit === 'sem' && !(e.resKg > 0)) || (f.sit === 'fe' && e.fimEsp) || (f.sit === 'mi' && !e.fimEsp)));
}
function posRowsHTML(){
  const l = posLista(), tot = DB.est.filter(e => e.kg > 0).length;
  return l.map(e => { const p = prodById(e.prodId); return '<tr><td>' + esc(e.lote) + '</td><td>' + esc(p ? p.nome : '') + '</td><td>' + esc(localNome(e.local)) + '</td><td class="n">' + nf(e.kg, 0) + '</td><td class="n">' + nf(e.resKg, 0) + '</td><td class="n">' + nf(e.kg - e.resKg, 0) + '</td><td class="n">' + (e.precoAlvo ? brl(e.precoAlvo) + '/sc' : '—') + '</td><td>' + (e.fimEsp ? '<span class="tag w">fim específico exportação</span>' : '') + '</td><td>' + fdate(e.data) + '</td><td>' + (e.local !== 'ALM' ? '<button class="btn sm" onclick="editReserva(\'' + e.id + '\')">Reserva</button>' : '') + '</td></tr>'; }).join('')
    || '<tr><td colspan="10" class="mut">' + (tot ? 'Nenhuma posição encontrada para os filtros.' : 'Sem estoque.') + '</td></tr>';
}
function posFiltrosHTML(){
  const f = POSF, prods = [...new Set(DB.est.filter(e => e.kg > 0).map(e => e.prodId))].map(id => prodById(id)).filter(Boolean), locais = [...new Set(DB.est.filter(e => e.kg > 0).map(e => e.local))];
  const opt = (v, t, cur) => '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(t) + '</option>';
  return '<div class="row" style="gap:10px;margin:6px 0 10px;align-items:flex-end;flex-wrap:wrap" id="pos_flt">' +
    '<label class="sm">Produto<br><select onchange="posF(\'prod\',this.value)">' + opt('', 'Todos', f.prod) + prods.map(p => opt(p.id, p.nome, f.prod)).join('') + '</select></label>' +
    '<label class="sm">Silo / local<br><select onchange="posF(\'local\',this.value)">' + opt('', 'Todos', f.local) + locais.map(l => opt(l, localNome(l), f.local)).join('') + '</select></label>' +
    '<label class="sm">Situação<br><select onchange="posF(\'sit\',this.value)">' + opt('', 'Todas', f.sit) + opt('res', 'Com reserva', f.sit) + opt('sem', 'Sem reserva', f.sit) + opt('mi', 'Mercado interno', f.sit) + opt('fe', 'Fim específico exportação', f.sit) + '</select></label>' +
    '<label class="sm">Lote<br><input type="search" placeholder="Buscar lote" value="' + esc(f.lote) + '" oninput="posF(\'lote\',this.value)" style="width:150px"></label>' +
    '<button class="btn sm" onclick="posLimpar()">Limpar filtros</button><span class="sm mut" id="pos_n"></span></div>';
}
function posAtualiza(){ const tb = document.getElementById('pos_tb'); if (tb) tb.innerHTML = posRowsHTML(); const n = document.getElementById('pos_n'); if (n) { const t = DB.est.filter(e => e.kg > 0).length, l = posLista().length; n.textContent = l === t ? t + ' posição(ões)' : l + ' de ' + t + ' posição(ões)'; } }
function posF(k, v){ POSF[k] = v; posAtualiza(); }
function posLimpar(){ POSF.prod = POSF.local = POSF.lote = POSF.sit = ''; const r = document.getElementById('view'); if (r && typeof render === 'function') render(); }
function donutSVG(parts, centro, sub){
  const R = 70, C = 2 * Math.PI * R, tot = parts.reduce((a, x) => a + x.v, 0); let off = 0;
  const arcs = parts.filter(p => p.v > 0).map(p => { const len = p.v / tot * C; const s = '<circle class="dn" data-k="' + p.k + '" data-tip="' + esc(p.tip) + '" cx="100" cy="100" r="' + R + '" fill="none" stroke="' + p.c + '" stroke-width="28" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)" style="cursor:pointer;transition:stroke-width .15s,opacity .15s"/>'; off += len; return s; }).join('');
  return '<svg viewBox="0 0 200 200" width="230" height="230" role="img"><circle cx="100" cy="100" r="' + R + '" fill="none" stroke="var(--bd)" stroke-width="28"/>' + arcs + '<text id="dn_c" x="100" y="98" text-anchor="middle" font-size="26" font-weight="700" fill="var(--tx)">' + centro + '</text><text id="dn_s" x="100" y="120" text-anchor="middle" font-size="11" fill="var(--mut)">' + sub + '</text></svg>';
}
function donutHover(root, centro0, sub0){
  let tip = document.getElementById('dn_tip'); if (!tip) { tip = document.createElement('div'); tip.id = 'dn_tip'; tip.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;background:var(--tx);color:var(--card);padding:6px 9px;border-radius:7px;font-size:12px;line-height:1.4;max-width:260px;display:none;box-shadow:0 4px 14px rgba(0,0,0,.25)'; document.body.appendChild(tip); }
  const arcs = [...root.querySelectorAll('circle.dn')], cEl = root.querySelector('#dn_c'), sEl = root.querySelector('#dn_s');
  const reset = () => { arcs.forEach(c => { c.setAttribute('stroke-width', 28); c.style.opacity = 1; }); root.querySelectorAll('[data-hl].on').forEach(e => e.classList.remove('on')); cEl.textContent = centro0; sEl.textContent = sub0; tip.style.display = 'none'; };
  const hl = (el, ev) => {
    const keys = (el.dataset.hl || el.dataset.k || '').split(','); reset();
    arcs.forEach(c => { const on = keys.includes(c.dataset.k); c.setAttribute('stroke-width', on ? 34 : 28); c.style.opacity = on ? 1 : .35; });
    root.querySelectorAll('[data-hl]').forEach(e => { if (e === el) e.classList.add('on'); });
    if (el.dataset.c) { cEl.textContent = el.dataset.c; sEl.textContent = el.dataset.s || ''; }
    if (el.dataset.tip) { tip.textContent = el.dataset.tip; tip.style.display = 'block'; const w = tip.offsetWidth; tip.style.left = Math.min(window.innerWidth - w - 8, ev.clientX + 14) + 'px'; tip.style.top = (ev.clientY + 16) + 'px'; }
  };
  root.addEventListener('mouseover', ev => { const el = ev.target.closest('[data-tip]'); if (el && root.contains(el)) hl(el, ev); });
  root.addEventListener('mousemove', ev => { const el = ev.target.closest('[data-tip]'); if (el && tip.style.display === 'block') { const w = tip.offsetWidth; tip.style.left = Math.min(window.innerWidth - w - 8, ev.clientX + 14) + 'px'; tip.style.top = (ev.clientY + 16) + 'px'; } });
  root.addEventListener('mouseout', ev => { const el = ev.target.closest('[data-tip]'); if (el && !(ev.relatedTarget && el.contains(ev.relatedTarget))) reset(); });
  root.addEventListener('click', ev => { const el = ev.target.closest('[data-tip]'); if (el) hl(el, ev); });
  const obs = new MutationObserver(() => { if (!document.body.contains(root)) { tip.style.display = 'none'; obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true });
}
function siloModal(id){
  const s = DB.silos.find(x => x.id === id); if (!s) return;
  const a = siloAtual(id), livreVenda = a.kg - a.res, livreEsp = Math.max(0, s.capKg - a.kg), pct = a.kg / s.capKg * 100;
  const prod = a.prods.map(i => prodById(i) ? prodById(i).nome : '').join(', ') || 'Sem produto';
  const pos = DB.est.filter(e => e.local === id && e.kg > 0), mv = DB.movs.filter(m => m.local === id).slice(0, 6);
  const tipDe = (n, v) => n + ': ' + kgf(v) + ' · ' + scf(v) + ' · ' + nf(v / s.capKg * 100, 1) + '% da capacidade';
  const leg = (k, c, n, v) => '<div class="svl hv" style="align-items:center" data-k="' + k + '" data-hl="' + k + '" data-c="' + nf(v / s.capKg * 100, 1) + '%" data-s="' + n.toLowerCase() + '" data-tip="' + esc(tipDe(n, v)) + '"><span><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:' + c + ';vertical-align:middle;margin-right:6px"></i>' + n + '</span><b>' + kgf(v) + ' <span class="sm mut">· ' + nf(v / s.capKg * 100, 1) + '%</span></b></div>';
  modal('<div class="row sp" style="margin-bottom:10px"><div><h3 style="margin:0">' + esc(s.nome) + '</h3><div class="sm mut">' + esc(prod) + '</div></div><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>' +
    '<div style="max-height:65vh;overflow-y:auto;padding-right:6px"><div class="row" style="gap:24px;align-items:center;justify-content:center;flex-wrap:wrap"><div style="text-align:center">' + donutSVG([{ k: 'v', v: livreVenda, c: 'var(--ac)', tip: tipDe('Livre para venda', livreVenda) }, { k: 'r', v: a.res, c: 'var(--mut)', tip: tipDe('Reservado', a.res) }, { k: 'e', v: livreEsp, c: 'var(--bd)', tip: tipDe('Espaço livre', livreEsp) }], nf(pct, 1) + '%', 'ocupado') + '</div><div style="min-width:300px;flex:1;max-width:460px">' +
    '<div class="svl hv" data-hl="v,r,e" data-c="' + kgf(s.capKg) + '" data-s="capacidade total" data-tip="Capacidade total do silo: ' + kgf(s.capKg) + ' · ' + scf(s.capKg) + '"><span>Capacidade total</span><b>' + kgf(s.capKg) + '</b></div><div class="svl hv" data-hl="v,r" data-c="' + nf(pct, 1) + '%" data-s="ocupado" data-tip="Total armazenado: ' + kgf(a.kg) + ' · ' + scf(a.kg) + ' · ' + nf(pct, 1) + '% da capacidade"><span>Total armazenado</span><b>' + kgf(a.kg) + ' <span class="sm mut">· ' + scf(a.kg) + '</span></b></div>' +
    leg('v', 'var(--ac)', 'Livre para venda', livreVenda) + leg('r', 'var(--mut)', 'Reservado', a.res) + leg('e', 'var(--bd)', 'Espaço livre', livreEsp) + '</div></div>' +
    '<h4 style="margin:14px 0 6px">Lotes no silo (' + pos.length + ')</h4><div class="tw"><table class="erpt"><thead><tr><th>Lote</th><th>Produto</th><th class="n">Total kg</th><th class="n">Reservado kg</th><th class="n">Livre kg</th><th class="n">Preço-alvo</th><th>Entrada</th><th></th></tr></thead><tbody>' +
    (pos.map(e => { const p = prodById(e.prodId); return '<tr class="hv" data-hl="v,r" data-tip="Lote ' + esc(e.lote) + ': ' + nf(e.kg, 0) + ' kg (' + nf(e.kg / s.capKg * 100, 1) + '% da capacidade) · reservado ' + nf(e.resKg, 0) + ' kg · livre ' + nf(e.kg - e.resKg, 0) + ' kg"><td>' + esc(e.lote) + '</td><td>' + esc(p ? p.nome : '') + '</td><td class="n">' + nf(e.kg, 0) + '</td><td class="n">' + nf(e.resKg, 0) + '</td><td class="n">' + nf(e.kg - e.resKg, 0) + '</td><td class="n">' + (e.precoAlvo ? brl(e.precoAlvo) + '/sc' : '—') + '</td><td>' + fdate(e.data) + '</td><td>' + (e.fimEsp ? '<span class="tag w">fim específico exportação</span>' : '') + '</td></tr>'; }).join('') || '<tr><td colspan="8" class="mut">Silo sem estoque.</td></tr>') + '</tbody></table></div>' +
    '<h4 style="margin:14px 0 6px">Últimas movimentações do silo</h4><div class="tw"><table class="erpt"><thead><tr><th>Data</th><th>Tipo</th><th>Produto</th><th>Lote</th><th class="n">Qtd (kg)</th><th>NF</th></tr></thead><tbody>' +
    (mv.map(m => '<tr><td>' + fdate(m.data) + '</td><td>' + esc(m.tipo) + '</td><td>' + esc(prodById(m.prodId) ? prodById(m.prodId).nome : '') + '</td><td>' + esc(m.lote) + '</td><td class="n">' + nf(m.kg, 0) + '</td><td>' + esc(m.nf) + '</td></tr>').join('') || '<tr><td colspan="6" class="mut">Sem movimentações.</td></tr>') + '</tbody></table></div></div>', true);
  const md = document.querySelector('.ov .md'); if (md) { md.style.width = 'min(900px,100%)'; donutHover(md, nf(pct, 1) + '%', 'ocupado'); }
}
function editReserva(id){
  const e = DB.est.find(x => x.id === id);
  formModal('Reserva — ' + e.lote + ' · ' + localNome(e.local), [{ k: 'res', l: 'Quantidade reservada (kg) — máx. ' + nf(e.kg, 0), t: 'number' }, { k: 'preco', l: 'Preço-alvo de venda (R$ por sc de 60 kg)', t: 'number' }], { res: e.resKg, preco: e.precoAlvo }, o => {
    if (o.res < 0 || o.res > e.kg) return 'A reserva deve estar entre 0 e ' + nf(e.kg, 0) + ' kg.';
    const dif = o.res - e.resKg; e.resKg = o.res; e.precoAlvo = o.preco; if (dif) addMov(dif > 0 ? 'RESERVA' : 'LIBERAÇÃO DE RESERVA', e, Math.abs(dif)); });
}

/* ---------- Risco dos silos ---------- */
function vRisco(){
  const ST = { s: { c: '#2E9E5B', bg: '#E4F5EA', t: 'SEGURO' }, a: { c: '#C98A12', bg: '#FDF1D8', t: 'ATENÇÃO' }, r: { c: '#D64545', bg: '#FBE7E7', t: 'CRÍTICO' }, x: { c: '#647484', bg: '#EDF1F5', t: 'INDEFINIDO' } };
  const faixa = p => p > 90 ? 'r' : p > 70 ? 'a' : 's';
  const silos = DB.silos.filter(s => s.tipo === 'SILO').map(s => {
    const a = siloAtual(s.id), cap = Number(s.capKg), nome = String(s.nome || s.id).toUpperCase();
    if (!isFinite(cap) || cap <= 0 || s.capKg == null || s.capKg === '' || typeof s.capKg === 'boolean') return { nome, st: 'x', pct: null, txt: '· capacidade inválida ou não informada — não é possível calcular a ocupação. Corrija em Cadastros.' };
    const pct = a.kg / cap * 100, livre = cap - a.kg;
    const zona = { s: 'na zona segura', a: 'na zona de atenção', r: 'na zona crítica' }[faixa(pct)];
    return { nome, st: faixa(pct), pct, txt: '· livre ' + nf(livre, 0) + ' kg — ' + zona + (livre <= 0 ? ', não recebe mais carga' : '') };
  });
  const seg = (w, c, t, last) => '<div style="flex:' + w + ';background:' + c + ';height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px;letter-spacing:.04em;min-width:0">' + t + '</div>';
  const esc2 = (p, a, tr) => '<span style="position:absolute;left:' + p + '%;transform:' + tr + ';' + a + '">' + p + '%</span>';
  const blocos = silos.map(s => { const k = ST[s.st], pp = s.pct == null ? null : Math.max(0, Math.min(100, s.pct));
    return '<div style="background:#fff;border:1px solid #E3E9EF;border-radius:16px;padding:24px;margin-bottom:20px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:34px"><b style="font-size:18px">' + esc(s.nome) + '</b><span style="background:' + k.bg + ';color:' + k.c + ';font-weight:700;font-size:12px;letter-spacing:.05em;padding:5px 14px;border-radius:999px">' + k.t + '</span></div>' +
      '<div style="padding:0 8px"><div style="position:relative">' +
      (pp == null ? '' : '<div style="position:absolute;left:' + pp + '%;top:-16px;transform:translateX(-50%);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:11px solid #18263A"></div>') +
      '<div style="display:flex;gap:4px">' + seg(70, '#3FAE6A', 'SEGURO') + seg(20, '#F2B544', 'ATENÇÃO') + seg(10, '#D64545', '') + '</div>' +
      (pp == null ? '' : '<div style="position:absolute;top:0;bottom:0;left:' + pp + '%;width:3px;margin-left:' + (pp >= 100 ? '-3px' : '-1px') + ';background:#fff"></div>') +
      '<div style="position:relative;height:22px;margin-top:8px;font-size:12px;color:#647484"><span style="position:absolute;left:0">0%</span>' + esc2(70, '', 'translateX(-50%)') + esc2(90, '', 'translateX(-50%)') + '<span style="position:absolute;right:0">100%</span></div></div></div>' +
      '<div style="margin-top:10px;font-size:14px;color:#3A4A5C">' + (s.pct == null ? '' : '<b style="color:' + k.c + '">' + nf(s.pct, 1) + '% ocupado</b> ') + s.txt + '</div></div>'; }).join('') || '<div style="color:#647484">Nenhum silo cadastrado.</div>';
  return '<div style="background:#F7F9FB;color:#18263A;border-radius:14px;padding:clamp(16px,4vw,36px);font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif"><h2 style="margin:0;font-size:clamp(24px,4vw,32px);font-weight:800;color:#18263A">Nível de risco dos silos</h2><div style="color:#647484;margin:6px 0 28px;font-size:15px">Onde cada silo está nas faixas de segurança</div>' + blocos + '<div style="color:#647484;font-size:12px">Faixas de referência: até 70% seguro · 70–90% atenção · acima de 90% crítico</div></div>';
}

/* ---------- Financeiro ---------- */
let FIN = 'P';
function vFinanceiro(){
  const l = DB.titulos.filter(t => t.tipo === FIN).sort((a, b) => a.venc.localeCompare(b.venc)); const hj = today();
  const ab = l.filter(t => t.status === 'Aberto').reduce((a, t) => a + t.valor, 0), venc = l.filter(t => t.status === 'Aberto' && t.venc < hj).reduce((a, t) => a + t.valor, 0);
  return '<div class="tabs"><button class="' + (FIN === 'P' ? 'on' : '') + '" onclick="FIN=\'P\';render()">Contas a pagar</button><button class="' + (FIN === 'R' ? 'on' : '') + '" onclick="FIN=\'R\';render()">Contas a receber</button></div>' +
    '<div class="grid g4"><div class="kpi"><div class="l">Em aberto</div><div class="v">' + brl(ab) + '</div></div><div class="kpi"><div class="l">Vencido</div><div class="v">' + brl(venc) + '</div></div></div>' +
    '<div class="card" style="margin-top:14px"><div class="tw"><table><tr><th>Vencimento</th><th>' + (FIN === 'P' ? 'Fornecedor' : 'Cliente') + '</th><th>NF</th><th>Parcela</th><th class="n">Valor</th><th>Situação</th><th></th></tr>' +
    (l.map(t => '<tr><td>' + fdate(t.venc) + '</td><td>' + esc(t.parceiro) + '</td><td>' + esc(t.nf) + '</td><td>' + esc(t.parc) + '</td><td class="n">' + brl(t.valor) + '</td><td>' + (t.status === 'Pago' ? '<span class="tag">' + (FIN === 'P' ? 'Pago' : 'Recebido') + ' em ' + fdate(t.pagoEm) + '</span>' : t.venc < hj ? '<span class="tag e">Vencido</span>' : '<span class="tag w">Aberto</span>') + '</td><td>' + (t.status === 'Aberto' ? '<button class="btn sm" onclick="baixar(\'' + t.id + '\')">' + (FIN === 'P' ? 'Baixar pagamento' : 'Baixar recebimento') + '</button>' : '') + '</td></tr>').join('') || '<tr><td colspan="7" class="mut">Nenhum título. Os títulos são gerados ao finalizar uma nota.</td></tr>') + '</table></div></div>';
}
function baixar(id){ const t = DB.titulos.find(x => x.id === id); t.status = 'Pago'; t.pagoEm = today(); save(); render(); toast('Título baixado.'); }

/* ---------- Fiscal ---------- */
function vFiscal(){
  const ns = DB.notas.filter(n => n.status !== 'Cancelada'); const m = {};
  ns.forEach(n => n.itens.forEach(it => { const k = n.dir + ' ' + it.cfop; const x = m[k] || (m[k] = { dir: n.dir, cfop: it.cfop, q: 0, v: 0, bc: 0, icms: 0, cr: 0, difal: 0 }); x.q++; x.v += it.vProd; x.bc += it.imp.vBC; x.icms += it.imp.vICMS; x.cr += it.imp.credito; x.difal += it.imp.difal; }));
  const rows = Object.values(m).sort((a, b) => (a.dir + a.cfop).localeCompare(b.dir + b.cfop));
  const csv = 'Direção;CFOP;Itens;Valor contábil;Base ICMS;ICMS;Crédito ICMS;DIFAL\n' + rows.map(x => [x.dir === 'E' ? 'Entrada' : 'Saída', x.cfop, x.q, x.v.toFixed(2), x.bc.toFixed(2), x.icms.toFixed(2), x.cr.toFixed(2), x.difal.toFixed(2)].join(';')).join('\n');
  window._csv = csv;
  return '<div class="box i">Regime atual: <b>' + esc(regNome()) + '</b>. ' + (regime() === 'SN' ? 'No Simples Nacional o ICMS, o PIS e a COFINS são recolhidos no DAS; por isso base e valores de ICMS ficam zerados aqui. Troque o regime no topo para ver o cálculo do regime normal.' : 'Valores calculados pelo regime normal com os parâmetros de cada operação fiscal.') + '</div>' +
    '<div class="card"><div class="row sp"><h3>Resumo por CFOP</h3><button class="btn sm" onclick="copiarCSV()">Copiar CSV</button></div><div class="tw"><table><tr><th>Mov.</th><th>CFOP</th><th class="n">Itens</th><th class="n">Valor contábil</th><th class="n">Base ICMS</th><th class="n">ICMS</th><th class="n">Crédito ICMS</th><th class="n">DIFAL (est.)</th></tr>' +
    (rows.map(x => '<tr><td>' + (x.dir === 'E' ? 'Entrada' : 'Saída') + '</td><td><b>' + x.cfop + '</b></td><td class="n">' + x.q + '</td><td class="n">' + brl(x.v) + '</td><td class="n">' + brl(x.bc) + '</td><td class="n">' + brl(x.icms) + '</td><td class="n">' + brl(x.cr) + '</td><td class="n">' + brl(x.difal) + '</td></tr>').join('') || '<tr><td colspan="8" class="mut">Sem notas finalizadas.</td></tr>') + '</table></div></div>' +
    '<div class="card"><h3>Livro de notas (entradas e saídas)</h3><div class="tw"><table><tr><th>Data</th><th>Mov.</th><th>Nº/Série</th><th>Parceiro</th><th>CFOPs</th><th class="n">Valor</th><th>Status</th><th></th></tr>' +
    (ns.slice().sort((a, b) => b.emissao.localeCompare(a.emissao)).map(n => '<tr><td>' + fdate(n.emissao) + '</td><td>' + (n.dir === 'E' ? 'Entrada' : 'Saída') + '</td><td>' + esc(n.num) + '/' + esc(n.serie) + '</td><td>' + esc(n.parceiro) + '</td><td>' + [...new Set(n.itens.map(i => i.cfop))].join(', ') + '</td><td class="n">' + brl(n.vNF) + '</td><td><span class="tag">' + esc(n.status) + '</span></td><td><button class="btn sm" onclick="verNota(\'' + n.id + '\')">Ver</button></td></tr>').join('') || '<tr><td colspan="8" class="mut">Sem notas.</td></tr>') + '</table></div></div>';
}
function copiarCSV(){ try { navigator.clipboard.writeText(window._csv).then(() => toast('CSV copiado.'), () => toast('Não foi possível copiar.', 'err')); } catch (e) { toast('Não foi possível copiar.', 'err'); } }

/* ---------- Operações fiscais ---------- */
const SIM = { dir: 'E', uf: 'SP', tipoItem: 'grao', cli: 'IND', icms: true, fe: false, loteFE: false };
function opLinha(o){
  const sn = regime() === 'SN';
  const al = o.aliqMode === 'interna' ? nf(DB.empresa.aliqInt, 1) + '%' : o.aliqMode === 'inter' ? aliqInterTxt(o) : o.aliqMode === 'fixa' ? nf(o.aliqFixa, 1) + '%' : '0%';
  return { al, base: o.cst === '51' ? 'diferido ' + nf(o.difer, 0) + '%' : ['00', '20', '10', '70'].includes(o.cst) ? nf(100 - o.redBC, 0) + '%' : '—' };
}
function aliqInterTxt(o){
  const ufs = [...new Set((o.dir === 'E' ? DB.fornecedores : DB.clientes).map(x => x.uf).filter(u => u && u !== 'BA' && u !== 'EX'))];
  return ufs.map(u => u + ' ' + (o.dir === 'E' ? aliqInter(u, 'BA') : aliqInter('BA', u)) + '%').join(' · ') || '—';
}
function opCard(o, destaque){
  const l = opLinha(o), sn = regime() === 'SN';
  return '<tr class="clk" onclick="editOp(\'' + o.id + '\')"><td>' + (destaque ? '★ ' : '') + '<b>' + esc(o.codigo) + '</b></td><td class="wr">' + esc(o.nome) + '</td><td><b>' + esc(o.cfop) + '</b></td><td>' + esc(o.cst) + (o.csosn ? ' / ' + esc(o.csosn) : '') + '</td><td class="n">' + l.base + '</td><td class="n">' + l.al + '</td><td>' + esc(sn ? o.pisCstSN : o.pisCst) + '</td><td>' + (o.credito && !sn ? '<span class="tag">com crédito</span>' : o.credito ? '<span class="tag w">sem crédito (SN)</span>' : '—') + '</td></tr>';
}
function simRun(){
  const el = $('#simout'); if (!el) return;
  const ext = SIM.uf === 'EX'; let s, txt;
  if (SIM.dir === 'E') s = sugerirEntrada(DB.ops, { grao: SIM.tipoItem === 'grao', ufForn: SIM.uf, cfopForn: SIM.fe ? '6502' : '', cstForn: SIM.icms ? '00' : '51', vICMS: SIM.icms ? 1 : 0, regime: regime() });
  else s = sugerirSaida(DB.ops, { uf: ext ? 'EX' : SIM.uf, pais: ext ? 'CN' : 'BR', tipo: SIM.cli === 'TRADING' ? 'TRADING' : 'IND', habDif: SIM.cli === 'HAB' }, { fimEsp: SIM.loteFE });
  if (SIM.dir === 'E' && ext) { el.innerHTML = '<div class="box w">Importação não faz parte desta versão. Escolha uma UF brasileira.</div>'; return; }
  el.innerHTML = s.opcoes.length ? '<div class="tw"><table><tr><th>Cód.</th><th>Operação fiscal</th><th>CFOP</th><th>CST / CSOSN</th><th class="n">Base ICMS</th><th class="n">Alíq. ICMS</th><th>CST PIS/COFINS</th><th>Crédito</th></tr>' + s.opcoes.map(o => opCard(o, o.id === s.pref)).join('') + '</table></div><div class="sm mut">★ = sugestão automática do sistema. As demais são alternativas que o analista escolhe na conferência.</div>' : '<div class="box w">Nenhuma operação ativa cadastrada para esta combinação. Cadastre em "Nova operação".</div>';
}
function simSet(k, v){ SIM[k] = (v === 'true' ? true : v === 'false' ? false : v); if (k === 'dir') { SIM.uf = v === 'E' ? 'SP' : 'SP'; } render(); }
function vOperacoes(){
  const ufOpts = (extra) => UFS.concat(extra ? ['EX'] : []).map(u => '<option value="' + u + '" ' + (SIM.uf === u ? 'selected' : '') + '>' + (u === 'EX' ? 'EX — Exterior' : u) + '</option>').join('');
  const E = SIM.dir === 'E';
  const sim = '<div class="card"><h3>Simulador de operação — informe o que o sistema já sabe e veja qual operação ele aplica</h3><div class="row"><label>Movimento <select onchange="simSet(\'dir\',this.value)"><option value="E" ' + (E ? 'selected' : '') + '>Compra (entrada)</option><option value="S" ' + (!E ? 'selected' : '') + '>Venda (saída)</option></select></label>' +
    '<label>' + (E ? 'UF do fornecedor' : 'UF / país do cliente') + ' <select onchange="simSet(\'uf\',this.value)">' + ufOpts(!E) + '</select></label>' +
    (E ? '<label>Item <select onchange="simSet(\'tipoItem\',this.value)"><option value="grao" ' + (SIM.tipoItem === 'grao' ? 'selected' : '') + '>Grão (milho/soja/sorgo)</option><option value="cons" ' + (SIM.tipoItem === 'cons' ? 'selected' : '') + '>Uso e consumo</option></select></label>' +
      '<label class="row"><input type="checkbox" ' + (SIM.icms ? 'checked' : '') + ' onchange="simSet(\'icms\',this.checked?\'true\':\'false\')"> NF do fornecedor com ICMS destacado</label><label class="row"><input type="checkbox" ' + (SIM.fe ? 'checked' : '') + ' onchange="simSet(\'fe\',this.checked?\'true\':\'false\')"> Fornecedor remeteu com fim específico de exportação (CFOP 5/6.501-502)</label>'
      : '<label>Cliente <select onchange="simSet(\'cli\',this.value)"><option value="IND" ' + (SIM.cli === 'IND' ? 'selected' : '') + '>Indústria / consumidor / revenda</option><option value="TRADING" ' + (SIM.cli === 'TRADING' ? 'selected' : '') + '>Trading / comercial exportadora</option><option value="HAB" ' + (SIM.cli === 'HAB' ? 'selected' : '') + '>Destinatário habilitado ao diferimento (BA)</option></select></label>' +
      (SIM.uf === 'EX' ? '<label class="row"><input type="checkbox" ' + (SIM.loteFE ? 'checked' : '') + ' onchange="simSet(\'loteFE\',this.checked?\'true\':\'false\')"> Lote recebido com fim específico (1.501/2.501)</label>' : '')) +
    '</div><div id="simout" style="margin-top:10px"></div></div>';
  const mat = [['Compra', 'Revenda — dentro da BA', 'E01'], ['Compra', 'Revenda — fora da BA', 'E03'], ['Compra', 'Para exportação (fim específico) — dentro da BA', 'E05'], ['Compra', 'Para exportação (fim específico) — fora da BA', 'E06'], ['Compra', 'Uso e consumo — dentro da BA', 'E07'], ['Compra', 'Uso e consumo — fora da BA', 'E08'],
    ['Venda', 'Mercado interno — dentro da BA', 'S01'], ['Venda', 'Mercado interno — fora da BA (SP, TO, DF)', 'S03'], ['Venda', 'A trading p/ exportação — dentro da BA', 'S04'], ['Venda', 'A trading p/ exportação — fora da BA (ex.: Santos/SP)', 'S05'], ['Venda', 'Exportação direta (China, EUA)', 'S08'], ['Venda', 'Exportação de lote recebido com fim específico', 'S09']];
  const matriz = '<div class="card"><h3>Matriz de decisão (como o sistema responde às suas perguntas)</h3><div class="tw"><table><tr><th>Mov.</th><th>Situação</th><th>CFOP</th><th>ICMS (' + (regime() === 'SN' ? 'CSOSN' : 'CST') + ')</th><th class="n">Base ICMS</th><th class="n">Alíquota</th><th>PIS/COFINS CST</th></tr>' +
    mat.map(r => { const o = opById(r[2]); if (!o) return ''; const l = opLinha(o); return '<tr class="clk" onclick="editOp(\'' + o.id + '\')"><td>' + r[0] + '</td><td class="wr">' + r[1] + '</td><td><b>' + o.cfop + '</b></td><td>' + esc(regime() === 'SN' ? (o.csosn || '—') : o.cst) + '</td><td class="n">' + l.base + '</td><td class="n">' + l.al + '</td><td>' + esc(regime() === 'SN' ? o.pisCstSN : o.pisCst) + '</td></tr>'; }).join('') + '</table></div>' +
    '<div class="box i">Os parâmetros padrão seguem a legislação: na exportação o ICMS <b>não incide</b> (CST 41; LC 87/96 art. 3º, II) e o PIS/COFINS é <b>sem incidência</b> (CST 08). Para PIS/COFINS, CST 07 = isenta, 08 = sem incidência, 09 = suspensão. Base, alíquota e CST de cada operação são editáveis (clique na linha) — confirme com o contador.</div>' +
    '<div class="box w">Atenção reforma tributária: o art. 9º da Lei 10.925/2004 (suspensão de PIS/COFINS na venda de grãos) foi revogado pela LC 214/2025, com efeitos a partir de 01/01/2027. Revise o CST de PIS/COFINS das vendas de grãos antes dessa data.</div></div>';
  const tabela = '<div class="card"><div class="row sp"><h3>Tabela de operações fiscais (' + DB.ops.length + ')</h3><button class="btn pri" onclick="editOp()">+ Nova operação</button></div><div class="tw"><table><tr><th>Cód.</th><th>Operação</th><th>CFOP</th><th>CST / CSOSN</th><th class="n">Base</th><th class="n">Alíq.</th><th>PIS/COFINS</th><th>Crédito</th></tr>' + DB.ops.filter(o => o.ativo).map(o => opCard(o)).join('') + '</table></div></div>';
  return sim + matriz + tabela;
}
function editOp(id){
  const o = id ? opById(id) : O('N' + (DB.ops.length + 1), 'S', 'INT', 'REV', '', '', { id: uid('OP') });
  const F = [{ k: 'codigo', l: 'Código' }, { k: 'nome', l: 'Nome da operação', w: 1 }, { k: 'dir', l: 'Movimento', t: 'select', o: [['E', 'Entrada (compra)'], ['S', 'Saída (venda)']] }, { k: 'escopo', l: 'Abrangência', t: 'select', o: [['INT', 'Dentro da UF'], ['INTER', 'Fora da UF'], ['EXT', 'Exterior']] },
    { k: 'grupo', l: 'Grupo', t: 'select', o: [['REV', 'Revenda / mercado interno'], ['EXP', 'Compra p/ exportação'], ['FE', 'Venda c/ fim específico exportação'], ['LOTE', 'Formação de lote exportação'], ['EXT', 'Exportação direta'], ['CONS', 'Uso e consumo'], ['DEV', 'Devolução']] },
    { k: 'cfop', l: 'CFOP' }, { k: 'cst', l: 'CST ICMS (regime normal)' }, { k: 'csosn', l: 'CSOSN (Simples Nacional)' }, { k: 'redBC', l: 'Redução da base ICMS (%)', t: 'number' },
    { k: 'aliqMode', l: 'Alíquota ICMS', t: 'select', o: [['interna', 'Interna da UF (parâmetro da empresa)'], ['inter', 'Interestadual (automática por UF)'], ['fixa', 'Fixa'], ['zero', 'Zero / sem destaque']] }, { k: 'aliqFixa', l: 'Alíquota fixa (%)', t: 'number' }, { k: 'difer', l: 'Diferimento (%)', t: 'number' },
    { k: 'pisCst', l: 'CST PIS/COFINS (regime normal)' }, { k: 'pisCstSN', l: 'CST PIS/COFINS (Simples)' }, { k: 'pisAliq', l: 'Alíquota PIS (%)', t: 'number' }, { k: 'cofAliq', l: 'Alíquota COFINS (%)', t: 'number' },
    { k: 'estoque', l: 'Estoque', t: 'select', o: [['ENTRA', 'Entra no estoque'], ['SAI', 'Sai do estoque'], ['NAO', 'Não movimenta']] }, { k: 'fin', l: 'Financeiro', t: 'select', o: [['P', 'Contas a pagar'], ['R', 'Contas a receber'], ['', 'Não gera']] },
    { k: 'credito', l: 'Gera crédito de ICMS', t: 'check' }, { k: 'difal', l: 'Calcula DIFAL', t: 'check' }, { k: 'grao', l: 'Aplica a grãos', t: 'check' }, { k: 'fimEsp', l: 'Lote com fim específico de exportação', t: 'check' }, { k: 'ativo', l: 'Ativa', t: 'check' }, { k: 'obs', l: 'Observação / base legal', t: 'area', w: 1 }];
  formModal(id ? 'Editar operação ' + o.codigo : 'Nova operação fiscal', F, o, v => {
    if (!v.codigo || !v.nome || !/^\d{4}$/.test(v.cfop)) return 'Informe código, nome e CFOP com 4 dígitos.';
    if (v.dir === 'E' && !/^[123]/.test(v.cfop) || v.dir === 'S' && !/^[567]/.test(v.cfop)) return 'CFOP incompatível: entrada usa 1, 2 ou 3; saída usa 5, 6 ou 7.';
    Object.assign(o, v); if (!id) DB.ops.push(o);
  }, true, id ? '<button class="btn" onclick="dupOp(\'' + id + '\')">Duplicar</button>' : '');
}
function dupOp(id){ const o = JSON.parse(JSON.stringify(opById(id))); o.id = uid('OP'); o.codigo = o.codigo + '-2'; DB.ops.push(o); closeModal(); save(); render(); toast('Operação duplicada: ' + o.codigo); }

/* ---------- Cadastros ---------- */
let CAD = 'fornecedores';
function vCadastros(){
  const tabs = [['fornecedores', 'Fornecedores (' + DB.fornecedores.length + ')'], ['clientes', 'Clientes (' + DB.clientes.length + ')'], ['produtos', 'Produtos (' + DB.produtos.length + ')'], ['grupos', 'Grupos'], ['silos', 'Silos e locais']];
  let body = '';
  if (CAD === 'fornecedores') body = '<div class="row sp"><span class="mut">Dados fictícios de demonstração.</span><button class="btn pri" onclick="editForn()">+ Fornecedor</button></div><div class="tw"><table><tr><th>Razão social</th><th>CNPJ</th><th>Cidade/UF</th><th>Tipo</th></tr>' + DB.fornecedores.map(f => '<tr class="clk" onclick="editForn(\'' + f.id + '\')"><td>' + esc(f.razao) + '</td><td>' + fmtCnpj(f.cnpj) + '</td><td>' + esc(f.cidade) + '/' + esc(f.uf) + '</td><td>' + (f.tipo === 'PF' ? 'Produtor rural PF' : 'PJ') + '</td></tr>').join('') + '</table></div>';
  if (CAD === 'clientes') body = '<div class="row sp"><span class="mut">' + DB.clientes.filter(c => c.uf === 'SP').length + ' SP · ' + DB.clientes.filter(c => c.uf === 'TO').length + ' TO · ' + DB.clientes.filter(c => c.uf === 'BA').length + ' BA · ' + DB.clientes.filter(c => c.uf === 'DF').length + ' DF · ' + DB.clientes.filter(c => c.uf === 'EX').length + ' exterior</span><button class="btn pri" onclick="editCli()">+ Cliente</button></div><div class="tw"><table><tr><th>Razão social</th><th>CNPJ</th><th>Cidade/UF</th><th>Perfil fiscal</th></tr>' + DB.clientes.map(c => '<tr class="clk" onclick="editCli(\'' + c.id + '\')"><td>' + esc(c.razao) + '</td><td>' + (c.pais !== 'BR' ? esc(c.paisNome) : fmtCnpj(c.cnpj)) + '</td><td>' + esc(c.cidade) + '/' + esc(c.uf) + '</td><td>' + (c.pais !== 'BR' ? '<span class="tag i">Exterior</span>' : c.tipo === 'TRADING' ? '<span class="tag w">Trading (fim específico)</span>' : c.habDif ? '<span class="tag">Habilitado ao diferimento</span>' : 'Indústria / consumidor') + '</td></tr>').join('') + '</table></div>';
  if (CAD === 'produtos') body = '<div class="row sp"><span class="mut">Unidade de estoque: saca de 60 kg.</span><button class="btn pri" onclick="editProd()">+ Produto</button></div><div class="tw"><table><tr><th>Cód.</th><th>Produto</th><th>NCM</th><th>Grupo</th><th>Tipo</th></tr>' + DB.produtos.map(p => '<tr class="clk" onclick="editProd(\'' + p.id + '\')"><td>' + esc(p.cod) + '</td><td>' + esc(p.nome) + '</td><td>' + esc(p.ncm) + '</td><td>' + esc((DB.grupos.find(g => g.id === p.grupoId) || {}).nome || '') + '</td><td>' + (p.grao ? 'Grão' : 'Uso e consumo') + '</td></tr>').join('') + '</table></div>';
  if (CAD === 'grupos') body = '<div class="row sp"><span></span><button class="btn pri" onclick="editGrupo()">+ Grupo</button></div><div class="tw"><table><tr><th>Grupo</th><th>Produtos</th></tr>' + DB.grupos.map(g => '<tr class="clk" onclick="editGrupo(\'' + g.id + '\')"><td>' + esc(g.nome) + '</td><td>' + DB.produtos.filter(p => p.grupoId === g.id).length + '</td></tr>').join('') + '</table></div>';
  if (CAD === 'silos') body = '<div class="tw"><table><tr><th>Local</th><th class="n">Capacidade (kg)</th><th class="n">Capacidade (sc)</th></tr>' + DB.silos.map(s => '<tr class="clk" onclick="editSilo(\'' + s.id + '\')"><td>' + esc(s.nome) + '</td><td class="n">' + (s.tipo === 'SILO' ? nf(s.capKg, 0) : '—') + '</td><td class="n">' + (s.tipo === 'SILO' ? nf(s.capKg / 60, 0) : '—') + '</td></tr>').join('') + '</table></div>';
  return '<div class="tabs">' + tabs.map(t => '<button class="' + (CAD === t[0] ? 'on' : '') + '" onclick="CAD=\'' + t[0] + '\';render()">' + t[1] + '</button>').join('') + '</div><div class="card">' + body + '</div>';
}
const UF_OPT = UFS;
function editForn(id){
  const f = id ? DB.fornecedores.find(x => x.id === id) : { tipo: 'PJ', uf: 'BA' };
  formModal(id ? 'Fornecedor' : 'Novo fornecedor', fornFields(), f, o => { if (!o.razao || digits(o.cnpj).length < 11) return 'Informe razão social e CNPJ/CPF.'; if (id) Object.assign(f, o); else DB.fornecedores.push(Object.assign({ id: uid('F') }, o)); });
}
function fornFields(){ return [{ k: 'razao', l: 'Razão social', w: 1 }, { k: 'cnpj', l: 'CNPJ / CPF' }, { k: 'ie', l: 'Inscrição estadual' }, { k: 'tipo', l: 'Tipo', t: 'select', o: [['PJ', 'Pessoa jurídica'], ['PF', 'Produtor rural PF (NF-e de entrada própria)']] }, { k: 'end', l: 'Logradouro' }, { k: 'nro', l: 'Número' }, { k: 'bairro', l: 'Bairro' }, { k: 'cidade', l: 'Município' }, { k: 'uf', l: 'UF', t: 'select', o: UF_OPT }, { k: 'cep', l: 'CEP' }]; }
function editCli(id){
  const c = id ? DB.clientes.find(x => x.id === id) : { tipo: 'IND', uf: 'SP', pais: 'BR', paisNome: 'Brasil', habDif: false };
  formModal(id ? 'Cliente' : 'Novo cliente', [{ k: 'razao', l: 'Razão social', w: 1 }, { k: 'cnpj', l: 'CNPJ (vazio p/ exterior)' }, { k: 'ie', l: 'Inscrição estadual' }, { k: 'tipo', l: 'Perfil fiscal', t: 'select', o: [['IND', 'Indústria / consumidor / revenda'], ['TRADING', 'Trading / comercial exportadora']] }, { k: 'habDif', l: 'Habilitado ao diferimento de ICMS (BA)', t: 'check' }, { k: 'end', l: 'Endereço' }, { k: 'cidade', l: 'Município' }, { k: 'uf', l: 'UF (EX = exterior)', t: 'select', o: UFS.concat(['EX']) }, { k: 'pais', l: 'País (sigla)' }, { k: 'paisNome', l: 'País (nome)' }], c, o => { if (!o.razao) return 'Informe a razão social.'; if (o.uf === 'EX' && o.pais === 'BR') return 'Para cliente no exterior informe o país.'; if (id) Object.assign(c, o); else DB.clientes.push(Object.assign({ id: uid('C') }, o)); });
}
function editProd(id){
  const p = id ? prodById(id) : { grao: true, un: 'SC', kgUn: 60, alias: [] };
  formModal(id ? 'Produto' : 'Novo produto', [{ k: 'nome', l: 'Descrição', w: 1 }, { k: 'cod', l: 'Código' }, { k: 'ncm', l: 'NCM (8 dígitos)' }, { k: 'grupoId', l: 'Grupo', t: 'select', o: DB.grupos.map(g => [g.id, g.nome]) }, { k: 'grao', l: 'É grão (estoque em silo, kg)', t: 'check' }, { k: 'un', l: 'Unidade' }, { k: 'nfNum', l: 'Número da Nota Fiscal' }, { k: 'ctrlEstoque', l: 'Controla estoque', t: 'check' }].concat(typeof W !== 'undefined' && W && W.nota ? [{ k: 'lote', l: 'Lote (aplica à nota inteira; vazio = gerar automático)' }] : []), Object.assign({}, p, { lote: (typeof W !== 'undefined' && W && W.loteCode) || '', ctrlEstoque: p.ctrlEstoque !== false, nfNum: p.nfNum || (typeof W !== 'undefined' && W && W.nota ? W.nota.num || '' : '') }), o => { if (!o.nome || digits(o.ncm).length !== 8) return 'Informe descrição e NCM com 8 dígitos.'; if (typeof W !== 'undefined' && W && W.nota && o.lote !== undefined) { const c = String(o.lote).trim(); if (c) { W.loteCode = c; W.loteNotaOk = true; W.nota.itens.forEach(it => { it.lote = c; }); } } delete o.lote; o.kgUn = o.grao ? 60 : null; if (id) Object.assign(p, o); else DB.produtos.push(Object.assign({ id: uid('P'), alias: [] }, o)); });
}
function editGrupo(id){ const g = id ? DB.grupos.find(x => x.id === id) : {}; formModal('Grupo de produtos', [{ k: 'nome', l: 'Nome do grupo', w: 1 }], g, o => { if (!o.nome) return 'Informe o nome.'; if (id) Object.assign(g, o); else DB.grupos.push({ id: uid('G'), nome: o.nome }); }); }
function editSilo(id){ const s = DB.silos.find(x => x.id === id); formModal('Local de estoque', [{ k: 'nome', l: 'Nome' }].concat(s.tipo === 'SILO' ? [{ k: 'capKg', l: 'Capacidade (kg)', t: 'number' }] : []), s, o => { if (!o.nome) return 'Informe o nome.'; if (s.tipo === 'SILO' && o.capKg < siloAtual(s.id).kg) return 'Capacidade menor que o saldo atual do silo.'; Object.assign(s, o); }); }

/* ---------- Config ---------- */
function vConfig(){
  const e = DB.empresa;
  return '<div class="card"><h3>Empresa emitente</h3><div class="fgrid" id="empf">' + [{ k: 'razao', l: 'Razão social', w: 1 }, { k: 'cnpj', l: 'CNPJ' }, { k: 'ie', l: 'Inscrição estadual' }, { k: 'end', l: 'Endereço' }, { k: 'cidade', l: 'Município' }, { k: 'uf', l: 'UF' }, { k: 'cep', l: 'CEP' }, { k: 'aliqInt', l: 'Alíquota interna de ICMS da UF (%)' }].map(f => fieldHTML(f, e[f.k])).join('') + fieldHTML({ k: 'regime', l: 'Regime tributário', t: 'select', o: [['SN', 'Simples Nacional'], ['LP', 'Lucro Presumido/Real']] }, e.regime) + '</div><div class="mf"><button class="btn pri" onclick="saveEmp()">Salvar empresa</button></div>' +
    '<div class="box i">Alíquota interna padrão da Bahia: 20,5% (Lei 14.629/2023, desde 07/02/2024). Interestadual de saída da BA: 12% para qualquer UF; de entrada: 7% (origem SP, RJ, MG, PR, SC, RS) ou 12% (demais).</div></div>' +
    '<div class="card"><h3>Dados do sistema</h3><p class="mut">Os dados ficam salvos neste navegador. Use o backup para guardar ou levar para outro aparelho.</p><div class="row"><button class="btn" onclick="backup()">Gerar backup (JSON)</button><button class="btn" onclick="restaurar()">Restaurar backup</button><button class="btn dg" onclick="resetar()">Restaurar dados de demonstração</button></div></div>';
}
function saveEmp(){ const e = DB.empresa; ['razao', 'cnpj', 'ie', 'end', 'cidade', 'uf', 'cep'].forEach(k => e[k] = $('#f_' + k).value); e.aliqInt = numIn($('#f_aliqInt').value); e.regime = $('#f_regime').value; save(); render(); toast('Empresa salva.'); }
function backup(){ modal('<h3>Backup</h3><p class="mut">Copie o texto abaixo e guarde em um arquivo.</p><textarea id="bk" rows="10" style="width:100%" readonly>' + esc(JSON.stringify(DB)) + '</textarea><div class="mf"><button class="btn" onclick="try{navigator.clipboard.writeText($(\'#bk\').value);toast(\'Copiado.\')}catch(e){toast(\'Selecione e copie manualmente.\',\'err\')}">Copiar</button><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>'); }
function restaurar(){ modal('<h3>Restaurar backup</h3><textarea id="rb" rows="10" style="width:100%" placeholder="Cole aqui o JSON do backup"></textarea><div class="mf"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn pri" onclick="doRestaurar()">Restaurar</button></div>'); }
function doRestaurar(){ try { const d = JSON.parse($('#rb').value); if (!d || d.v !== 1 || !d.ops) throw 0; DB = d; save(); closeModal(); render(); toast('Backup restaurado.'); } catch (e) { toast('Backup inválido.', 'err'); } }
function resetar(){ modal('<h3>Restaurar dados de demonstração?</h3><p>Todos os lançamentos e alterações feitos neste navegador serão apagados.</p><div class="mf"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn dg" onclick="DB=seedDB();save();closeModal();W=null;S=null;render();toast(\'Dados restaurados.\')">Apagar e restaurar</button></div>'); }

DB = load(); HOME = (DB.empresa && DB.empresa.uf) || 'BA';
if (!DB.silos.some(s => s.id === 'S7')) { const i = DB.silos.findIndex(s => s.id === 'ALM'); DB.silos.splice(i < 0 ? DB.silos.length : i, 0, { id: 'S7', nome: 'Silo 07 · Soja Transgênica', capKg: 80000, tipo: 'SILO' }); save(); }

/* ===== TRAVA DE QUANTIDADES =====
   Regra do simulador: quantidade nunca aparece com vírgula e zeros após ela (10,00 kg → 10 kg; 666,0 sc → 666 sc).
   Os formatadores nq/kgf/scf já seguem a regra; esta trava corrige, no texto exibido, qualquer quantidade
   (número seguido de unidade kg, sc, t, un, cx) que algum trecho novo de código formate de outra forma.
   Valores em R$ e percentuais não são afetados. */
const QTD_RE = /(?<!R\$\s?[\d.]*)(\d),(\d*?)0+(?=\s*(?:kg|sc|ton|un|cx|t)(?![\p{L}\d]))/gu;
function qtdLimpa(s){ return s.replace(QTD_RE, (m, a, b) => b ? a + ',' + b : a); }
function qtdVarre(raiz){
  try {
    if (!raiz) return;
    if (raiz.nodeType === 3) { const t = raiz.nodeValue; if (t && /,\d*0/.test(t)) { const n = qtdLimpa(t); if (n !== t) raiz.nodeValue = n; } return; }
    if (raiz.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(raiz.tagName)) return;
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let n; const lst = [];
    while ((n = w.nextNode())) lst.push(n);
    lst.forEach(qtdVarre);
  } catch (e) { /* trava nunca deve quebrar a tela */ }
}
function qtdSelfTest(){
  const ex = ['10,00 kg', '666,0 sc', '28.000,00 kg', '1,50 t', '2,500 kg', 'R$ 61,00 sc', '10,05 kg', '100,0 un'];
  const ok = ['10 kg', '666 sc', '28.000 kg', '1,5 t', '2,5 kg', 'R$ 61,00 sc', '10,05 kg', '100 un'];
  const got = ex.map(qtdLimpa); return { ok: JSON.stringify(got) === JSON.stringify(ok), got };
}
(function(){
  if (window._qtdObs || typeof MutationObserver === 'undefined') return; let pend = new Set(), tm = 0;
  const go = () => { tm = 0; const l = [...pend]; pend.clear(); l.forEach(qtdVarre); };
  const iniciar = () => { window._qtdObs = new MutationObserver(ms => { ms.forEach(m => { if (m.type === 'characterData') pend.add(m.target); else m.addedNodes.forEach(x => pend.add(x)); }); if (!tm) tm = setTimeout(go, 0); });
    window._qtdObs.observe(document.body, { childList: true, subtree: true, characterData: true }); qtdVarre(document.body); };
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
})();
