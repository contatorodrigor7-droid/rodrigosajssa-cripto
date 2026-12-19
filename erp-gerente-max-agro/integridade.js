'use strict';
/* ===== Integridade: regras compartilhadas entre os módulos (sem tela) =====
   Centraliza o que antes era calculado de formas diferentes em cada tela:
   totais da NF-e, validação do XML, parcelas, estoque disponível, precisão
   decimal, regimes tributários e transação atômica. Simulador: nada é transmitido à SEFAZ. */

const UF_COD = { RO: 11, AC: 12, AM: 13, RR: 14, PA: 15, AP: 16, TO: 17, MA: 21, PI: 22, CE: 23, RN: 24, PB: 25, PE: 26, AL: 27, SE: 28, BA: 29, MG: 31, ES: 32, RJ: 33, SP: 35, PR: 41, SC: 42, RS: 43, MS: 50, MT: 51, GO: 52, DF: 53 };
const rN = (v, d) => { const f = Math.pow(10, d); return Math.round((+v || 0) * f + (v < 0 ? -1e-9 : 1e-9)) / f; };
const cents = v => Math.round((+v || 0) * 100 + ((+v || 0) < 0 ? -1e-7 : 1e-7));

/* ---------- Totais da NF-e (leiaute 4.00, grupo ICMSTot) ---------- */
const NFE_COMP = ['vProd', 'vFrete', 'vSeg', 'vDesc', 'vOutro', 'vIPI', 'vII', 'vST', 'vFCPST', 'vIPIDevol', 'vICMSDeson'];
function totaisDe(n) {
  const t = {}, src = n.tot || {};
  NFE_COMP.forEach(k => { t[k] = +src[k] || 0; });
  const sp = r2((n.itens || []).reduce((a, i) => a + (+i.vProd || 0), 0));
  if (src.vProd == null) t.vProd = sp;
  return t;
}
// vNF = vProd − vDesc − vICMSDeson + vST + vFCPST + vFrete + vSeg + vOutro + vII + vIPI + vIPIDevol
function nfeCalcVNF(t) { return r2(t.vProd - t.vDesc - t.vICMSDeson + t.vST + t.vFCPST + t.vFrete + t.vSeg + t.vOutro + t.vII + t.vIPI + t.vIPIDevol); }
function nfeValores(n) {
  const t = totaisDe(n), calc = nfeCalcVNF(t), inf = (n.tot && n.tot.vNF != null) ? r2(n.tot.vNF) : null, vNF = inf != null ? inf : calc;
  const dups = (n.dups || []).filter(d => d.valor > 0), sd = r2(dups.reduce((a, d) => a + d.valor, 0));
  const adic = r2(t.vFrete + t.vSeg + t.vOutro + t.vII + t.vIPI + t.vST + t.vFCPST - t.vDesc);
  return { t, vNFcalc: calc, vNFinformado: inf, vNF, divergencia: inf != null ? r2(inf - calc) : 0,
    produtos: t.vProd, fiscal: vNF, financeiro: vNF, somaDups: sd, custoAdic: adic, custoAquisicao: r2(t.vProd + adic) };
}
// rateio proporcional ao valor dos produtos; o resíduo de centavos fica no último item
function ratear(valor, itens) {
  const base = itens.reduce((a, i) => a + (+i.vProd || 0), 0); let acc = 0;
  return itens.map((i, k) => { const v = !base ? 0 : (k === itens.length - 1 ? r2(valor - acc) : r2(valor * i.vProd / base)); acc = r2(acc + v); return v; });
}

