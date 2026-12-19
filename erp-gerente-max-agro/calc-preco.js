/* ===== Calculadora de preço — núcleo de cálculo (sem DOM) =====
 * Aritmética decimal exata (racionais com BigInt). Nada é arredondado antes da exibição,
 * exceto onde a regra pede (teto ao centavo no preço de venda).
 * Todos os parâmetros (fatores, perfis, fundos, caminhões, comissão) vêm de uma configuração
 * injetável: os valores de DEFAULT_CONFIG são de DEMONSTRAÇÃO (referência out/2026), não orientação fiscal.
 * Funciona no navegador (window.CalcPreco) e no Node (module.exports). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CalcPreco = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- racionais ---------- */
  const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a; };
  class Q {
    constructor(n, d = 1n) {
      if (d === 0n) throw new RangeError('divisão por zero');
      if (d < 0n) { n = -n; d = -d; }
      const g = gcd(n, d) || 1n;
      this.n = n / g; this.d = d / g;
    }
    add(o) { o = q(o); return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { o = q(o); return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { o = q(o); return new Q(this.n * o.n, this.d * o.d); }
    div(o) { o = q(o); return new Q(this.n * o.d, this.d * o.n); }
    neg() { return new Q(-this.n, this.d); }
    cmp(o) { o = q(o); const a = this.n * o.d, b = o.n * this.d; return a < b ? -1 : a > b ? 1 : 0; }
    lt(o) { return this.cmp(o) < 0; } gt(o) { return this.cmp(o) > 0; } lte(o) { return this.cmp(o) <= 0; } gte(o) { return this.cmp(o) >= 0; }
    eq(o) { return this.cmp(o) === 0; }
    isZero() { return this.n === 0n; }
    sign() { return this.n < 0n ? -1 : this.n > 0n ? 1 : 0; }
    toNumber() { return Number(this.n) / Number(this.d); }
    /** inteiro escalado por 10^dec, arredondando meio para longe do zero */
    scaled(dec) {
      const f = 10n ** BigInt(dec), num = this.n * f, neg = num < 0n, a = neg ? -num : num;
      let r = a / this.d; if ((a % this.d) * 2n >= this.d) r += 1n;
      return neg ? -r : r;
    }
    /** teto exato ao múltiplo de 10^-dec */
    ceilTo(dec) {
      const f = 10n ** BigInt(dec), num = this.n * f;
      let r = num / this.d; if (num % this.d !== 0n && num > 0n) r += 1n;
      return new Q(r, f);
    }
    roundTo(dec) { return new Q(this.scaled(dec), 10n ** BigInt(dec)); }
  }
  const q = x => (x instanceof Q ? x : typeof x === 'bigint' ? new Q(x) : typeof x === 'number' ? fromNumber(x) : typeof x === 'string' ? (parseDec(x) || ZERO) : ZERO);
  const ZERO = new Q(0n), ONE = new Q(1n);
  function parseDec(s) { // decimal com ponto: "39.3683", "-20"
    const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(String(s).trim());
    if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) return null;
    const frac = m[3] || '';
    const n = BigInt((m[2] || '0') + frac);
    return new Q(m[1] === '-' ? -n : n, 10n ** BigInt(frac.length));
  }
  function fromNumber(x) { return Number.isFinite(x) ? (parseDec(String(x)) || new Q(BigInt(Math.round(x)))) : ZERO; }

  /* ---------- entrada/saída pt-BR ---------- */
  /** "1.192,25" "6,5" "-20,00" "1192.25" → Q; vazio/inválido → null */
  function parseBR(str) {
    if (str instanceof Q) return str;
    if (typeof str === 'number') return Number.isFinite(str) ? fromNumber(str) : null;
    if (str == null) return null;
    let s = String(str).trim().replace(/\s+/g, '').replace(/^R\$/, '').replace('−', '-');
    if (!s) return null;
    if (/^[+-]?\d{1,3}(\.\d{3})+(,\d*)?$/.test(s) || s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? parseDec(s) : null;
  }
  function fixed(v, dec) { // texto sem milhar, ponto → vírgula
    const sc = q(v).scaled(dec), neg = sc < 0n, a = (neg ? -sc : sc).toString().padStart(dec + 1, '0');
    const ip = a.slice(0, a.length - dec), fp = a.slice(a.length - dec);
    return { neg: neg && sc !== 0n, ip, fp };
  }
  const milhar = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  /** número pt-BR com `dec` casas e milhar ponto */
  function fmtNum(v, dec = 2) {
    const f = fixed(v, dec);
    return (f.neg ? '-' : '') + milhar(f.ip) + (dec ? ',' + f.fp : '');
  }
  /** "R$ 1.008,18"; negativo: "-R$ 43,43" */
  function fmtBRL(v, dec = 2) {
    const f = fixed(v, dec);
    return (f.neg ? '-' : '') + 'R$ ' + milhar(f.ip) + (dec ? ',' + f.fp : '');
  }
  /** valor para campo de edição (sem R$): "1192,25" não; usa milhar ponto também */
  const fmtCampo = (v, dec = 2) => fmtNum(v, dec);

  /* ---------- configuração de demonstração (out/2026) ---------- */
  const DEFAULT_CONFIG = {
    referencia: 'outubro de 2026',
    demonstracao: true,
    kgSaca: '60',
    fatorBushel: { Milho: '39.3683', Soja: '36.7437' },
    comissaoPorSaca: '0.30',
    comissaoTexto: 'Comissão de R$ 0,30 por saca (valor padrão da corretora).',
    perfis: [
      { id: 'pf-venda', pct: '1.63', rotulo: 'Pessoa física, sobre a venda', detalhe: 'Previdência 1,32% + RAT 0,11% + SENAR 0,20%. O comprador retém e recolhe.', juridica: false },
      { id: 'pf-folha', pct: '0.2', rotulo: 'Pessoa física, opção pela folha', detalhe: 'Somente SENAR 0,20% na venda.', juridica: false },
      { id: 'seg-esp', pct: '1.5', rotulo: 'Segurado especial', detalhe: 'Previdência 1,20% + RAT 0,10% + SENAR 0,20%.', juridica: false },
      { id: 'pj-venda', pct: '2.23', rotulo: 'Pessoa jurídica, sobre a venda', detalhe: 'Previdência 1,87% + RAT 0,11% + SENAR 0,25%. A própria PJ recolhe e o valor entra no cálculo do líquido.', juridica: true },
      { id: 'pj-folha', pct: '0', rotulo: 'Pessoa jurídica, opção pela folha', detalhe: 'Sem contribuição na venda.', juridica: true }
    ],
    perfilPadrao: 'pf-venda',
    /* fundo estadual por tonelada = ufermsRef × pctUfermsPorProduto; por saca = ton × kgSaca/1000 */
    estados: {
      MS: { nome: 'MS, Mato Grosso do Sul', ufermsRef: '55.50', ufermsMes: '10/2026', pct: { Soja: '52', Milho: '26' }, nomes: { Soja: 'FUNDERSUL', Milho: 'FUNDEMS' } },
      MT: { nome: 'MT, Mato Grosso', msg: { Soja: 'Fundo estadual (FETHAB): confira o valor da operação e digite manualmente.', Milho: 'O fundo estadual do milho depende do tipo de venda (interna, interestadual ou exportação). Confira com a contabilidade e digite o valor por saca.' } },
      GO: { nome: 'GO, Goiás', msg: 'Fundeinfra encerrado desde 31/12/2025.' },
      OUTRO: { nome: 'Outro estado', msg: 'Digite a contribuição estadual por saca, se aplicável.' }
    },
    caminhoes: [
      { id: 'truck', nome: 'Truck 3 eixos', t: '14' },
      { id: 'carreta', nome: 'Carreta 6 eixos', t: '32' },
      { id: 'bitrem', nome: 'Bitrem 7 eixos', t: '37' },
      { id: 'rodotrem', nome: 'Rodotrem 9 eixos', t: '48' }
    ],
    produtosVenda: [
      { id: 'Soja', un: 'sc' }, { id: 'Milho', un: 'sc' }, { id: 'Trigo', un: 'sc' }, { id: 'Sorgo', un: 'sc' },
      { id: 'Feijão', un: 'sc' }, { id: 'Arroz', un: 'sc' }, { id: 'Girassol', un: 'sc' },
      { id: 'Farelo de soja', un: 't' }, { id: 'DDG', un: 't' }
    ],
    impostos: [
      { id: 'icms', nome: 'ICMS', modo: 'dentro' }, { id: 'pis', nome: 'PIS/COFINS', modo: 'dentro' },
      { id: 'cbs', nome: 'CBS', modo: 'fora' }, { id: 'ibs', nome: 'IBS', modo: 'fora' }, { id: 'outro', nome: 'Outro imposto', modo: 'dentro' }
    ]
  };
  const cfgOf = c => c || DEFAULT_CONFIG;
  const N = (x, fallback = ZERO) => { const v = x == null || x === '' ? null : (x instanceof Q ? x : parseBR(x)); return v == null ? fallback : v; };
  const has = x => { if (x == null || x === '') return false; return x instanceof Q || parseBR(x) != null; };

  /* ---------- Aba 1 — Paridade e praça ---------- */
  function paridade(inp, cfg) {
    cfg = cfgOf(cfg);
    const cbot = has(inp.cbot) ? N(inp.cbot) : null, dolar = has(inp.dolar) ? N(inp.dolar) : null;
    if (cbot == null || dolar == null || cbot.sign() <= 0 || dolar.sign() <= 0 || !cfg.fatorBushel[inp.produto]) return { valido: false };
    const fator = q(cfg.fatorBushel[inp.produto]);
    const portoTon = cbot.add(N(inp.premio)).div(100).mul(dolar).mul(fator);
    const portoSc = portoTon.mul(q(cfg.kgSaca)).div(1000); // ton × 0,06
    const pracaSc = portoSc.sub(N(inp.frete)).sub(N(inp.taxa));
    return { valido: true, portoTon, portoSc, pracaSc };
  }

  /* ---------- Aba 2 — Bruto → líquido ---------- */
  function sugestaoFundo(estado, produto, cfg) {
    cfg = cfgOf(cfg);
    const e = cfg.estados[estado];
    if (!e || !e.ufermsRef || !e.pct[produto]) return null;
    const ton = q(e.ufermsRef).mul(q(e.pct[produto])).div(100);
    return { porTon: ton, porSaca: ton.mul(q(cfg.kgSaca)).div(1000), nome: e.nomes[produto], pct: e.pct[produto], ufermsRef: e.ufermsRef, ufermsMes: e.ufermsMes };
  }
  function liquido(inp, cfg) {
    cfg = cfgOf(cfg);
    const perfil = cfg.perfis.find(p => p.id === inp.perfil) || cfg.perfis[0];
    if (!has(inp.bruto) || N(inp.bruto).sign() <= 0) return { valido: false, perfil };
    let cls = N(inp.classificacao);
    if (cls.sign() < 0) cls = ZERO; if (cls.gt(50)) cls = q(50);
    const bruto = N(inp.bruto), recebido = ONE.sub(cls.div(100));
    const base = bruto.mul(recebido);
    const contribuicao = base.mul(q(perfil.pct)).div(100);
    const fundo = N(inp.fundo);
    const comissao = q(inp.comissaoPorSaca != null ? inp.comissaoPorSaca : cfg.comissaoPorSaca).mul(recebido);
    const admin = bruto.mul(N(inp.admin)).div(100);
    const liq = base.sub(contribuicao).sub(fundo).sub(comissao).sub(admin);
    const linhas = [{ id: 'bruto', v: bruto }];
    if (!cls.isZero()) linhas.push({ id: 'classificacao', v: bruto.sub(base).neg(), pct: cls });
    linhas.push({ id: 'contribuicao', v: contribuicao.neg(), pct: q(perfil.pct), juridica: perfil.juridica });
    linhas.push({ id: 'fundo', v: fundo.neg() });
    linhas.push({ id: 'comissao', v: comissao.neg() });
    if (!N(inp.admin).isZero()) linhas.push({ id: 'admin', v: admin.neg(), pct: N(inp.admin) });
    return { valido: true, perfil, linhas, liquido: liq, base, recebido };
  }

  /* ---------- Aba 3 — Preço de venda ---------- */
  const modoValido = m => m === 'fixo' || m === 'sobreCusto' || m === 'dentro';
  function precoVenda(inp, cfg) {
    cfg = cfgOf(cfg);
    const compra = N(inp.compra), frete = N(inp.frete), outros = N(inp.outros);
    const custo = compra.add(frete).add(outros);
    if (!(has(inp.compra) || has(inp.frete) || has(inp.outros)) || custo.sign() <= 0) return { estado: 'sem-custo' };
    const pct = x => N(x).div(100);
    const com = inp.comissao || {}, mar = inp.margem || {};
    const cv = N(com.valor), mv = N(mar.valor);
    let fixos = ZERO, sobreCusto = ZERO, dentro = ZERO;
    const aplica = (def, v) => { if (!def || !modoValido(def.modo)) return; if (def.modo === 'fixo') fixos = fixos.add(v); else if (def.modo === 'sobreCusto') sobreCusto = sobreCusto.add(v.div(100)); else dentro = dentro.add(v.div(100)); };
    aplica(com, cv); aplica(mar, mv);
    const imps = (inp.impostos || []).map(i => ({ ...i, a: pct(i.aliq) })).filter(i => !i.a.isZero());
    const internos = imps.filter(i => i.modo !== 'fora'), externos = imps.filter(i => i.modo === 'fora');
    const sInt = internos.reduce((s, i) => s.add(i.a), ZERO), sExt = externos.reduce((s, i) => s.add(i.a), ZERO);
    dentro = dentro.add(sInt);
    if (dentro.gte(1)) return { estado: 'invalido', dentro };
    const acrescimos = fixos.add(custo.mul(sobreCusto));
    const precoInterno = custo.add(acrescimos).div(ONE.sub(dentro)).ceilTo(2);
    const baseExterna = inp.externosSobreIcms ? precoInterno : precoInterno.mul(ONE.sub(sInt));
    const venda = precoInterno.add(baseExterna.mul(sExt)).ceilTo(2);

    // detalhamento: cada parcela com 2 casas; resíduo da etapa interna vai à margem interna (se houver)
    const r2 = v => v.roundTo(2);
    const parcelaDe = (def, v) => !def || !modoValido(def.modo) || v.isZero() ? ZERO
      : def.modo === 'fixo' ? v : def.modo === 'sobreCusto' ? custo.mul(v.div(100)) : precoInterno.mul(v.div(100));
    const linhas = [];
    const comV = r2(parcelaDe(com, cv));
    let marV = r2(parcelaDe(mar, mv));
    const impI = internos.map(i => ({ id: i.id, nome: i.nome, aliq: N(i.aliq), v: r2(precoInterno.mul(i.a)), lado: 'dentro' }));
    const somaCustoLinhas = [compra, frete, outros].reduce((s, x) => s.add(x), ZERO);
    if (mar && mar.modo === 'dentro' && !mv.isZero()) {
      marV = precoInterno.sub(somaCustoLinhas).sub(comV).sub(impI.reduce((s, x) => s.add(x.v), ZERO));
    }
    linhas.push({ id: 'compra', rotulo: 'Compra', v: compra }, { id: 'frete', rotulo: 'Frete', v: frete }, { id: 'outros', rotulo: 'Outros custos', v: outros });
    if (!comV.isZero() || (com.modo && !cv.isZero())) linhas.push({ id: 'comissao', rotulo: 'Comissão', v: comV });
    if (!marV.isZero() || (mar.modo && !mv.isZero())) linhas.push({ id: 'margem', rotulo: 'Margem', v: marV });
    impI.forEach(i => linhas.push({ id: i.id, rotulo: i.nome, v: i.v, aliq: i.aliq, lado: 'dentro' }));
    const soma = ls => ls.reduce((s, x) => s.add(x.v), ZERO);
    const visiveis = linhas.filter(l => !(['compra', 'frete', 'outros'].includes(l.id) && l.v.isZero()));
    let somaTudo = soma(visiveis);
    const temExt = externos.length > 0;
    const out = { estado: 'ok', custo, precoInterno, venda, linhas: visiveis, temExternos: temExt, dentro, sExt, sInt };
    if (temExt) {
      const base = inp.externosSobreIcms ? precoInterno : precoInterno.mul(ONE.sub(sInt));
      out.externos = externos.map(i => ({ id: i.id, rotulo: i.nome, aliq: N(i.aliq), v: r2(base.mul(i.a)), lado: 'fora' }));
      out.arredondamento = venda.sub(somaTudo).sub(soma(out.externos));
      // parte interna: o que sobra entre soma das linhas internas e o preço interno
      out.arredondamentoInterno = precoInterno.sub(somaTudo);
      out.arredondamento = venda.sub(precoInterno).sub(soma(out.externos)).add(out.arredondamentoInterno);
    } else {
      out.externos = [];
      out.arredondamento = venda.sub(somaTudo);
    }
    out.arredondamento = out.arredondamento.roundTo(2);
    return out;
  }

  /* ---------- Frete pela viagem ---------- */
  function fretePorViagem(inp, cfg) {
    cfg = cfgOf(cfg);
    const erros = {};
    const kg = q(cfg.kgSaca);
    // carga líquida (t)
    let carga = null;
    if (inp.cargaModo === 'tabela') {
      const c = cfg.caminhoes.find(x => x.id === inp.caminhao);
      if (!c) erros.carga = 'Escolha o caminhão.'; else carga = q(c.t);
    } else if (inp.cargaModo === 'bruto') {
      const b = N(inp.pesoBruto), t = N(inp.tara);
      carga = b.sub(t);
      if (!has(inp.pesoBruto) || carga.sign() <= 0) { erros.carga = 'O peso bruto precisa ser maior que a tara.'; carga = null; }
    } else {
      carga = has(inp.cargaT) ? N(inp.cargaT) : null;
      if (carga == null || carga.sign() <= 0) { erros.carga = 'Informe a carga líquida em toneladas.'; carga = null; }
    }
    // valor do frete
    let base = null;
    if (inp.cobranca === 'km') base = has(inp.distKm) && has(inp.valorKm) ? N(inp.distKm).mul(N(inp.valorKm)) : null;
    else if (inp.cobranca === 'viagem') base = has(inp.valorViagem) ? N(inp.valorViagem) : null;
    else base = has(inp.valorTon) && carga ? N(inp.valorTon).mul(carga) : null;
    const ped = N(inp.pedagio), pedSomado = (inp.pedagioModo || 'somado') === 'somado';
    if (base == null || carga == null) return { ok: false, erros };
    const viagem = base.add(pedSomado ? ped : ZERO);
    const freteTon = viagem.div(carga), freteSc = freteTon.mul(kg).div(1000);
    let adiant = ZERO;
    if (has(inp.adiantValor)) adiant = inp.adiantTipo === 'pct' ? viagem.mul(N(inp.adiantValor)).div(100) : N(inp.adiantValor);
    if (adiant.gt(viagem)) erros.adiant = 'O adiantamento não pode passar do valor do frete.';
    return { ok: !erros.adiant, erros, viagem, freteTon, freteSc, adiant, saldo: viagem.sub(adiant), carga, pedagioParte: pedSomado ? ZERO : ped };
  }

  return { Q, q, ZERO, ONE, parseBR, fmtNum, fmtBRL, fmtCampo, paridade, liquido, sugestaoFundo, precoVenda, fretePorViagem, DEFAULT_CONFIG };
});
