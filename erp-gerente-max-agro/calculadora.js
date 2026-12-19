/* ===== Calculadora de preço — modal (UI) =====
 * Depende de calc-preco.js (CalcPreco). Adaptadores substituíveis:
 *   CalculadoraPreco.adaptadores = { mercado, config, pracas, negociacao }
 * Sem serviços do projeto, usa dados DETERMINÍSTICOS DE DEMONSTRAÇÃO (simulados). */
(function () {
  'use strict';
  const C = window.CalcPreco, Q = C.Q, q = C.q;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (r, s) => r.querySelector(s), $$ = (r, s) => Array.from(r.querySelectorAll(s));
  const IC = {
    calc: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>'
  };
  const svg = (k, s) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';

  /* ---------- adaptadores padrão (demonstração) ---------- */
  const DEMO_MERCADO = { dolar: '5.7906', cbot: { Milho: '442.25', Soja: '1239.50' }, basisSoja: '64.74' };
  const adaptadores = {
    config: { obter: () => C.DEFAULT_CONFIG },
    /* mercado.obter(contexto) → { dolar, cbot:{Milho,Soja}, basisSoja, simulado }; assinar(cb) → função para cancelar */
    mercado: {
      obter(ctx) {
        let dolar = DEMO_MERCADO.dolar;
        if (ctx !== 'demo') { try { const u = COT.find(c => c.k === 'usd'); dolar = String(u.v[u.v.length - 1]); } catch (e) { /* mantém demonstração */ } }
        return { dolar: q(dolar), cbot: { Milho: q(DEMO_MERCADO.cbot.Milho), Soja: q(DEMO_MERCADO.cbot.Soja) }, basisSoja: q(DEMO_MERCADO.basisSoja), simulado: true };
      },
      assinar() { return () => { }; }
    },
    pracas: {
      chave: 'gmx_pracas',
      listar() { try { return JSON.parse(localStorage.getItem(this.chave) || '[]'); } catch (e) { return []; } },
      salvar(p) { const l = this.listar().filter(x => x.nome.toLowerCase() !== p.nome.toLowerCase()); l.push(p); localStorage.setItem(this.chave, JSON.stringify(l)); }
    },
    negociacao: {
      abrirRascunho(r) {
        try { sessionStorage.setItem('gmx_rascunho_negociacao', JSON.stringify(r)); } catch (e) { /* sem armazenamento */ }
        const ev = new CustomEvent('calculadora:negociacao', { detail: r, cancelable: true });
        window.dispatchEvent(ev);
        if (!ev.defaultPrevented && window.toast) window.toast('Rascunho guardado neste navegador: ' + r.produto + ' · ' + r.precoTexto + '/' + r.unidade + '. Nenhuma operação foi fechada.');
      }
    }
  };

  /* ---------- CSS ---------- */
  const CSS = `
#cpz-ov{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;color:#111827}
#cpz-ov *{box-sizing:border-box}
#cpz-ov .dlg{width:100%;max-width:672px;max-height:92vh;display:flex;flex-direction:column;background:#fff;border:1px solid #E5E7EB;border-radius:12px;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);overflow:hidden}
#cpz-ov .hd{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #E5E7EB;flex:none}
#cpz-ov .hd .ib{flex:none;width:36px;height:36px;border-radius:8px;background:rgba(26,107,74,.1);color:#1A6B4A;display:grid;place-items:center}
#cpz-ov .hd .tt{flex:1;min-width:0}
#cpz-ov .hd h2{margin:0;font-size:16px;line-height:24px;font-weight:700;color:#111827}
#cpz-ov .hd p{margin:0;font-size:12px;line-height:16px;color:#6B7280}
#cpz-ov .hd .x{flex:none;width:32px;height:32px;border:0;background:transparent;border-radius:8px;color:#6B7280;display:grid;place-items:center;cursor:pointer}
#cpz-ov .hd .x:hover{background:#F3F4F6}
#cpz-ov button:focus-visible,#cpz-ov input:focus-visible,#cpz-ov select:focus-visible,#cpz-ov summary:focus-visible{outline:2px solid #1A6B4A;outline-offset:2px}
#cpz-ov .tabs{position:relative;display:flex;margin:0;padding:0 20px;border-bottom:1px solid #E5E7EB;flex:none}
#cpz-ov .tabs [role=tab]{flex:1 1 0;min-width:0;min-height:50px;padding:8px 4px;border:0;background:transparent;font:inherit;font-size:14px;line-height:20px;font-weight:600;color:#6B7280;cursor:pointer;text-align:center}
#cpz-ov .tabs [role=tab][aria-selected=true]{color:#1A6B4A}
#cpz-ov .tabs [role=tab]:not([aria-selected=true]):hover{color:#374151}
#cpz-ov .tabs .bar{position:absolute;left:20px;bottom:-1px;height:3px;width:calc((100% - 40px)/3);background:#1A6B4A;border-radius:3px 3px 0 0;transition:transform .3s ease-out;transform:translateX(calc(var(--i,0)*100%));pointer-events:none}
#cpz-ov .bd{flex:1 1 auto;min-height:0;overflow:auto;padding:20px}
#cpz-ov [role=tabpanel][hidden]{display:none}
#cpz-ov [role=tabpanel]{display:flex;flex-direction:column;gap:16px}
#cpz-ov .g4{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#cpz-ov .g2{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
@media(min-width:640px){#cpz-ov .g4{grid-template-columns:repeat(4,minmax(0,1fr))}#cpz-ov .g2{grid-template-columns:repeat(2,minmax(0,1fr))}}
#cpz-ov .full{grid-column:1/-1}
#cpz-ov .f{min-width:0}
#cpz-ov .f>label,#cpz-ov .f>.lr{display:flex;align-items:center;justify-content:space-between;margin:0 0 4px;font-size:12px;line-height:16px;font-weight:600;color:#6B7280;gap:8px}
#cpz-ov .f>.lr label{font:inherit;color:inherit;margin:0}
#cpz-ov .um{border:0;background:none;padding:0;font:inherit;font-size:12px;font-weight:600;color:#1A6B4A;cursor:pointer;text-decoration:underline}
#cpz-ov input[type=text],#cpz-ov select{width:100%;height:38px;padding:0 12px;border:1px solid #E5E7EB;border-radius:8px;background:#fff;color:#111827;font:inherit;font-size:14px;text-align:left;appearance:none;-webkit-appearance:none}
#cpz-ov input::placeholder{color:#9CA3AF}
#cpz-ov .sel{position:relative}
#cpz-ov .sel select{padding-right:32px}
#cpz-ov .sel>svg{position:absolute;right:10px;top:50%;margin-top:-8px;color:#6B7280;pointer-events:none;width:16px;height:16px}
#cpz-ov .aff{display:flex;align-items:center;border:1px solid #E5E7EB;border-radius:8px;background:#fff;height:38px;padding:0 12px;gap:6px}
#cpz-ov .aff:focus-within{outline:2px solid #1A6B4A;outline-offset:2px}
#cpz-ov .aff input{border:0!important;height:36px!important;padding:0!important;outline:0!important;min-width:0;flex:1;background:transparent}
#cpz-ov .aff span{font-size:14px;color:#6B7280;flex:none}
#cpz-ov .hint{margin:4px 0 0;font-size:12px;line-height:16px;color:#6B7280}
#cpz-ov .err{color:#DC2626}
#cpz-ov .ref{padding:10px 12px;border-radius:8px;background:#F9FAFB;border:1px solid #E5E7EB;font-size:12px;line-height:18px;color:#374151}
#cpz-ov .ref b{display:block;font-size:12px;color:#111827}
#cpz-ov .rc{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;min-height:90px;padding:16px;border-radius:12px;background:rgba(26,107,74,.05);border:1px solid rgba(26,107,74,.4)}
#cpz-ov .rc .l .k{font-size:14px;line-height:20px;font-weight:600;color:#6B7280;letter-spacing:.025em;text-transform:uppercase}
#cpz-ov .rc .l .v{font-size:30px;line-height:36px;font-weight:800;color:#1A6B4A;font-variant-numeric:tabular-nums}
#cpz-ov .rc .l .v small{line-height:1;font-size:14px;font-weight:400;color:#6B7280;margin-left:2px}
#cpz-ov .rc .r{text-align:right;margin-left:auto}
#cpz-ov .rc .r div{font-size:14px;line-height:20px;color:#6B7280}
#cpz-ov .rc .r div b{color:#111827;font-weight:700}
#cpz-ov .rc .r div+div{font-size:12px;line-height:16px;margin-top:2px;font-variant-numeric:tabular-nums}
#cpz-ov .rc.nd{display:block;font-size:14px;color:#6B7280}
#cpz-ov .rc.bad{background:#FEF2F2;border-color:#FCA5A5;color:#B91C1C;display:block;font-size:14px}
#cpz-ov .sv{border-top:1px solid #E5E7EB;padding-top:16px;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
#cpz-ov .sv .f{flex:1 1 180px}
#cpz-ov .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:36px;padding:0 14px;border:0;border-radius:8px;background:#1A6B4A;color:#fff;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
#cpz-ov .btn:hover:not(:disabled){background:#155a3e}
#cpz-ov .btn:disabled{opacity:.5;cursor:not-allowed}
#cpz-ov .btn.sec{background:#fff;color:#1A6B4A;border:1px solid #1A6B4A}
#cpz-ov .btn.lg{height:40px}
#cpz-ov .foot{margin:0;font-size:11px;line-height:16px;color:#6B7280}
#cpz-ov .msg{margin:0;font-size:12px;line-height:16px;color:#DC2626;flex-basis:100%}
#cpz-ov .ok{color:#1A6B4A}
#cpz-ov .mem{border:1px solid #E5E7EB;border-radius:12px;overflow:hidden}
#cpz-ov .mem .row{display:flex;justify-content:space-between;gap:12px;padding:10px 14px;border-top:1px solid #F3F4F6;font-size:14px;line-height:20px}
#cpz-ov .mem .row:first-child{border-top:0}
#cpz-ov .mem .row .n small{display:block;font-size:11px;line-height:15px;color:#6B7280}
#cpz-ov .mem .row .p{white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:600;text-align:right}
#cpz-ov .mem .row.sub{background:#F9FAFB}
#cpz-ov .mem .row.tot{background:rgba(26,107,74,.07);border-top:1px solid rgba(26,107,74,.4)}
#cpz-ov .mem .row.tot .n{font-weight:700}
#cpz-ov .mem .row.tot .p{font-size:20px;line-height:28px;font-weight:800;color:#1A6B4A}
#cpz-ov .mem .row.tot .p small{font-size:12px;font-weight:400;color:#6B7280}
#cpz-ov .grp{border-top:1px solid #E5E7EB;padding-top:16px;display:flex;flex-direction:column;gap:12px}
#cpz-ov .grp>h3{margin:0;font-size:14px;line-height:20px;font-weight:700;color:#111827}
#cpz-ov .c3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
#cpz-ov .cm{display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}
#cpz-ov .cm.v{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}
#cpz-ov .tx{display:grid;grid-template-columns:120px 1fr 1.2fr;gap:8px;align-items:center}
#cpz-ov .tx .nm{font-size:14px;font-weight:600;color:#374151}
#cpz-ov details{border:1px solid #E5E7EB;border-radius:8px;padding:0 12px}
#cpz-ov details>summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;height:38px;font-size:13px;font-weight:600;color:#1A6B4A}
#cpz-ov details>summary::-webkit-details-marker{display:none}
#cpz-ov details>summary svg{transition:transform .2s}
#cpz-ov details[open]>summary svg{transform:rotate(180deg)}
#cpz-ov details .in{display:flex;flex-direction:column;gap:12px;padding:4px 0 14px}
#cpz-ov .ck{display:flex;gap:8px;align-items:flex-start;font-size:13px;line-height:18px;color:#111827}
#cpz-ov .ck input{margin-top:2px;width:16px;height:16px;accent-color:#1A6B4A}
#cpz-ov [hidden]{display:none!important}
#cpz-ov #c1-ref:empty{display:none}
@media(max-width:639px){
 #cpz-ov .hd .x{width:40px;height:40px}
 #cpz-ov .foot{font-size:12px}
 #cpz-ov .tx{grid-template-columns:96px 1fr}#cpz-ov .tx .sel{grid-column:1/-1}
 #cpz-ov .c3{grid-template-columns:minmax(0,1fr)}
 #cpz-ov .tabs [role=tab]{font-size:13px;line-height:17px}
 #cpz-ov .rc .r{text-align:left;margin-left:0}
}`;

  /* ---------- helpers ---------- */
  const selBox = (id, opts, val, extra) => '<div class="sel"><select id="' + id + '"' + (extra || '') + '>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' + svg('chev', 16) + '</div>';
  const inp = (id, ph, val, extra) => '<input type="text" inputmode="decimal" autocomplete="off" id="' + id + '" placeholder="' + esc(ph || '') + '" value="' + esc(val || '') + '"' + (extra || '') + '>';
  const field = (id, label, control, cls) => '<div class="f ' + (cls || '') + '"><label for="' + id + '">' + label + '</label>' + control + '</div>';
  const aff = (id, pre, suf, ph, val) => '<div class="aff">' + (pre ? '<span>' + pre + '</span>' : '') + inp(id, ph, val) + (suf ? '<span data-suf>' + suf + '</span>' : '') + '</div>';
  const val = (root, id) => { const e = $(root, '#' + id); return e ? e.value : ''; };
  const parse = s => C.parseBR(s);
  const fmtBlur = (e, dec) => { const v = parse(e.value); if (v) e.value = C.fmtNum(v, dec == null ? 2 : dec); };

  /* ---------- modal ---------- */
  let aberto = null;

  function abrir(opts) {
    opts = opts || {};
    if (aberto) return;
    const ctx = opts.demo || opts.contexto === 'demo' ? 'demo' : 'normal';
    const ad = Object.assign({}, adaptadores, opts.adaptadores || {});
    const cfg = ad.config.obter();
    let mk = ad.mercado.obter(ctx);
    const ae = document.activeElement; const gatilho = opts.gatilho || (ae && ae !== document.body ? ae : document.getElementById('sb-calc'));
    if (!document.getElementById('cpz-css')) { const st = document.createElement('style'); st.id = 'cpz-css'; st.textContent = CSS; document.head.appendChild(st); }

    const ov = document.createElement('div'); ov.id = 'cpz-ov';
    ov.dataset.dados = mk.simulado ? 'simulado' : 'servico';
    ov.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="cpz-tt">' +
      '<div class="hd"><div class="ib">' + svg('calc', 20) + '</div><div class="tt"><h2 id="cpz-tt">Calculadora de preço</h2><p id="cpz-dol"></p></div>' +
      '<button type="button" class="x" id="cpz-x" aria-label="Fechar calculadora">' + svg('x', 20) + '</button></div>' +
      '<div class="tabs" role="tablist" aria-label="Tipo de cálculo">' +
      ['Paridade e praça', 'Bruto → líquido', 'Preço de venda'].map((t, i) => '<button type="button" role="tab" id="cpz-t' + i + '" aria-controls="cpz-p' + i + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' + t + '</button>').join('') +
      '<span class="bar" aria-hidden="true"></span></div>' +
      '<div class="bd"><div role="tabpanel" id="cpz-p0" aria-labelledby="cpz-t0"></div><div role="tabpanel" id="cpz-p1" aria-labelledby="cpz-t1" hidden></div><div role="tabpanel" id="cpz-p2" aria-labelledby="cpz-t2" hidden></div></div></div>';
    document.body.appendChild(ov);
    const app = document.getElementById('app'); const appInert = app ? app.inert : false; if (app) app.inert = true;

    const P = [$(ov, '#cpz-p0'), $(ov, '#cpz-p1'), $(ov, '#cpz-p2')];
    const unsub = [];
    const setDolar = () => { $(ov, '#cpz-dol').textContent = 'Dólar ' + C.fmtNum(mk.dolar, 4) + ' · cotações do mercado ao vivo'; };
    setDolar();

    /* ===== Aba 1 ===== */
    const t1 = { manual: false };
    const prodInit = ctx === 'demo' ? 'Milho' : 'Soja';
    const zero = ctx === 'demo' ? '0,00' : '';
    const cbotMercado = prod => { const v = mk.cbot[prod]; return v ? C.fmtNum(v, 2) : ''; };
    P[0].innerHTML =
      '<div class="g4">' +
      field('c1-prod', 'Produto', selBox('c1-prod', [['Soja', 'Soja'], ['Milho', 'Milho']], prodInit)) +
      '<div class="f"><div class="lr"><label for="c1-cbot">CBOT (¢/bushel)</label><button type="button" class="um" id="c1-um" hidden>usar mercado</button></div>' + inp('c1-cbot', 'ex: 1.192,25', cbotMercado(prodInit)) + '</div>' +
      field('c1-prem', 'Prêmio (¢/bushel)', inp('c1-prem', 'ex: 85,00 ou -20,00', zero)) +
      field('c1-fre', 'Frete (R$/sc)', inp('c1-fre', 'ex: 6,50', zero)) +
      field('c1-taxa', 'Taxa portuária (R$/sc)', inp('c1-taxa', 'ex: 1,20', zero)) +
      '</div><div id="c1-ref"></div><div id="c1-res"></div>' +
      '<div class="sv"><div class="f"><label for="c1-nome">Salvar como praça</label>' + inp('c1-nome', 'ex: Maracaju/MS', '').replace('inputmode="decimal"', 'inputmode="text"') + '</div>' +
      '<button type="button" class="btn" id="c1-save">' + svg('save', 16) + 'Salvar praça</button><p class="msg" id="c1-msg" role="alert" hidden></p></div>' +
      '<p class="foot">As praças salvas aparecem na aba Mercado com o preço recalculado a cada atualização.</p>';

    let c1ult = { valido: false };
    function calc1() {
      const prod = val(P[0], 'c1-prod');
      const r = C.paridade({ produto: prod, cbot: val(P[0], 'c1-cbot'), premio: val(P[0], 'c1-prem'), frete: val(P[0], 'c1-fre'), taxa: val(P[0], 'c1-taxa'), dolar: mk.dolar }, cfg);
      c1ult = r;
      const box = $(P[0], '#c1-res');
      if (!r.valido) { box.innerHTML = '<div class="rc nd">Cotação CBOT indisponível pra este produto no momento.</div>'; }
      else box.innerHTML = '<div class="rc"><div class="l"><div class="k">Preço na praça</div><div class="v">' + C.fmtBRL(r.pracaSc) + '<small>/sc</small></div></div>' +
        '<div class="r"><div>Paridade porto: <b>' + C.fmtBRL(r.portoSc) + '/sc</b></div><div>' + C.fmtBRL(r.portoTon) + '/ton</div></div></div>';
      $(P[0], '#c1-save').disabled = !r.valido;
      const ref = $(P[0], '#c1-ref');
      ref.innerHTML = prod === 'Soja' && mk.basisSoja ? '<div class="ref"><b>Referência</b>Basis implícito do CEPEA Porto de Paranaguá hoje: ' + (mk.basisSoja.sign() >= 0 ? '+' : '') + C.fmtNum(mk.basisSoja, 2) + ' ¢/bu. O cálculo usa o prêmio que você digitar.</div>' : '';
      $(P[0], '#c1-um').hidden = !t1.manual;
    }
    P[0].addEventListener('input', e => {
      if (e.target.id === 'c1-cbot') t1.manual = true;
      if (e.target.id === 'c1-nome') $(P[0], '#c1-msg').hidden = true;
      calc1();
    });
    P[0].addEventListener('change', e => {
      if (e.target.id === 'c1-prod') { t1.manual = false; $(P[0], '#c1-cbot').value = cbotMercado(e.target.value); calc1(); }
    });
    P[0].addEventListener('focusout', e => { if (/^c1-(cbot|prem|fre|taxa)$/.test(e.target.id)) { fmtBlur(e.target, 2); calc1(); } });
    $(P[0], '#c1-um').addEventListener('click', () => { t1.manual = false; $(P[0], '#c1-cbot').value = cbotMercado(val(P[0], 'c1-prod')); calc1(); $(P[0], '#c1-cbot').focus(); });
    $(P[0], '#c1-save').addEventListener('click', () => {
      const msg = $(P[0], '#c1-msg'), nome = val(P[0], 'c1-nome').trim();
      msg.hidden = false; msg.classList.add('err'); msg.classList.remove('ok');
      if (!nome) { msg.textContent = 'Dê um nome pra praça antes de salvar (ex: Maracaju/MS).'; $(P[0], '#c1-nome').focus(); return; }
      if (!c1ult.valido) return;
      try {
        ad.pracas.salvar({ nome, produto: val(P[0], 'c1-prod'), cbotManual: t1.manual ? val(P[0], 'c1-cbot') : null, premio: val(P[0], 'c1-prem') || '0', frete: val(P[0], 'c1-fre') || '0', taxa: val(P[0], 'c1-taxa') || '0', salvoEm: new Date().toISOString() });
        msg.classList.remove('err'); msg.classList.add('ok'); msg.textContent = 'Praça “' + nome + '” salva neste navegador.';
      } catch (er) { msg.textContent = 'Não foi possível salvar a praça neste navegador.'; }
    });
    const un1 = ad.mercado.assinar(novo => { // atualização de mercado: respeita edição manual do CBOT
      if (!novo) return; mk = Object.assign({}, mk, novo); setDolar();
      if (!t1.manual) $(P[0], '#c1-cbot').value = cbotMercado(val(P[0], 'c1-prod'));
      calc1(); calc3();
    }); unsub.push(un1 || (() => { }));
    P[0].addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'c1-nome') $(P[0], '#c1-save').click(); });

    /* ===== Aba 2 ===== */
    const estOpts = [['', 'Escolha o estado']].concat(Object.keys(cfg.estados).map(k => [k, cfg.estados[k].nome]));
    P[1].innerHTML =
      '<div class="g2">' +
      field('c2-bruto', 'Preço bruto (R$/sc)', inp('c2-bruto', 'ex: 120,00', '')) +
      field('c2-prod', 'Produto', selBox('c2-prod', [['Soja', 'Soja'], ['Milho', 'Milho'], ['Outro', 'Outro']], 'Soja')) +
      field('c2-perfil', 'Perfil de quem vende', selBox('c2-perfil', cfg.perfis.map(p => [p.id, p.pct.replace('.', ',') + '% · ' + p.rotulo]), cfg.perfilPadrao) + '<p class="hint full" id="c2-pd" style="margin:-6px 0 0"></p>', 'full') +
      field('c2-uf', 'Estado da venda', selBox('c2-uf', estOpts, '')) +
      '<div class="f"><label for="c2-fundo">Fundo estadual (R$/sc)</label>' + inp('c2-fundo', 'ex: 1,73', '0,00') + '</div>' +
      '<p class="hint full" id="c2-fh" style="margin-top:-4px"></p>' +
      field('c2-cls', 'Desconto de classificação (% do peso, até 50)', inp('c2-cls', 'ex: 10', '')) +
      field('c2-adm', 'Taxa administrativa (%)', inp('c2-adm', 'ex: 2', '0,00')) +
      '<p class="msg full" id="c2-err" role="alert" hidden></p></div><div id="c2-res"></div>';
    const t2 = { clsOk: '' };
    function fundoSug() {
      const uf = val(P[1], 'c2-uf'), prod = val(P[1], 'c2-prod'), e = cfg.estados[uf];
      let sug = '0,00', help = 'Escolha o estado da venda para incluir o fundo estadual.';
      if (e) {
        if (e.ufermsRef) {
          const s = C.sugestaoFundo(uf, prod, cfg);
          if (s) { sug = C.fmtNum(s.porSaca.roundTo(2), 2); help = s.nome + ' = ' + C.fmtNum(C.parseBR(s.pct), 0) + '% da UFERMS de ' + s.ufermsMes + ' (R$ ' + C.fmtNum(C.parseBR(s.ufermsRef), 2) + ') = R$ ' + C.fmtNum(s.porTon, 2) + '/t, equivalente a R$ ' + C.fmtNum(s.porSaca.roundTo(2), 2) + '/sc.'; }
          else help = 'Para este produto, digite o valor do fundo estadual manualmente.';
        } else if (e.msg) help = typeof e.msg === 'string' ? e.msg : (e.msg[prod] || 'Digite o valor do fundo estadual por saca, se aplicável.');
      }
      $(P[1], '#c2-fundo').value = sug; $(P[1], '#c2-fh').textContent = help;
    }
    function calc2() {
      const perfil = cfg.perfis.find(p => p.id === val(P[1], 'c2-perfil')) || cfg.perfis[0];
      $(P[1], '#c2-pd').textContent = perfil.detalhe;
      const r = C.liquido({ bruto: val(P[1], 'c2-bruto'), perfil: perfil.id, classificacao: val(P[1], 'c2-cls'), admin: val(P[1], 'c2-adm'), fundo: val(P[1], 'c2-fundo') }, cfg);
      const box = $(P[1], '#c2-res');
      const avisos = '<p class="foot">Estimativa com parâmetros de demonstração (referência: ' + cfg.referencia + '). Confirme com seu contador e na nota fiscal.</p>';
      if (!r.valido) { box.innerHTML = '<div class="mem"><div class="row"><div class="n">Preço bruto</div><div class="p">—</div></div><div class="row tot"><div class="n">Líquido pro produtor</div><div class="p">—</div></div></div><p class="foot">Informe o preço bruto acima pra calcular o líquido.</p>' + avisos; return; }
      const nomes = { bruto: ['Preço bruto', ''], classificacao: ['Desconto de classificação', null], contribuicao: [r.perfil.juridica ? 'Contribuição da PJ' : 'Contribuição do produtor', null], fundo: ['Fundo estadual', 'Valor por saca informado acima.'], comissao: ['Comissão', cfg.comissaoTexto], admin: ['Taxa administrativa', null] };
      const rows = r.linhas.map(l => {
        let nota = nomes[l.id][1];
        if (l.id === 'classificacao') nota = C.fmtNum(l.pct, 2) + '% do peso descontado';
        if (l.id === 'contribuicao') nota = C.fmtNum(l.pct, 2) + '% sobre o peso recebido' + (l.juridica ? ' · a própria PJ recolhe' : ' · retida pelo comprador, conforme o perfil');
        if (l.id === 'admin') nota = C.fmtNum(l.pct, 2) + '% sobre o preço bruto';
        return '<div class="row"><div class="n">' + nomes[l.id][0] + (nota ? '<small>' + esc(nota) + '</small>' : '') + '</div><div class="p">' + C.fmtBRL(l.v) + '</div></div>';
      }).join('');
      box.innerHTML = '<div class="mem">' + rows + '<div class="row tot"><div class="n">Líquido pro produtor</div><div class="p">' + C.fmtBRL(r.liquido) + '<small>/sc</small></div></div></div>' + avisos + '<p class="foot">' + esc(cfg.comissaoTexto) + '</p>';
    }
    P[1].addEventListener('input', e => {
      if (e.target.id === 'c2-cls') {
        const v = parse(e.target.value), er = $(P[1], '#c2-err');
        if (e.target.value.trim() && (v == null || v.gt(50) || v.sign() < 0)) { e.target.value = t2.clsOk; er.hidden = false; er.textContent = 'A classificação não pode passar de 50% do peso.'; }
        else { t2.clsOk = e.target.value; er.hidden = true; }
      }
      calc2();
    });
    P[1].addEventListener('change', e => { if (e.target.id === 'c2-uf' || e.target.id === 'c2-prod') fundoSug(); calc2(); });
    P[1].addEventListener('focusout', e => { if (/^c2-(bruto|fundo|adm)$/.test(e.target.id)) { fmtBlur(e.target, 2); calc2(); } });
    fundoSug(); calc2();

    /* ===== Aba 3 ===== */
    const un = () => { const p = cfg.produtosVenda.find(x => x.id === val(P[2], 'c3-prod')); return p ? p.un : 'sc'; };
    const unTxt = () => un() === 't' ? 't' : 'sc';
    function buildTab3() {
      const modoOpts = (sem) => [['nenhum', sem], ['fixo', 'Valor fixo por unidade'], ['sobreCusto', '% sobre o custo'], ['dentro', '% dentro do preço']];
      P[2].innerHTML =
        '<div class="g2">' + field('c3-prod', 'Produto', selBox('c3-prod', [['', 'Escolha o produto']].concat(cfg.produtosVenda.map(p => [p.id, p.id])), '')) + '</div>' +
        '<div id="c3-g" hidden style="display:flex;flex-direction:column;gap:16px">' +
        '<div class="grp" style="border-top:0;padding-top:0"><h3 id="c3-ct">Custo por saca</h3><div class="c3">' +
        field('c3-compra', 'Compra', aff('c3-compra', 'R$', '/sc', '0,00')) + field('c3-frete', 'Frete', aff('c3-frete', 'R$', '/sc', '0,00')) + field('c3-outros', 'Outros custos', aff('c3-outros', 'R$', '/sc', '0,00')) + '</div>' +
        '<details id="c3-fd"><summary>Calcular o frete pela viagem' + svg('chev', 16) + '</summary><div class="in">' + freteHtml() + '</div></details></div>' +
        '<div class="grp"><h3>Comissão e margem</h3><div class="g2">' +
        '<div class="f"><label for="c3-cm">Comissão</label><div class="cm" id="c3-cmw">' + selBox('c3-cm', modoOpts('Sem comissão'), 'nenhum') + '<div class="aff" id="c3-cvw" hidden>' + inp('c3-cv', '0,00', '') + '<span id="c3-cvs">%</span></div></div></div>' +
        '<div class="f"><label for="c3-mg">Margem</label><div class="cm" id="c3-mgw">' + selBox('c3-mg', modoOpts('Sem margem'), 'nenhum') + '<div class="aff" id="c3-mvw" hidden>' + inp('c3-mv', '0,00', '') + '<span id="c3-mvs">%</span></div></div></div></div>' +
        '<p class="hint" id="c3-ch" hidden>A comissão entra no preço desta conta. Ela não vai para a negociação: lá vale o modelo de comissão da corretora.</p></div>' +
        '<div class="grp"><h3>Impostos (opcional)</h3>' + cfg.impostos.map(i => '<div class="tx" data-i="' + i.id + '"><span class="nm">' + esc(i.nome) + '</span><div class="aff">' + inp('c3-a-' + i.id, '0,00', '') + '<span>%</span></div>' + selBox('c3-m-' + i.id, [['dentro', 'Dentro do preço'], ['fora', 'Por fora']], i.modo, ' aria-label="' + esc(i.nome) + ': dentro ou por fora do preço"') + '</div>').join('') +
        '<label class="ck"><input type="checkbox" id="c3-ck"><span>Impostos por fora calculados sobre o preço com o ICMS<small class="hint" style="display:block">Desmarcado, a base é o preço sem os impostos que estão dentro dele.</small></span></label></div>' +
        '<div id="c3-res"></div></div>';
      toggleFrete(); calc3();
    }
    function freteHtml() {
      return '<div class="g2">' + field('f-cob', 'Como o frete é cobrado', selBox('f-cob', [['km', 'Por km rodado'], ['ton', 'Por tonelada'], ['viagem', 'Valor da viagem']], 'ton')) +
        '<div class="f" id="f-w-km"><label for="f-dist">Distância (km)</label>' + inp('f-dist', 'ex: 850', '') + '</div>' +
        '<div class="f" id="f-w-vkm"><label for="f-vkm">Valor por km (R$)</label>' + inp('f-vkm', 'ex: 8,50', '') + '</div>' +
        '<div class="f" id="f-w-vt"><label for="f-vt">Valor por tonelada (R$/t)</label>' + inp('f-vt', 'ex: 15,00', '') + '</div>' +
        '<div class="f" id="f-w-vv"><label for="f-vv">Valor da viagem (R$)</label>' + inp('f-vv', 'ex: 7.000,00', '') + '</div>' +
        field('f-ped', 'Pedágio (opcional)', inp('f-ped', 'ex: 250,00', '')) + field('f-pm', 'Pedágio na conta', selBox('f-pm', [['somado', 'Somado ao frete'], ['parte', 'À parte (não entra no frete por unidade)']], 'somado')) +
        field('f-cm', 'Carga', selBox('f-cm', [['tabela', 'Pela tabela de caminhões'], ['digitar', 'Digitar a carga'], ['bruto', 'Peso bruto menos a tara']], 'tabela'), 'full') +
        '<div class="f full" id="f-w-tab"><label for="f-cam">Caminhão</label>' + selBox('f-cam', [['', 'Escolha o caminhão']].concat(cfg.caminhoes.map(c => [c.id, c.nome + ' ' + c.t + ' t'])), '') + '</div>' +
        '<div class="f" id="f-w-car"><label for="f-car">Carga líquida (t)</label>' + inp('f-car', 'ex: 32', '') + '</div>' +
        '<div class="f" id="f-w-pb"><label for="f-pb">Peso bruto (t)</label>' + inp('f-pb', 'ex: 47', '') + '</div>' +
        '<div class="f" id="f-w-tara"><label for="f-tara">Tara (t)</label>' + inp('f-tara', 'ex: 15', '') + '</div>' +
        '<div class="f"><label for="f-at">Adiantamento ao motorista (opcional)</label>' + selBox('f-at', [['pct', '% do frete'], ['rs', 'R$']], 'pct') + '</div>' +
        '<div class="f"><label for="f-av">Valor do adiantamento</label>' + inp('f-av', '0,00', '') + '</div></div>' +
        '<p class="msg" id="f-err" role="alert" hidden></p><div id="f-res"></div>';
    }
    function toggleFrete() {
      const g = id => $(P[2], '#' + id); if (!g('f-cob')) return;
      const cob = val(P[2], 'f-cob'), cm = val(P[2], 'f-cm');
      g('f-w-km').hidden = g('f-w-vkm').hidden = cob !== 'km'; g('f-w-vt').hidden = cob !== 'ton'; g('f-w-vv').hidden = cob !== 'viagem';
      g('f-w-tab').hidden = cm !== 'tabela'; g('f-w-car').hidden = cm !== 'digitar'; g('f-w-pb').hidden = g('f-w-tara').hidden = cm !== 'bruto';
    }
    let freteAtual = null;
    function calcFrete() {
      toggleFrete(); const box = $(P[2], '#f-res'), er = $(P[2], '#f-err');
      const r = C.fretePorViagem({ cobranca: val(P[2], 'f-cob'), distKm: val(P[2], 'f-dist'), valorKm: val(P[2], 'f-vkm'), valorTon: val(P[2], 'f-vt'), valorViagem: val(P[2], 'f-vv'), pedagio: val(P[2], 'f-ped'), pedagioModo: val(P[2], 'f-pm'), cargaModo: val(P[2], 'f-cm'), caminhao: val(P[2], 'f-cam'), cargaT: val(P[2], 'f-car'), pesoBruto: val(P[2], 'f-pb'), tara: val(P[2], 'f-tara'), adiantTipo: val(P[2], 'f-at'), adiantValor: val(P[2], 'f-av') }, cfg);
      freteAtual = r;
      const msgs = [r.erros && r.erros.adiant, val(P[2], 'f-cm') !== 'tabela' && r.erros && r.erros.carga && (val(P[2], 'f-car') || val(P[2], 'f-pb') || val(P[2], 'f-tara')) ? r.erros.carga : ''].filter(Boolean);
      er.hidden = !msgs.length; er.textContent = msgs.join(' ');
      if (!r.viagem) { box.innerHTML = ''; return; }
      const row = (n, v) => '<div class="row"><div class="n">' + n + '</div><div class="p">' + v + '</div></div>';
      box.innerHTML = '<div class="mem">' + row('Viagem', C.fmtBRL(r.viagem)) + row('Frete por tonelada', C.fmtBRL(r.freteTon) + '/t') + row('Frete por saca', C.fmtBRL(r.freteSc) + '/sc') + (r.pedagioParte.isZero() ? '' : row('Pedágio à parte', C.fmtBRL(r.pedagioParte))) + row('Adiantamento', C.fmtBRL(r.adiant)) + row('Saldo na entrega', C.fmtBRL(r.saldo)) + '</div>' +
        '<div><button type="button" class="btn sec" id="f-use"' + (r.ok ? '' : ' disabled') + '>Usar este frete</button></div>';
    }
    let c3ult = null;
    function calc3() {
      const prod = val(P[2], 'c3-prod'), g = $(P[2], '#c3-g'); if (!g) return;
      g.hidden = !prod; if (!prod) return;
      g.style.display = prod ? 'flex' : 'none';
      const u = un(), sufx = '/' + (u === 't' ? 't' : 'sc');
      $(P[2], '#c3-ct').textContent = u === 't' ? 'Custo por tonelada' : 'Custo por saca';
      $$(P[2], '[data-suf]').forEach(s => { s.textContent = sufx; });
      const cm = val(P[2], 'c3-cm'), mg = val(P[2], 'c3-mg');
      const show = (w, s, modo) => { $(P[2], '#' + w).hidden = modo === 'nenhum'; $(P[2], '#' + w.replace('w', 's')).textContent = modo === 'fixo' ? 'R$' + sufx : '%'; $(P[2], '#' + w).parentNode.classList.toggle('v', modo !== 'nenhum'); };
      show('c3-cvw', 'c3-cvs', cm); show('c3-mvw', 'c3-mvs', mg);
      $(P[2], '#c3-ch').hidden = cm === 'nenhum';
      $$(P[2], '#c3-cm option[value=fixo],#c3-mg option[value=fixo]').forEach(o => { o.textContent = 'Valor fixo por ' + (u === 't' ? 'tonelada' : 'saca'); });
      const r = C.precoVenda({
        compra: val(P[2], 'c3-compra'), frete: val(P[2], 'c3-frete'), outros: val(P[2], 'c3-outros'),
        comissao: { modo: cm === 'nenhum' ? null : cm, valor: val(P[2], 'c3-cv') }, margem: { modo: mg === 'nenhum' ? null : mg, valor: val(P[2], 'c3-mv') },
        impostos: cfg.impostos.map(i => ({ id: i.id, nome: i.nome, aliq: val(P[2], 'c3-a-' + i.id), modo: val(P[2], 'c3-m-' + i.id) })), externosSobreIcms: $(P[2], '#c3-ck').checked
      }, cfg);
      c3ult = r; const box = $(P[2], '#c3-res');
      const temImp = cfg.impostos.some(i => parse(val(P[2], 'c3-a-' + i.id)) && !parse(val(P[2], 'c3-a-' + i.id)).isZero());
      const aviso = temImp ? '<p class="foot">As alíquotas são as que você digitou: a conta é uma estimativa. Confira os impostos da operação com a contabilidade.</p>' : '';
      const btn = ok => '<div><button type="button" class="btn lg" id="c3-neg"' + (ok ? '' : ' disabled') + '>Mandar para a negociação</button></div>';
      if (r.estado === 'sem-custo') { box.innerHTML = '<div class="rc nd">Informe o custo acima para calcular o preço de venda.</div>' + btn(false); return; }
      if (r.estado === 'invalido') { box.innerHTML = '<div class="rc bad">A soma dos percentuais dentro do preço chega a 100% ou mais. Reduza a margem, a comissão ou os impostos dentro do preço.</div>' + btn(false); return; }
      const row = (n, v, cls, sm) => '<div class="row ' + (cls || '') + '"><div class="n">' + n + (sm ? '<small>' + sm + '</small>' : '') + '</div><div class="p">' + v + '</div></div>';
      let h = r.linhas.map(l => row(esc(l.rotulo), C.fmtBRL(l.v), '', l.aliq ? C.fmtNum(l.aliq, 2) + '% dentro do preço' : '')).join('');
      if (r.temExternos) {
        h += row('Preço com os impostos de dentro', C.fmtBRL(r.precoInterno), 'sub');
        h += r.externos.map(l => row(esc(l.rotulo), C.fmtBRL(l.v), '', C.fmtNum(l.aliq, 2) + '% por fora')).join('');
      }
      if (!r.arredondamento.isZero()) h += row('Arredondamento', C.fmtBRL(r.arredondamento), '', 'teto ao centavo');
      h += '<div class="row tot"><div class="n">Preço de venda</div><div class="p">' + C.fmtBRL(r.venda) + '<small>' + sufx + '</small></div></div>';
      box.innerHTML = '<div class="mem">' + h + '</div>' + aviso + btn(true);
    }
    buildTab3();
    let un3 = '';
    P[2].addEventListener('input', e => { if (e.target.closest('#c3-fd')) calcFrete(); else calc3(); });
    P[2].addEventListener('change', e => {
      if (e.target.id === 'c3-prod') {
        const nu = un(); // trocou de unidade: limpa custos monetários incompatíveis
        if (un3 && un3 !== nu) {
          ['c3-compra', 'c3-frete', 'c3-outros'].forEach(i => { $(P[2], '#' + i).value = ''; });
          [['c3-cm', 'c3-cv'], ['c3-mg', 'c3-mv']].forEach(([m, v]) => { if (val(P[2], m) === 'fixo') $(P[2], '#' + v).value = ''; });
          $$(P[2], '#c3-fd input[type=text]').forEach(i => { i.value = ''; }); calcFrete();
        }
        un3 = nu;
      }
      if (e.target.closest('#c3-fd')) calcFrete(); else calc3();
    });
    P[2].addEventListener('focusout', e => { if (/^c3-(compra|frete|outros|cv|mv|a-)/.test(e.target.id) && e.target.id !== 'c3-cm' && e.target.id !== 'c3-mg') { fmtBlur(e.target, 2); calc3(); } else if (e.target.closest && e.target.closest('#c3-fd') && e.target.type === 'text') { fmtBlur(e.target, 2); calcFrete(); } });
    P[2].addEventListener('click', e => {
      if (e.target.closest('#f-use') && freteAtual && freteAtual.ok) {
        const v = un() === 't' ? freteAtual.freteTon : freteAtual.freteSc;
        $(P[2], '#c3-frete').value = C.fmtNum(v, 2); calc3();
      }
      if (e.target.closest('#c3-neg') && c3ult && c3ult.estado === 'ok') {
        ad.negociacao.abrirRascunho({ produto: val(P[2], 'c3-prod'), unidade: un() === 't' ? 't' : 'sc', preco: c3ult.venda, precoTexto: C.fmtBRL(c3ult.venda) });
        fechar();
      }
    });

    /* ===== abas ===== */
    const tabs = $$(ov, '[role=tab]'); let atual = 0;
    function ir(i, foco) {
      if (atual === 2 && i !== 2) { un3 = ''; buildTab3(); } // sair da aba 3 volta ao seletor de produto
      atual = i;
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; P[k].hidden = k !== i; });
      $(ov, '.bar').style.setProperty('--i', i);
      if (foco) tabs[i].focus();
    }
    tabs.forEach((t, i) => t.addEventListener('click', () => ir(i)));
    $(ov, '.tabs').addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); ir((atual + k + 3) % 3, true); }
      if (e.key === 'Home') { e.preventDefault(); ir(0, true); } if (e.key === 'End') { e.preventDefault(); ir(2, true); }
    });

    /* ===== fechar / foco ===== */
    function fechar() {
      if (!aberto) return; aberto = null;
      document.removeEventListener('keydown', onKey, true); unsub.forEach(f => { try { f(); } catch (e) { /* */ } });
      ov.remove(); if (app) app.inert = appInert;
      const alvo = (gatilho && document.contains(gatilho) ? gatilho : document.getElementById('sb-calc'));
      if (alvo && alvo.focus) alvo.focus();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); return; }
      if (e.key !== 'Tab') return;
      const f = $$(ov, 'button,input,select,summary,[tabindex]:not([tabindex="-1"])').filter(x => !x.disabled && x.offsetParent !== null && x.tabIndex >= 0);
      if (!f.length) return; const a = f[0], z = f[f.length - 1];
      if (!ov.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    $(ov, '#cpz-x').addEventListener('click', fechar);
    ov.addEventListener('mousedown', e => { if (e.target === ov) fechar(); });
    aberto = { fechar };
    calc1();
    const first = $(P[0], '#c1-cbot'); if (first) first.focus({ preventScroll: true });
  }

  window.CalculadoraPreco = { abrir, fechar: () => aberto && aberto.fechar(), adaptadores };
  if (/calculadora-demo/.test(location.hash)) setTimeout(() => abrir({ demo: true }), 400);
})();