/* ---------- Documentos: CNPJ e chave de acesso ---------- */
function cnpjOk(s) {
  const d = digits(s); if (d.length === 11) return cpfOk(d); if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (b, w) => { let t = 0; for (let i = 0; i < w.length; i++) t += (+b[i]) * w[i]; const r = t % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]), d2 = dv(d, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === +d[12] && d2 === +d[13];
}
function cpfOk(d) {
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = n => { let t = 0; for (let i = 0; i < n; i++) t += (+d[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +d[9] && dv(10) === +d[10];
}
function chaveDV(c43) { let p = 2, t = 0; for (let i = c43.length - 1; i >= 0; i--) { t += (+c43[i]) * p; p = p === 9 ? 2 : p + 1; } const r = t % 11; return r < 2 ? 0 : 11 - r; }
function chaveInfo(ch) {
  const c = digits(ch); if (c.length !== 44) return { ok: false, erro: 'A chave de acesso deve ter 44 dígitos (informada: ' + c.length + ').' };
  const i = { cUF: c.slice(0, 2), aamm: c.slice(2, 6), cnpj: c.slice(6, 20), mod: c.slice(20, 22), serie: String(+c.slice(22, 25)), nNF: String(+c.slice(25, 34)), tpEmis: c[34], dv: +c[43] };
  if (chaveDV(c.slice(0, 43)) !== i.dv) return Object.assign(i, { ok: false, erro: 'Dígito verificador da chave de acesso inválido.' });
  return Object.assign(i, { ok: true });
}

/* ---------- Validação do XML / nota importada ---------- */
function validaNFe(n, ctx) {
  ctx = ctx || {}; const erros = [], avisos = [], pend = [], notas = ctx.notas || [];
  const itens = n.itens || [], v = nfeValores(n), imp = !!n.xmlRaw;
  // estrutura e leiaute
  if (!itens.length) pend.push('Estrutura: a nota não possui itens (det).');
  if (!n.emit || !digits(n.emit.cnpj)) pend.push('Emitente sem CNPJ/CPF.');
  if (!n.num) pend.push('Número da nota ausente.');
  if (!n.serie && n.serie !== 0) pend.push('Série da nota ausente.');
  if (!n.emissao || !/^\d{4}-\d{2}-\d{2}$/.test(n.emissao) || isNaN(Date.parse(n.emissao))) pend.push('Data de emissão ausente ou inválida.');
  else if (n.emissao > (ctx.hoje || new Date().toISOString().slice(0, 10))) erros.push('Data de emissão no futuro (' + n.emissao + ').');
  if (!n.chave) pend.push('Chave de acesso ausente.');
  // chave de acesso
  if (n.chave) {
    const ci = chaveInfo(n.chave);
    if (!ci.ok) erros.push(ci.erro);
    else {
      if (ci.mod !== '55') erros.push('Modelo da chave (' + ci.mod + ') diferente de 55 (NF-e).');
      if (n.emit && digits(n.emit.cnpj) && ci.cnpj !== digits(n.emit.cnpj).padStart(14, '0')) erros.push('CNPJ da chave difere do CNPJ do emitente.');
      if (n.emit && UF_COD[n.emit.uf] && String(UF_COD[n.emit.uf]) !== ci.cUF) erros.push('UF da chave (' + ci.cUF + ') difere da UF do emitente (' + n.emit.uf + ').');
      if (n.num && String(+n.num) !== ci.nNF) erros.push('Número da nota (' + n.num + ') difere do número na chave (' + ci.nNF + ').');
      if (n.serie != null && n.serie !== '' && String(+n.serie) !== ci.serie) erros.push('Série (' + n.serie + ') difere da série na chave (' + ci.serie + ').');
      if (n.emissao && /^\d{4}-\d{2}-\d{2}$/.test(n.emissao) && ci.aamm !== n.emissao.slice(2, 4) + n.emissao.slice(5, 7)) erros.push('Ano/mês da chave (' + ci.aamm + ') difere da data de emissão.');
    }
  }
  // emitente e destinatário
  if (n.emit && digits(n.emit.cnpj) && !cnpjOk(n.emit.cnpj)) erros.push('CNPJ/CPF do emitente com dígito verificador inválido.');
  if (n.destDoc) {
    if (!cnpjOk(n.destDoc)) erros.push('CNPJ/CPF do destinatário com dígito verificador inválido.');
    else if (ctx.empresa && digits(ctx.empresa.cnpj) && digits(ctx.empresa.cnpj) !== digits(n.destDoc)) erros.push('O destinatário da nota não é o estabelecimento cadastrado.');
  }
  // duplicidade
  if (n.chave && notas.some(x => x.chave === n.chave && x.status !== 'Cancelada')) erros.push('Nota já lançada (mesma chave de acesso).');
  else if (n.emit && notas.some(x => x.dir === 'E' && x.status !== 'Cancelada' && x.emit && digits(x.emit.cnpj) === digits(n.emit.cnpj) && String(x.num) === String(n.num) && String(x.serie) === String(n.serie))) erros.push('Nota já lançada (mesmo emitente, número e série).');
  // ambiente
  if (n.tpAmb != null && n.tpAmb !== '') {
    if (!['1', '2'].includes(String(n.tpAmb))) erros.push('Ambiente (tpAmb) inválido: ' + n.tpAmb + '.');
    else if (String(n.tpAmb) === '2') avisos.push('XML emitido em ambiente de homologação (sem valor fiscal). No simulador é aceito apenas para teste.');
  }
  // produtos e unidades
  itens.forEach((i, k) => {
    const p = 'Item ' + (k + 1) + ': ';
    if (!i.desc) pend.push(p + 'descrição ausente.');
    if (!/^\d{8}$/.test(digits(i.ncm))) erros.push(p + 'NCM inválido (' + (i.ncm || 'vazio') + ').');
    if (!i.un) erros.push(p + 'unidade comercial ausente.');
    if (!(+i.qtd > 0)) erros.push(p + 'quantidade deve ser maior que zero.');
    if (!(+i.vUn >= 0)) erros.push(p + 'valor unitário inválido.');
    if (i.cfopOrig && !/^\d{4}$/.test(String(i.cfopOrig))) erros.push(p + 'CFOP inválido (' + i.cfopOrig + ').');
    if (Math.abs((+i.qtd || 0) * (+i.vUn || 0) - (+i.vProd || 0)) > 0.011) erros.push(p + 'quantidade × valor unitário (' + brl(r2(i.qtd * i.vUn)) + ') difere do valor do item (' + brl(i.vProd) + ').');
    if ((+i.vICMS || 0) > (+i.vBC || 0) + 0.005 && (+i.vBC || 0) > 0) erros.push(p + 'valor do ICMS maior que a base de cálculo.');
  });
  // valores e totais
  const sp = r2(itens.reduce((a, i) => a + (+i.vProd || 0), 0));
  if (n.tot && n.tot.vProd != null && Math.abs(n.tot.vProd - sp) > 0.011) erros.push('vProd do total (' + brl(n.tot.vProd) + ') difere da soma dos itens (' + brl(sp) + ').');
  if (v.vNFinformado != null && Math.abs(v.divergencia) > 0.011) erros.push('vNF informado (' + brl(v.vNFinformado) + ') difere do calculado pelos componentes (' + brl(v.vNFcalc) + '): diferença de ' + brl(Math.abs(v.divergencia)) + '.');
  NFE_COMP.forEach(k => { if (n.tot && n.tot[k] != null && !(+n.tot[k] >= 0)) erros.push('Total ' + k + ' negativo ou inválido.'); });
  // cobrança
  const dups = n.dups || [];
  if (dups.length) {
    if (dups.some(d => !(d.valor > 0))) erros.push('Duplicata com valor zero ou negativo.');
    if (dups.some(d => !d.venc || isNaN(Date.parse(d.venc)))) erros.push('Duplicata sem vencimento válido.');
    if (Math.abs(v.somaDups - v.vNF) > 0.011) erros.push('Soma das duplicatas (' + brl(v.somaDups) + ') difere do total da NF-e (' + brl(v.vNF) + ').');
  }
  // autorização e assinatura (somente XML importado; o simulador não consulta a SEFAZ)
  if (imp) {
    if (!n.prot) avisos.push('XML sem protocolo de autorização (não é procNFe). A autorização não pode ser confirmada no simulador.');
    if (n.assinado === false) avisos.push('XML sem assinatura digital (Signature).');
  }
  return { erros, avisos, pendencias: pend, ok: !erros.length && !pend.length, incompleto: pend.length > 0 };
}

/* ---------- Unidades e precisão decimal ---------- */
// valor da linha calculado SEMPRE a partir de quantidade × preço na unidade comercial (sem arredondar o preço por kg)
const valorLinha = (qtd, preco) => r2((+qtd || 0) * (+preco || 0));
const precoPorKg = (total, kg) => (kg > 0 ? rN(total / kg, 10) : 0);
function convUn(q, de, para, fator) {
  const kg = toKg(q, de, fator); if (kg == null) return null;
  const f = toKg(1, para, fator); return f ? kg / f : null;
}

/* ---------- Parcelas ---------- */
// Distribui os centavos: as primeiras parcelas recebem 1 centavo a mais cada, sem alterar o total.
function parcelar(total, n, dias, hoje, addDaysFn) {
  const T = cents(total); n = +n; dias = +dias;
  if (!(T > 0)) return { erro: 'Total inválido para parcelamento (deve ser maior que zero).' };
  if (!Number.isInteger(n) || n < 1) return { erro: 'Informe ao menos 1 parcela (valor inteiro).' };
  if (n > 120) return { erro: 'Número de parcelas acima do limite (120).' };
  if (!Number.isInteger(dias) || dias < 0) return { erro: 'Intervalo entre parcelas inválido (use dias inteiros, 0 ou mais).' };
  if (n > 1 && dias === 0) return { erro: 'Para mais de uma parcela, o intervalo deve ser de pelo menos 1 dia.' };
  const base = Math.floor(T / n), resto = T - base * n;
  const out = []; for (let k = 1; k <= n; k++) out.push({ venc: addDaysFn(hoje, dias * k), valor: (base + (k <= resto ? 1 : 0)) / 100 });
  return { parcelas: out };
}
function errParcelas(parcs, total) {
  if (!parcs || !parcs.length) return 'Não há parcelas definidas.';
  for (let k = 0; k < parcs.length; k++) {
    const p = parcs[k];
    if (!(p.valor > 0)) return 'Parcela ' + (k + 1) + ' com valor zero ou negativo.';
    if (!p.venc || isNaN(Date.parse(p.venc))) return 'Informe o vencimento da parcela ' + (k + 1) + '.';
    if (k && p.venc < parcs[k - 1].venc) return 'O vencimento da parcela ' + (k + 1) + ' é anterior ao da parcela ' + k + '.';
  }
  const s = parcs.reduce((a, p) => a + cents(p.valor), 0);
  if (s !== cents(total)) return 'A soma das parcelas (' + brl(s / 100) + ') difere do total (' + brl(total) + ').';
  return '';
}

/* ---------- Estoque: uma única definição de disponibilidade ---------- */
// usado = { posId: kg } já adicionado na nota em andamento
function estoqueDisp(est, prodId, usado) {
  usado = usado || {};
  const lotes = est.filter(e => e.prodId === prodId && e.local !== 'ALM' && e.kg > 0);
  const soma = (arr, f) => arr.reduce((a, e) => a + f(e), 0);
  const fisico = soma(lotes, e => e.kg), reservado = soma(lotes, e => e.resKg || 0), comp = soma(lotes, e => usado[e.id] || 0);
  const fe = lotes.filter(e => e.fimEsp), mi = lotes.filter(e => !e.fimEsp);
  const livre = e => Math.max(0, e.kg - (e.resKg || 0) - (usado[e.id] || 0));
  return { fisico, reservado, comprometido: comp, fimEspecifico: soma(fe, e => e.kg), jaNaNota: comp,
    dispMI: soma(mi, livre), dispExp: soma(lotes, livre), dispTotalLivre: fisico - reservado };
}

/* ---------- Regimes tributários (tratamentos individuais) ---------- */
const REGIMES = {
  SN: { nome: 'Simples Nacional', icmsDestacado: false, pisCofins: 'DAS', creditaPisCofins: false, creditaIcms: false, obs: 'ICMS, PIS e COFINS recolhidos no DAS; sem destaque na NF (CSOSN). Crédito de ICMS só pelo art. 23 da LC 123/06 (não simulado).' },
  LP: { nome: 'Lucro Presumido', icmsDestacado: true, pisCofins: 'CUMULATIVO', creditaPisCofins: false, creditaIcms: true, obs: 'PIS/COFINS cumulativos (sem crédito); ICMS destacado e creditável conforme a operação.' },
  LR: { nome: 'Lucro Real', icmsDestacado: true, pisCofins: 'NAO_CUMULATIVO', creditaPisCofins: true, creditaIcms: true, obs: 'PIS/COFINS não cumulativos, com créditos sobre aquisições; ICMS destacado e creditável.' }
};
const regInfo = r => REGIMES[r] || REGIMES.SN;

/* ---------- Transação atômica e proteção contra duplo processamento ---------- */
let TX_LOCK = false;
function transacao(nome, fn) {
  if (TX_LOCK) return { ok: false, erro: 'Já existe um processamento em andamento (' + nome + ').' };
  TX_LOCK = true; const snap = JSON.stringify(DB);
  try { const r = fn(); return { ok: true, r }; }
  catch (e) { DB = JSON.parse(snap); return { ok: false, erro: (e && e.message) || String(e), revertido: true }; }
  finally { TX_LOCK = false; }
}

/* ---------- Estorno / cancelamento e devoluções (somente regras; sem tela) ---------- */
function titulosDe(nf) { return DB.titulos.filter(t => t.nfId === nf.id); }
function estornarNota(id, motivo) {
  const nf = DB.notas.find(n => n.id === id); if (!nf) return { ok: false, erro: 'Nota não encontrada.' };
  if (nf.status === 'Cancelada') return { ok: false, erro: 'Nota já cancelada.' };
  if (!motivo || String(motivo).trim().length < 15) return { ok: false, erro: 'Informe a justificativa do cancelamento (mínimo de 15 caracteres).' };
  if ((nf.devolvido || []).some(x => x > 0)) return { ok: false, erro: 'A nota possui devolução; cancele a devolução antes.' };
  const tit = titulosDe(nf);
  if (tit.some(t => t.status === 'Pago' || t.status === 'Baixado')) return { ok: false, erro: 'Há título já baixado; faça a devolução em vez do cancelamento.' };
  return transacao('estorno', () => {
    nf.itens.forEach(it => {
      if (nf.dir === 'E') {
        (it.alloc || []).forEach(a => {
          const pos = DB.est.find(x => x.lote === it.lote && x.local === a.local && x.prodId === it.prodId);
          if (!pos || pos.kg + 0.001 < a.kg) throw new Error('Estoque do lote ' + it.lote + ' já foi consumido; não é possível estornar a entrada.');
          pos.kg = r2(pos.kg - a.kg); pos.resKg = Math.max(0, r2(pos.resKg - (a.res || 0))); addMov('ESTORNO', pos, a.kg, nf.num + '/' + nf.serie, { origem: 'Cancelamento da NF de entrada' });
        });
      } else {
        (it.picks || []).forEach(k => { const pos = DB.est.find(x => x.id === k.posId); if (!pos) throw new Error('Posição de estoque da baixa não existe mais.'); pos.kg = r2(pos.kg + k.kg); addMov('ESTORNO', pos, k.kg, nf.num + '/' + nf.serie, { origem: 'Cancelamento da NF de saída' }); });
      }
    });
    tit.forEach(t => { t.status = 'Cancelado'; });
    nf.status = 'Cancelada'; nf.cancelamento = { data: today(), motivo: String(motivo).trim() };
    return nf;
  });
}
// itensDev: [{ i: índice do item, kg }]  (devolução parcial ou total, acumulada por item)
function devolverNota(id, itensDev) {
  const nf = DB.notas.find(n => n.id === id); if (!nf) return { ok: false, erro: 'Nota não encontrada.' };
  if (nf.status === 'Cancelada') return { ok: false, erro: 'Nota cancelada não admite devolução.' };
  nf.devolvido = nf.devolvido || nf.itens.map(() => 0);
  for (const d of itensDev) {
    const it = nf.itens[d.i]; if (!it) return { ok: false, erro: 'Item inexistente.' };
    if (!(d.kg > 0)) return { ok: false, erro: 'Quantidade devolvida deve ser maior que zero.' };
    if (d.kg + nf.devolvido[d.i] > it.kg + 0.001) return { ok: false, erro: 'Devolução do item ' + (d.i + 1) + ' excede a quantidade da nota (' + nf.devolvido[d.i] + ' já devolvido de ' + it.kg + ' kg).' };
  }
  return transacao('devolucao', () => {
    let vDev = 0;
    itensDev.forEach(d => {
      const it = nf.itens[d.i], frac = d.kg / it.kg, v = r2(it.vProd * frac); vDev = r2(vDev + v); nf.devolvido[d.i] = r2(nf.devolvido[d.i] + d.kg);
      if (nf.dir === 'S') { // cliente devolve: estoque volta às posições originais, na ordem da baixa
        let falta = d.kg;
        (it.picks || []).forEach(k => { if (falta <= 0) return; const q = Math.min(falta, k.kg), pos = DB.est.find(x => x.id === k.posId); if (!pos) throw new Error('Posição de estoque original não existe mais.'); pos.kg = r2(pos.kg + q); addMov('DEVOLUÇÃO', pos, q, nf.num + '/' + nf.serie, { origem: 'Devolução de venda' }); falta = r2(falta - q); });
      } else { // devolução ao fornecedor: precisa de saldo
        let falta = d.kg;
        (it.alloc || []).forEach(a => { if (falta <= 0) return; const q = Math.min(falta, a.kg), pos = DB.est.find(x => x.lote === it.lote && x.local === a.local && x.prodId === it.prodId); if (!pos || pos.kg - pos.resKg + 0.001 < q) throw new Error('Saldo livre insuficiente no lote ' + it.lote + ' para devolver ' + q + ' kg.'); pos.kg = r2(pos.kg - q); addMov('DEVOLUÇÃO', pos, q, nf.num + '/' + nf.serie, { origem: 'Devolução ao fornecedor' }); falta = r2(falta - q); });
      }
    });
    // financeiro: reduz títulos ainda abertos, da última parcela para a primeira
    let resta = vDev; const tit = titulosDe(nf).filter(t => t.status === 'Aberto').sort((a, b) => b.venc.localeCompare(a.venc));
    tit.forEach(t => { if (resta <= 0) return; const q = Math.min(t.valor, resta); t.valor = r2(t.valor - q); resta = r2(resta - q); if (t.valor <= 0) t.status = 'Cancelado'; });
    nf.devolucoes = (nf.devolucoes || []).concat([{ data: today(), valor: vDev, itens: itensDev, creditoPendente: resta }]);
    nf.statusDev = nf.devolvido.every((x, k) => Math.abs(x - nf.itens[k].kg) < 0.001) ? 'Devolução total' : 'Devolução parcial';
    return { vDev, creditoPendente: resta };
  });
}

/* ---------- Conciliação entre DANFE, financeiro, estoque, livro fiscal e painel ---------- */
function conciliar(db) {
  const div = [], notas = db.notas.filter(n => n.status !== 'Cancelada');
  notas.forEach(n => {
    const rot = (n.dir === 'E' ? 'Entrada ' : 'Saída ') + n.num + '/' + n.serie;
    const sp = r2(n.itens.reduce((a, i) => a + i.vProd, 0));
    if (n.totais && Math.abs(n.totais.produtos - sp) > 0.011) div.push(rot + ': soma dos itens (' + sp + ') ≠ total de produtos (' + n.totais.produtos + ').');
    if (n.totais && n.tot == null && n.dir === 'E' && Math.abs(n.vNF - n.totais.fiscal) > 0.011) div.push(rot + ': vNF ≠ valor fiscal.');
    const tit = db.titulos.filter(t => t.nfId === n.id && t.status !== 'Cancelado');
    const dev = (n.devolucoes || []).reduce((a, d) => a + d.valor, 0);
    const finNota = n.totais ? n.totais.financeiro : n.vNF;
    const comFin = n.itens.some(i => { const o = (db.ops || []).find(x => x.id === i.opId); return o && o.fin; });
    if (comFin) { const st = r2(tit.reduce((a, t) => a + t.valor, 0)); if (Math.abs(st - (finNota - dev)) > 0.011 && !(n.devolucoes || []).some(d => d.creditoPendente > 0)) div.push(rot + ': soma dos títulos (' + st + ') ≠ valor financeiro (' + r2(finNota - dev) + ').'); }
    const ids = {}; db.titulos.filter(t => t.nfId === n.id).forEach(t => { const k = t.parc; ids[k] = (ids[k] || 0) + 1; }); Object.keys(ids).forEach(k => { if (ids[k] > 1) div.push(rot + ': título duplicado na parcela ' + k + '.'); });
    const kgNota = n.itens.reduce((a, i) => a + (i.kg || 0), 0), movs = db.movs.filter(m => m.nf === n.num + '/' + n.serie && ['ENTRADA', 'SAÍDA'].includes(m.tipo)).reduce((a, m) => a + m.kg, 0);
    const op = i => (db.ops || []).find(x => x.id === i.opId);
    const kgEst = n.itens.filter(i => op(i) && ((n.dir === 'E' && op(i).estoque === 'ENTRA') || (n.dir === 'S' && op(i).estoque === 'SAI'))).reduce((a, i) => a + (i.kg || 0), 0);
    if (kgEst && Math.abs(kgEst - movs) > 0.01) div.push(rot + ': quantidade da nota (' + kgEst + ' kg) ≠ movimentações de estoque (' + movs + ' kg).');
  });
  const nega = db.est.filter(e => e.kg < -0.001 || e.resKg < -0.001 || e.resKg > e.kg + 0.001); nega.forEach(e => div.push('Estoque inconsistente no lote ' + e.lote + ' (kg ' + e.kg + ', reservado ' + e.resKg + ').'));
  return { ok: !div.length, divergencias: div };
}

if (typeof module !== 'undefined') module.exports = { UF_COD, nfeValores, nfeCalcVNF, ratear, cnpjOk, chaveInfo, chaveDV, validaNFe, valorLinha, precoPorKg, convUn, parcelar, errParcelas, estoqueDisp, REGIMES, regInfo, transacao, estornarNota, devolverNota, totaisDe, conciliar };
