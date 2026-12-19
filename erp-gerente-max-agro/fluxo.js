// Quantidade sem zeros desnecessários: 1.000 (inteiro) ou 12,5 (fracionado)
'use strict';
/* ===== Entrada de NF-e (6 etapas), Saída de NF-e e DANFE de simulação ===== */
/* ORDEM FIXA DO FLUXO (definida pelo usuário): 0 Nota → 1 Fornecedor → 2 Operação fiscal → 3 Produtos → 4 Estoque (oculta) → 5 Finalizar.
   Depois do Fornecedor vem SEMPRE a Operação fiscal, sem janela de cadastro no meio: produto não cadastrado só é tratado na etapa Produtos.
   Qualquer mudança aqui deve passar por fluxoSelfTest(). */
const STEPS = ['Importar XML', 'Fornecedor', 'Operação fiscal', 'Produtos', 'Estoque', 'Finalizar'];
let W = null; // entrada em andamento
let S = null; // saída em andamento

/* ---------- Notas de exemplo e leitura de XML ---------- */
function mkItem(n, cProd, desc, ncm, cfop, un, qtd, vUn, cst, pct){
  const vProd = r2(qtd * vUn);
  return { n, cProd, desc, ncm, cfopOrig: cfop, un, qtd, vUn, vProd, cstOrig: cst, vBC: pct ? vProd : 0, vICMS: pct ? r2(vProd * pct / 100) : 0 };
}
function emitDe(f, over){ return Object.assign({ cnpj: f.cnpj, nome: f.razao, ie: f.ie, end: f.end, nro: f.nro, bairro: f.bairro, cidade: f.cidade, uf: f.uf, cep: f.cep }, over || {}); }
function sampleNota(kind){
  const F = id => DB.fornecedores.find(f => f.id === id) || { id: 'X', razao: 'Fornecedor de exemplo ' + (id === 'F1' ? 'BA' : 'SP') + ' Ltda', cnpj: mkCnpj(id === 'F1' ? '55123450' : '55123456'), ie: '123456789', end: 'Rua Exemplo', nro: '100', bairro: 'Centro', cidade: id === 'F1' ? 'Barreiras' : 'Campinas', uf: id === 'F1' ? 'BA' : 'SP', cep: '' };
  const num = String(1000 + Math.floor(Math.random() * 8000)), hj = today(), base = { num, serie: '1', emissao: hj, natOp: 'VENDA DE MERC. ADQUIRIDA OU RECEBIDA DE TERCEIROS' };
  const ch = (cnpj, uf) => chaveSim(hj.slice(2, 4) + hj.slice(5, 7), cnpj, 1, +num, uf);
  let n;
  if (kind === 'SP5') { const f = F('F3'); n = Object.assign(base, { emit: emitDe(f, { end: 'Av. Nova Esperança', nro: '1000', bairro: 'Distrito Industrial', cep: '14000000' }), itens: [
    mkItem(1, 'MIL-01', 'MILHO EM GRAO A GRANEL', '10059010', '6102', 'SC', 500, 62, '00', 7), mkItem(2, 'SOJ-01', 'SOJA EM GRAO A GRANEL', '12019000', '6102', 'SC', 400, 128, '00', 7),
    mkItem(3, 'BAG-1T', 'BIG BAG 1 TONELADA', '63053390', '6102', 'UN', 40, 18.5, '00', 7), mkItem(4, 'LON-01', 'LONA DE COBERTURA PARA SILO', '39269090', '6102', 'UN', 2, 420, '00', 7), mkItem(5, 'PAP-A4', 'PAPEL SULFITE A4 CAIXA C/ 10 RESMAS', '48025610', '6102', 'CX', 10, 215, '00', 7)] }); }
  else if (kind === 'BA2') { const f = F('F1'); n = Object.assign(base, { emit: emitDe(f), itens: [mkItem(1, '001', 'MILHO GRAO', '10059010', '5102', 'KG', 40000, 1.02, '51', 0), mkItem(2, '002', 'SOJA GRAO', '12019000', '5102', 'KG', 20000, 2.15, '51', 0)] }); }
  else if (kind === 'TO_NOVO') n = Object.assign(base, { emit: { cnpj: mkCnpj('77123456'), nome: 'Agropecuária Matopiba Tocantins Ltda', ie: '294512337', end: 'Rodovia TO-080, km 22', nro: 'S/N', bairro: 'Zona Rural', cidade: 'Gurupi', uf: 'TO', cep: '77400000' }, itens: [mkItem(1, 'SG-10', 'SORGO GRANIFERO EM GRAOS', '10079000', '6102', 'KG', 45000, 0.95, '00', 12)] });
  else if (kind === 'FE') { const f = F('F3'); n = Object.assign(base, { natOp: 'REMESSA C/ FIM ESPECIFICO DE EXPORTACAO', emit: emitDe(f), itens: [mkItem(1, 'MIL-01', 'MILHO EM GRAO A GRANEL', '10059010', '6502', 'KG', 60000, 1.0, '41', 0)] }); }
  else { const f = F('F5'); n = Object.assign(base, { emit: emitDe(f), itens: [mkItem(1, 'EPI-10', 'LUVA DE SEGURANCA PAR', '40151900', '6102', 'UN', 60, 14.9, '00', 7), mkItem(2, 'PAP-A4', 'PAPEL SULFITE A4 CAIXA C/ 10 RESMAS', '48025610', '6102', 'CX', 6, 215, '00', 7), mkItem(3, 'LIM-02', 'DETERGENTE NEUTRO 5 LITROS', '34022000', '6102', 'UN', 12, 28, '00', 7)] }); }
  n.chave = ch(n.emit.cnpj, n.emit.uf);
  const tot = n.itens.reduce((a, i) => a + i.vProd, 0);
  n.dups = kind === 'SP5' ? [{ venc: addDays(hj, 30), valor: r2(tot / 2) }, { venc: addDays(hj, 60), valor: r2(tot - r2(tot / 2)) }] : [];
  return n;
}
const XLBL = { nNF: 'Número', serie: 'Série', dhEmi: 'Data/hora de emissão', dEmi: 'Data de emissão', dhSaiEnt: 'Data/hora saída/entrada', natOp: 'Natureza da operação', mod: 'Modelo', tpNF: 'Tipo (0 entrada / 1 saída)', idDest: 'Destino (1 interna, 2 interestadual, 3 exterior)', cMunFG: 'Cód. município do fato gerador', tpImp: 'Formato do DANFE', tpEmis: 'Tipo de emissão', cDV: 'Dígito verificador', tpAmb: 'Ambiente (1 produção, 2 homologação)', finNFe: 'Finalidade', indFinal: 'Consumidor final', indPres: 'Presença do comprador', procEmi: 'Processo de emissão', verProc: 'Versão do processo', cUF: 'Cód. UF', cNF: 'Código numérico', CNPJ: 'CNPJ', CPF: 'CPF', xNome: 'Razão social', xFant: 'Nome fantasia', IE: 'Inscrição estadual', IEST: 'IE do subst. tributário', IM: 'Inscrição municipal', CNAE: 'CNAE', CRT: 'Regime tributário (CRT)', xLgr: 'Logradouro', nro: 'Número', xCpl: 'Complemento', xBairro: 'Bairro', cMun: 'Cód. município', xMun: 'Município', UF: 'UF', CEP: 'CEP', cPais: 'Cód. país', xPais: 'País', fone: 'Telefone', indIEDest: 'Indicador de IE do destinatário', email: 'E-mail', cProd: 'Código do produto', cEAN: 'EAN', xProd: 'Descrição', NCM: 'NCM', CEST: 'CEST', CFOP: 'CFOP', uCom: 'Unidade comercial', qCom: 'Quantidade comercial', vUnCom: 'Valor unitário', vProd: 'Valor do produto', cEANTrib: 'EAN tributável', uTrib: 'Unidade tributável', qTrib: 'Quantidade tributável', vUnTrib: 'Valor unit. tributável', vFrete: 'Frete', vSeg: 'Seguro', vDesc: 'Desconto', vOutro: 'Outras despesas', indTot: 'Compõe o total da NF', orig: 'Origem da mercadoria', CST: 'CST', CSOSN: 'CSOSN', modBC: 'Modalidade da BC', vBC: 'Base de cálculo', pICMS: 'Alíquota (%)', vICMS: 'Valor do ICMS', pRedBC: 'Redução da BC (%)', pPIS: 'Alíquota PIS (%)', vPIS: 'Valor do PIS', pCOFINS: 'Alíquota COFINS (%)', vCOFINS: 'Valor da COFINS', vBCST: 'Base do ICMS ST', vICMSST: 'Valor do ICMS ST', vST: 'Valor do ICMS ST', vICMSDeson: 'ICMS desonerado', vFCP: 'Valor do FCP', vII: 'Imposto de importação', vIPI: 'Valor do IPI', vNF: 'Valor total da NF', vTotTrib: 'Total aprox. de tributos', modFrete: 'Modalidade do frete (9 = sem frete)', nFat: 'Nº da fatura', vOrig: 'Valor original', vLiq: 'Valor líquido', nDup: 'Nº da duplicata', dVenc: 'Vencimento', vDup: 'Valor da duplicata', infCpl: 'Informações complementares', infAdFisco: 'Informações ao fisco', nProt: 'Protocolo de autorização', dhRecbto: 'Data/hora de recebimento', cStat: 'Status', xMotivo: 'Motivo', digVal: 'Digest value', chNFe: 'Chave de acesso', qVol: 'Volumes', esp: 'Espécie', pesoL: 'Peso líquido', pesoB: 'Peso bruto', tPag: 'Forma de pagamento', vPag: 'Valor pago', indPag: 'Indicador de pagamento', vTroco: 'Troco' };
function xmlLeaves(el){
  const out = [];
  (function w(e, path){ const k = [...e.children]; if (!k.length) { const t = e.textContent.trim(); if (t) out.push([path, e.localName, t]); return; } k.forEach(c => w(c, path.concat(e.localName))); })(el, []);
  return out.map(([path, tag, t]) => { const grp = path[path.length - 1] || ''; const l = XLBL[tag] || tag; return [/^(ICMS|PIS|COFINS|IPI|II)/.test(grp) && grp !== tag ? grp + ' · ' + l : l, t]; });
}
function xmlInfo(doc, inf){
  const one = t => doc.getElementsByTagName(t)[0];
  const sec = (t, el) => el ? { t, rows: xmlLeaves(el) } : null;
  const secs = [sec('Identificação da nota', one('ide')), sec('Emitente', one('emit')), sec('Destinatário', one('dest')), sec('Totais', one('total')), sec('Transporte', one('transp')), sec('Cobrança (fatura e duplicatas)', one('cobr')), sec('Pagamento', one('pag')), sec('Informações adicionais', one('infAdic')), sec('Protocolo de autorização', one('infProt'))].filter(s => s && s.rows.length);
  secs.unshift({ t: 'Documento', rows: [['Chave de acesso', (inf.getAttribute('Id') || '').replace('NFe', '')], ['Versão do leiaute', inf.getAttribute('versao') || '']].filter(r => r[1]) });
  const its = [...doc.getElementsByTagName('det')].map((d, i) => ({ n: i + 1, rows: xmlLeaves(d) }));
  return { secs, its };
}
function parseNFeXML(txt){
  const doc = new DOMParser().parseFromString(txt, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML inválido.');
  const g = (el, t) => { const n = el && el.getElementsByTagName(t)[0]; return n ? n.textContent.trim() : ''; };
  const inf = doc.getElementsByTagName('infNFe')[0]; if (!inf) throw new Error('Arquivo não é uma NF-e (infNFe não encontrado).');
  const emit = doc.getElementsByTagName('emit')[0], en = emit ? emit.getElementsByTagName('enderEmit')[0] : null, ide = doc.getElementsByTagName('ide')[0];
  const itens = [...doc.getElementsByTagName('det')].map((d, i) => {
    const p = d.getElementsByTagName('prod')[0], ic = d.getElementsByTagName('ICMS')[0], sub = ic && ic.firstElementChild;
    return { n: i + 1, cProd: g(p, 'cProd'), desc: g(p, 'xProd'), ncm: g(p, 'NCM'), cfopOrig: g(p, 'CFOP'), un: g(p, 'uCom'), qtd: parseFloat(g(p, 'qCom')) || 0, vUn: parseFloat(g(p, 'vUnCom')) || 0, vProd: parseFloat(g(p, 'vProd')) || 0, cstOrig: sub ? (g(sub, 'CST') || g(sub, 'CSOSN')) : '', vBC: sub ? parseFloat(g(sub, 'vBC')) || 0 : 0, vICMS: sub ? parseFloat(g(sub, 'vICMS')) || 0 : 0 };
  });
  const dt = (g(ide, 'dhEmi') || g(ide, 'dEmi') || today()).slice(0, 10);
  return { num: g(ide, 'nNF'), serie: g(ide, 'serie'), chave: (inf.getAttribute('Id') || '').replace('NFe', ''), emissao: dt, natOp: g(ide, 'natOp'),
    emit: { cnpj: g(emit, 'CNPJ') || g(emit, 'CPF'), nome: g(emit, 'xNome'), ie: g(emit, 'IE'), end: g(en, 'xLgr'), nro: g(en, 'nro'), bairro: g(en, 'xBairro'), cidade: g(en, 'xMun'), uf: g(en, 'UF'), cep: g(en, 'CEP') },
    itens, dups: [...doc.getElementsByTagName('dup')].map(d => ({ venc: g(d, 'dVenc'), valor: parseFloat(g(d, 'vDup')) || 0 })), xml: xmlInfo(doc, inf), xmlRaw: txt,
    tot: (() => { const T = doc.getElementsByTagName('ICMSTot')[0]; if (!T) return null; const o = {}; ['vProd', 'vFrete', 'vSeg', 'vDesc', 'vOutro', 'vIPI', 'vII', 'vST', 'vFCPST', 'vIPIDevol', 'vICMSDeson', 'vNF'].forEach(k => { const t = g(T, k); if (t !== '') o[k] = parseFloat(t); }); return o; })(),
    tpAmb: g(ide, 'tpAmb'), destDoc: (() => { const d = doc.getElementsByTagName('dest')[0]; return d ? (g(d, 'CNPJ') || g(d, 'CPF')) : ''; })(), prot: g(doc.getElementsByTagName('infProt')[0], 'nProt'), assinado: doc.getElementsByTagName('Signature').length > 0, versaoLeiaute: inf.getAttribute('versao') || '' };
}

/* ---------- Estado e navegação do assistente ---------- */
const findForn = cnpj => DB.fornecedores.find(f => digits(f.cnpj) === digits(cnpj));
const curForn = () => DB.fornecedores.find(f => f.id === W.fornId);
const itens = () => W.nota.itens;
const itemProd = it => prodById(it.prodId);
const itemOp = it => opById(it.opId);
const itemKg = it => { const p = itemProd(it); return p && p.grao ? toKg(it.qtd, it.un, it.fatorKg) : null; };
const itGrao = it => { const p = itemProd(it); return p ? !!p.grao : isGrainNcm(it.ncm); };
const itNome = it => { const p = itemProd(it); return p ? p.nome : String(it.desc || 'Item'); };
const itKg = it => itGrao(it) ? (itemKg(it) != null ? itemKg(it) : toKg(it.qtd, it.un, it.fatorKg)) : null;
function novaEntrada(){ W = { conferente: '', step: 0, nota: null, fornId: null, atualizar: true, parc: null, sel: {}, loteCode: '', safra: '2025/26', umid: '' }; render(); }
function cancelarEntrada(){ W = null; render(); }
const validaXML = () => validaNFe(W.nota, { notas: DB.notas, empresa: DB.empresa });
function carregarNota(n){
  if (n.chave && DB.notas.some(x => x.chave === n.chave && x.status !== 'Cancelada')) { avisoNotaLancada(n); return; }
  if (!n.itens.length) { toast('NF-e sem itens.', 'err'); return; }
  W.nota = n; W.fornId = null; W.parc = null; render();
  const v = validaXML(); const m = v.pendencias[0] ? 'XML incompleto (pendência): ' + v.pendencias[0] : v.erros[0]; if (m) toast(m + (v.erros.length + v.pendencias.length > 1 ? ' (+' + (v.erros.length + v.pendencias.length - 1) + ' ocorrência(s))' : ''), 'err'); else if (v.avisos[0]) toast(v.avisos[0]);
}
function avisoNotaLancada(n){
  modal('<div style="text-align:center;padding:10px 6px"><svg width="64" height="64" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Atenção"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" fill="#FFCB05" stroke="#1a1a1a" stroke-width="1.4"/><path d="M12 9v4M12 17h.01" fill="none" stroke="#1a1a1a" stroke-width="2"/></svg><h3 style="margin:10px 0 6px">Essa Nota Fiscal já foi Lançada !</h3><p class="mut" style="margin:0">' + (n && n.num ? 'NF-e nº ' + esc(n.num) + ' · ' : '') + 'a chave de acesso já consta nas notas lançadas.</p></div><div class="mf" style="justify-content:center"><button class="btn pri" onclick="closeModal()">OK</button></div>');
}
function avisoFornNaoCad(){
  if (!W || !W.nota || W.step !== 1 || findForn(W.nota.emit.cnpj)) return;
  modal('<div style="text-align:center"><h3 style="margin-bottom:8px">Fornecedor não cadastrado</h3><p style="margin:0 0 4px">Confira os dados lidos da nota e cadastre com um clique.</p><div class="sm mut">' + esc(W.nota.emit.nome || '') + ' · CNPJ ' + fmtCnpj(W.nota.emit.cnpj) + '</div><div class="mf" style="justify-content:center;margin-top:16px"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button><button class="btn pri" style="min-width:110px" onclick="closeModal();cadForn()">Cadastrar agora</button></div></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(440px,100%)';
}
function lerXML(){ if (!($('#xmltxt').value || '').trim()) return; try { carregarNota(parseNFeXML($('#xmltxt').value)); } catch (e) { toast(e.message, 'err'); } }
function lerArquivo(inp){ const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { carregarNota(parseNFeXML(r.result)); } catch (e) { toast(e.message, 'err'); } }; r.readAsText(f); }
function xmlBonito(s){
  s = String(s).replace(/>\s+</g, '><').trim(); let ind = 0, out = [];
  s.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) => { if (txt) { if (out.length) out[out.length - 1] += txt; return m; }
    if (/^<\//.test(tag)) { ind = Math.max(0, ind - 1); const last = out[out.length - 1]; if (last !== undefined && /^\s*<[^\/?!][^>]*>[^<]*$/.test(last) && !/\/>$/.test(last)) { out[out.length - 1] += tag; return m; } out.push('  '.repeat(ind) + tag); }
    else if (/^<[?!]/.test(tag) || /\/>$/.test(tag)) out.push('  '.repeat(ind) + tag);
    else { out.push('  '.repeat(ind) + tag); ind++; }
    return m; });
  return out.join('\n');
}
function verXML(){
  if (!W || !W.nota || !W.nota.xmlRaw) { toast('Nenhum XML carregado.', 'err'); return; }
  let t; try { t = xmlBonito(W.nota.xmlRaw); } catch (e) { t = W.nota.xmlRaw; }
  window._xmlTxt = t;
  modal('<div class="row sp" style="margin-bottom:8px"><h3 style="margin:0">Código XML · NF-e ' + esc(W.nota.num || '') + '</h3><button class="btn sm" style="margin-right:44px" onclick="copiarXML()">Copiar XML</button></div><pre style="max-height:65vh;overflow:auto;background:var(--bg);border:1px solid var(--bd);border-radius:8px;padding:10px;font-size:12px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;margin:0">' + esc(t) + '</pre><div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>', true);
}
function verInfoXML(){
  if (!W || !W.nota || !W.nota.xml) { toast('Nenhum XML carregado.', 'err'); return; }
  modal('<div style="height:65vh;overflow-y:auto;padding-right:6px">' + xmlHTML(W.nota).replace('<div class="card">', '<div>') + '</div><div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(1100px,100%)';
}
function copiarXML(){ try { navigator.clipboard.writeText(window._xmlTxt || '').then(() => toast('XML copiado.'), () => toast('Não foi possível copiar.', 'err')); } catch (e) { toast('Não foi possível copiar.', 'err'); } }
function setNota(k, v){ W.nota[k] = v; }
function gotoStep(i){ if (i < W.step) { W.step = i; prepStep(); render(); } }
function relEstoque(){
  let ok = 0, bad = 0;
  const blocos = itens().map((it, i) => { const op = itemOp(it), p = itemProd(it); if (op.estoque !== 'ENTRA' || !p.grao) return '';
    const a = it.alloc || [], er = errAlloc(it), tot = a.reduce((x, r) => x + r.kg, 0), falta = it.kg - tot, res = a.reduce((x, r) => x + r.res, 0); er.length ? bad++ : ok++;
    const rows = a.map(r => { const s = DB.silos.find(x => x.id === r.local), u = localUso(r.local, it), mine = a.filter(x => x.local === r.local).reduce((x, q) => x + q.kg, 0), livre = s.capKg - u.kg - mine; return '<tr><td>' + esc(s.nome) + '</td><td class="n">' + nf(r.kg, 0) + '</td><td class="n">' + nf(r.res, 0) + '</td><td class="n">' + nf(r.kg - r.res, 0) + '</td><td class="n">' + nf(s.capKg, 0) + '</td><td class="n">' + nf(livre, 0) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="mut">Nenhum silo definido.</td></tr>';
    return '<div style="margin-bottom:16px"><div class="row sp"><h4 style="margin:0">Item ' + (i + 1) + ' · ' + esc(p.nome) + '</h4><span class="tag ' + (er.length ? 'e' : '') + '">' + (er.length ? 'Com pendência' : 'Válido') + '</span></div>' +
      '<div class="kv"><div><small>Recebido na nota</small><span>' + kgf(it.kg) + ' · ' + scf(it.kg) + '</span></div><div><small>Distribuído nos silos</small><span>' + kgf(tot) + '</span></div><div><small>' + (falta > 0.5 ? 'Falta distribuir' : falta < -0.5 ? 'Excedente distribuído' : 'Diferença') + '</small><span>' + kgf(Math.abs(falta)) + '</span></div><div><small>Reservado / liberado</small><span>' + kgf(res) + ' / ' + kgf(tot - res) + '</span></div></div>' +
      '<div class="tw"><table class="erpt"><thead><tr><th>Silo</th><th class="n">Quantidade (kg)</th><th class="n">Reservado (kg)</th><th class="n">Livre p/ venda (kg)</th><th class="n">Capacidade (kg)</th><th class="n">Espaço livre após lançar (kg)</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (er.length ? '<div class="box e"><b>Pendências:</b><br>' + [...new Set(er)].map(esc).join('<br>') + '</div>' : '<div class="box o">Distribuição válida.</div>') + '</div>'; }).join('');
  modal('<div class="row sp" style="align-items:flex-start;flex-wrap:nowrap"><h3 style="margin:0 0 2px">Relatório da distribuição de estoque</h3></div><div class="sm mut" style="margin-bottom:12px">' + ok + ' item(ns) válido(s) · ' + bad + ' com pendência</div><div style="max-height:65vh;overflow-y:auto;padding-right:6px">' + (blocos || '<div class="mut">Nenhum grão a distribuir.</div>') + '</div><div class="mf">' + (bad ? '<button class="btn pri" onclick="corrigirEAvancar()">Redistribuir automaticamente e avançar</button>' : '') + '<button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>', true);
}
function distAutoModal(){
  const its = itens().map((it, k) => ({ it, k })).filter(x => itemOp(x.it).estoque === 'ENTRA' && itemProd(x.it).grao);
  if (!its.length) return;
  const silos = DB.silos.filter(s => s.tipo === 'SILO'), nota = W.nota || {};
  const antes = id => DB.est.filter(e => e.local === id).reduce((a, e) => a + e.kg, 0);
  const nesta = id => its.reduce((a, x) => a + (x.it.alloc || []).filter(r => r.local === id).reduce((b, r) => b + r.kg, 0), 0);
  const falta = x => Math.max(0, x.it.kg - (x.it.alloc || []).reduce((a, r) => a + r.kg, 0));
  const sem = its.filter(x => falta(x) > 0.5);
  const th = l => '<th>' + l + '</th>', thn = l => '<th class="n">' + l + '</th>';
  const linhas = its.map(x => { const p = itemProd(x.it), al = x.it.alloc || [];
    return '<tr><td class="c">' + String(x.k + 1).padStart(2, '0') + '</td><td>' + esc(p.nome) + '</td><td class="n">' + kgf(x.it.kg) + '</td><td>' + (al.length ? al.map(r => esc(localNome(r.local)) + ': <b>' + kgf(r.kg) + '</b>').join('<br>') : '<span style="color:var(--err)">Não distribuído</span>') + '</td><td>' + (falta(x) > 0.5 ? '<span class="tag e">Falta ' + kgf(falta(x)) + '</span>' : (al.length > 1 ? '<span class="tag w">Dividido em ' + al.length + ' silos</span>' : '<span class="tag">Distribuído</span>')) + '</td></tr>'; }).join('');
  const usados = silos.filter(s => nesta(s.id) > 0);
  const resumo = usados.map(s => { const a = antes(s.id), n = nesta(s.id), d = a + n, pc = d / (s.capKg || 1) * 100;
    return '<tr><td>' + esc(s.nome) + '</td><td class="n">' + kgf(a) + '</td><td class="n"><b>+ ' + kgf(n) + '</b></td><td class="n">' + kgf(d) + '</td><td class="n">' + kgf(s.capKg) + '</td><td class="n"' + (d > s.capKg + 0.01 ? ' style="color:var(--err)"' : '') + '><b>' + nf(pc, 0) + '%</b></td><td class="n">' + kgf(Math.max(0, s.capKg - d)) + '</td></tr>'; }).join('');
  const motivo = s => { const u = localUsoReal(s.id), livre = s.capKg - u.kg, cand = its.map(x => x.it);
    if (livre <= 0.01) return 'cheio (100% da capacidade)';
    if (cand.some(it => !s7ok(s.id, it)) && cand.every(it => !s7ok(s.id, it))) return 'reservado para Soja Transgênica';
    if ([...u.prods].some(p => !cand.some(it => it.prodId === p))) return 'contém outro produto';
    if ([...u.fe].some(f => cand.every(it => f !== !!itemOp(it).fimEsp))) return 'lote com tratamento diferente (fim específico de exportação)';
    return 'não foi necessário (itens já acomodados)'; };
  const ign = silos.filter(s => nesta(s.id) <= 0).map(s => '<tr><td>' + esc(s.nome) + '</td><td class="n">' + kgf(antes(s.id)) + ' de ' + kgf(s.capKg) + '</td><td>' + esc(motivo(s)) + '</td></tr>').join('');
  modal('<div class="row sp" style="align-items:flex-start;flex-wrap:nowrap"><div><h3 style="margin:0 0 2px">Distribuição automática nos silos</h3><div class="sm mut">NF-e ' + esc(nota.num || '') + '/' + esc(nota.serie || '') + ' · o sistema verificou a disponibilidade e distribuiu os itens antes de validar a nota</div></div><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>' +
    '<div class="box ' + (sem.length ? 'e' : 'o') + '" style="margin:10px 0">' + (sem.length ? '<b>Atenção:</b> não há espaço suficiente nos silos para ' + sem.map(x => 'o item ' + String(x.k + 1).padStart(2, '0') + ' (faltam ' + kgf(falta(x)) + ')').join(' e ') + '. A nota não poderá ser validada até haver espaço (remaneje ou libere um silo).' : 'Distribuição concluída. Nenhum silo excede a capacidade (cada silo aceita até 100% da sua capacidade, ex.: 80.000 kg).') + '</div>' +
    '<h4 style="margin:10px 0 4px">Como os itens foram distribuídos</h4><div class="tw"><table class="erpt"><thead><tr><th class="c">Item</th>' + th('Produto') + thn('Peso') + th('Silos de destino') + th('Situação') + '</tr></thead><tbody>' + linhas + '</tbody></table></div>' +
    (resumo ? '<h4 style="margin:14px 0 4px">Ocupação dos silos utilizados</h4><div class="tw"><table class="erpt"><thead><tr>' + th('Silo') + thn('Antes') + thn('Nesta NF-e') + thn('Depois') + thn('Capacidade') + thn('Ocupação') + thn('Livre') + '</tr></thead><tbody>' + resumo + '</tbody></table></div>' : '') +
    (ign ? '<h4 style="margin:14px 0 4px">Silos não utilizados</h4><div class="tw"><table class="erpt"><thead><tr>' + th('Silo') + thn('Ocupação atual') + th('Motivo') + '</tr></thead><tbody>' + ign + '</tbody></table></div>' : '') +
    '<div class="mf"><button class="btn" onclick="closeModal();cfEst()">Ver Estoque</button><button class="btn pri" style="min-width:120px" onclick="closeModal()">Entendi</button></div>', true);
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(900px,100%)';
}
function nextStep(){ const e = validaStep(W.step); if (e) { if (W.step === 4) relEstoque(); else if (W.step === 3 && itens().some(i => !i.prodId)) avisoProdNaoCad(); else toast(e, 'err'); return; } if (W.step === 3 && !W.prodOk) { confProdutos(); return; } W.prodOk = false; if (W.step === 4 && sojaEmS7() && !W.s7ok) { avisoSiloS7(true); return; } if (W.step === 1) { aplicarForn(); } if (W.step === 3) { prepOps(); W.step = 4; prepStep(); } if (W.step === 4) garanteLote(); const veioDeProdutos = W.step === 4 && W.nota; W.step++; prepStep(); render(); window.scrollTo(0, 0); if (veioDeProdutos && W.step === 5) setTimeout(() => { try { distAutoModal(); } catch (e) { /* aviso informativo */ } }, 0); }
function confProdutos(){
  const its = itens(), pend = its.filter(i => !i.prodId).length, tot = its.reduce((a, i) => a + (i.vProd || 0), 0);
  const kg = its.reduce((a, i) => a + (itGrao(i) ? (itKg(i) || 0) : 0), 0);
  const L = (l, v, d) => '<tr><td>' + l + '</td><td class="n"><b>' + v + '</b></td><td class="mut">' + d + '</td></tr>';
  modal('<h3 style="margin:0 0 4px">Conferência dos produtos da nota</h3><div class="sm mut" style="margin-bottom:10px">Resumo antes de avançar para a próxima etapa</div>' +
    '<div class="tw"><table class="erpt"><tbody>' + L('Itens da nota', its.length, 'lidos do XML') + L('Cadastrados', its.length - pend, 'de ' + its.length + ' itens') + L('Pendentes', pend, pend ? 'exigem cadastro' : 'nenhum pendente') + L('Valor dos produtos', brl(tot), kg ? kgf(kg) + ' de grãos' : 'total da nota') + '</tbody></table></div>' +
    '<p style="margin:14px 0 0;text-align:center;font-size:15px"><b>Confirma os produtos da nota?</b></p>' +
    '<div class="mf" style="justify-content:center"><button class="btn" style="min-width:110px" onclick="closeModal()">Não</button><button class="btn pri" style="min-width:110px" onclick="W.prodOk=true;closeModal();nextStep()">Sim</button></div>' +
    '<div style="text-align:center;margin-top:10px"><button class="btn sm" onclick="relProdutos()">Ver relatório detalhado</button></div>', 'sm');
}
function relProdutos(){
  const its = itens(), n = W.nota || {}, f = (typeof curForn === 'function' ? curForn() : null) || {}, pend = its.filter(i => !i.prodId).length;
  const tot = its.reduce((a, i) => a + (i.vProd || 0), 0), kg = its.reduce((a, i) => a + (itGrao(i) ? (itKg(i) || 0) : 0), 0);
  const bc = its.reduce((a, i) => a + (i.vBC || 0), 0), ic = its.reduce((a, i) => a + (i.vICMS || 0), 0);
  const kv2 = (l, v) => '<div style="flex:1;min-width:170px"><div class="sm mut">' + l + '</div><b>' + v + '</b></div>';
  const rows = its.map((it, i) => { const p = itemProd(it), g = it.grupoSel && grNome(it.grupoSel) ? esc(grNome(it.grupoSel)) : '—';
    const um = it.umid !== undefined && it.umid !== '' ? nf(it.umid, 1) + '%' : '—';
    return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(it.cProd || '—') + '</td><td class="wr">' + esc(it.desc) + '</td><td>' + esc(it.ncm || '—') + '</td><td class="c">' + esc(it.un) + '</td><td class="n">' + nq(it.qtd) + '</td><td class="n">' + nf(it.vUn, 4) + '</td><td class="n"><b>' + brl(it.vProd) + '</b></td>' +
      '<td class="c">' + esc(it.cfopOrig || '—') + '</td><td class="c">' + esc(it.cstOrig || '—') + '</td><td class="n">' + brl(it.vBC || 0) + '</td><td class="n">' + brl(it.vICMS || 0) + '</td>' +
      '<td class="wr">' + (p ? esc(p.nome) + '<div class="sm mut">cód. ' + esc(p.cod || '—') + (it.assoc ? ' · Produto Associado' : '') + '</div>' : '<span class="mut">Não cadastrado</span>') + '</td>' +
      '<td class="n">' + (itGrao(it) ? kgf(itKg(it) || 0) + '<div class="sm mut">' + scf(itKg(it) || 0) + '</div>' : '—') + '</td><td class="c">' + um + '</td><td>' + g + '</td><td class="c">' + (p ? '<span class="tag">Cadastrado</span>' : '<span class="tag e">Pendente</span>') + '</td></tr>'; }).join('');
  modal('<h3 style="margin:0 0 2px">Relatório detalhado · Produtos da nota</h3><div class="sm mut" style="margin-bottom:12px">Todas as informações da tela 4. Produtos da nota</div>' +
    '<div class="row" style="gap:16px;margin-bottom:12px">' + kv2('Fornecedor', esc(f.razao || '—')) + kv2('NF-e / Série', esc(n.num || '—') + ' / ' + esc(n.serie || '—')) + kv2('Emissão', n.emissao ? fdate(n.emissao) : '—') + '</div>' +
    '<div class="row" style="gap:16px;margin-bottom:12px">' + kv2('Itens da nota', its.length) + kv2('Cadastrados', its.length - pend) + kv2('Pendentes', pend) + kv2('Valor dos produtos', brl(tot)) + kv2('Peso de grãos', kg ? kgf(kg) + ' · ' + scf(kg) : '—') + kv2('Base ICMS / Valor ICMS', brl(bc) + ' / ' + brl(ic)) + '</div>' +
    '<div class="tw" style="max-height:52vh;overflow:auto"><table class="erpt"><thead><tr><th class="c">Item</th><th>Código</th><th>Descrição na nota</th><th>NCM</th><th class="c">Un.</th><th class="n">Quantidade</th><th class="n">Valor unit.</th><th class="n">Valor total</th><th class="c">CFOP</th><th class="c">CST/CSOSN</th><th class="n">Base ICMS</th><th class="n">Valor ICMS</th><th>Produto no sistema</th><th class="n">Peso</th><th class="c">Umidade</th><th>Grupo</th><th class="c">Situação</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td colspan="7" class="n">Total</td><td class="n">' + brl(tot) + '</td><td colspan="2"></td><td class="n">' + brl(bc) + '</td><td class="n">' + brl(ic) + '</td><td></td><td class="n">' + (kg ? kgf(kg) : '') + '</td><td colspan="3"></td></tr></tfoot></table></div>' +
    '<div class="mf"><button class="btn" onclick="confProdutos()">Voltar</button><button class="btn pri" onclick="W.prodOk=true;closeModal();nextStep()">Confirmar</button><button class="btn" onclick="window.print()">Imprimir</button></div>' +
    '<button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button>', 'xl');
}
function corrigirEAvancar(){
  const ruins = itens().filter(it => itemOp(it).estoque === 'ENTRA' && itemProd(it).grao && errAlloc(it).length); ruins.forEach(it => { it.alloc = []; }); ruins.forEach(it => autoDistribute(it));
  closeModal();
  const e = validaStep(4);
  if (e) { render(); toast('Ainda há pendência: ' + e, 'err'); return; }
  nextStep();
}
function prevStep(){ W.step = W.step === 5 ? 3 : W.step - 1; prepStep(); render(); }
function prepStep(){
  if (W.step === 1) { const f = findForn(W.nota.emit.cnpj); W.fornId = f ? f.id : W.fornId; if (!f) setTimeout(avisoFornNaoCad, 0); }
  if (W.step === 2) { matchAll(); prepOps(); }
  if (W.step === 3) { if (itens().some(i => !i.prodId)) setTimeout(avisoProdNaoCad, 0); }
  if (W.step === 4) prepEstoque();
  if (W.step === 5) prepParc();
}
function validaStep(s){
  if (s === 0) { if (!W.nota) return 'Carregue uma NF-e (XML ou exemplo).'; const v = validaXML(); return v.pendencias[0] ? 'XML incompleto (pendência): ' + v.pendencias[0] : (v.erros[0] || ''); }
  if (s === 1) return (W.fornId && curForn()) ? '' : (W.fornId ? fornMudou() : 'Cadastre o fornecedor para continuar.');
  if (s === 2) return itens().every(i => i.opId) ? '' : 'Defina a operação fiscal de todos os itens.';
  if (s === 3) { const p = itens().findIndex(i => !i.prodId); if (p >= 0) return 'Cadastre os produtos pendentes (item ' + (p + 1) + ').'; const q = itens().find(i => itemProd(i).grao && itemKg(i) == null); return q ? 'Informe o fator kg/unidade do item "' + q.desc + '".' : ''; }
  if (s === 4) { for (const [k, it] of itens().entries()) { if (itemOp(it).estoque !== 'ENTRA') continue; const e = errAlloc(it); if (e.length) return 'Item ' + (k + 1) + ': ' + e[0]; } return ''; }
  if (s === 5) return loteErr() || umidErr() || errParc();
  return '';
}
function stepper(){ return '<div class="stepper">' + STEPS.map((s, i) => i === 4 ? '' : '<div class="st ' + (i === W.step ? 'on' : '') + (i < W.step ? ' done' : '') + '" onclick="gotoStep(' + i + ')"><b>' + (i < W.step ? '✓' : (i > 4 ? i : i + 1)) + '</b><span>' + s + '</span></div>').join('') + '</div>'; }

/* ---------- Lista de entradas ---------- */
function vEntrada(){
  if (W) return wizHTML();
  const l = DB.notas.filter(n => n.dir === 'E');
  const tot = l.reduce((a, n) => a + (n.vNF || 0), 0), kgG = l.reduce((a, n) => a + n.itens.reduce((s, i) => { const p = DB.produtos.find(x => x.id === i.prodId); return s + (p && p.grao ? (i.kg || 0) : 0); }, 0), 0), cred = l.reduce((a, n) => a + n.itens.reduce((s, i) => s + (i.imp && !i.imp.sn ? (i.imp.credito || 0) : 0), 0), 0), nForn = new Set(l.map(n => n.parceiroId)).size, nIt = l.reduce((a, n) => a + n.itens.length, 0);
  const kp = (t, v, s, c) => '<div class="kpi" style="display:flex;gap:12px;align-items:center;padding:14px"><div style="width:44px;height:44px;border-radius:12px;background:var(--ac2);color:var(--ac);display:grid;place-items:center;flex:none"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + c + '</svg></div><div style="min-width:0"><div class="l">' + t + '</div><div class="v" style="font-size:24px">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div></div>';
  const resumo = '<div class="grid g4" style="margin-top:12px">' + kp('Notas finalizadas', l.length, nIt + ' item(ns)', '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 14l2 2 4-4"/>') + kp('Valor total das notas', brl(tot), l.length ? 'média ' + brl(tot / l.length) + ' por nota' : '', '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>') + kp('Grãos recebidos', kgf(kgG), scf(kgG), '<path d="M12 21V9M12 9c0-3 2-5 5-5 0 3-2 5-5 5zM12 13c0-3-2-5-5-5 0 3 2 5 5 5zM12 17c0-3 2-5 5-5 0 3-2 5-5 5z"/>') + kp('Crédito de ICMS', brl(cred), nForn + ' fornecedor(es)', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>') + '</div>';
  return '<div class="row sp"><span class="mut">Entradas de NF-e finalizadas. Cada nota passa por: fornecedor → produtos → operação fiscal → estoque → finalização.</span><button class="btn pri" onclick="novaEntrada()">+ Nova entrada de NF-e</button></div>' + resumo +
    '<div class="card" style="margin-top:12px"><div class="tw"><table><tr><th>Emissão</th><th>Nº/Série</th><th>Fornecedor</th><th>CFOPs de entrada</th><th class="n">Valor</th><th>Status</th><th></th></tr>' +
    (l.map(n => '<tr><td>' + fdate(n.emissao) + '</td><td>' + esc(n.num) + '/' + esc(n.serie) + '</td><td>' + esc(n.parceiro) + '</td><td>' + [...new Set(n.itens.map(i => i.cfop))].join(', ') + '</td><td class="n">' + brl(n.vNF) + '</td><td><span class="tag">' + esc(n.status) + '</span></td><td><button class="btn sm" onclick="verNota(\'' + n.id + '\')">Ver</button></td></tr>').join('') || '<tr><td colspan="7" class="mut">Nenhuma entrada lançada ainda.</td></tr>') + (l.length ? '<tr><td colspan="4" class="n"><b>Total (' + l.length + ' nota' + (l.length > 1 ? 's' : '') + ')</b></td><td class="n"><b>' + brl(tot) + '</b></td><td colspan="2"></td></tr>' : '') + '</table></div></div>';
}
function wizHTML(){
  const body = [stNota, stForn, stOps, stProd, stEstoque, stFinal][W.step]();
  const last = W.step === 5;
  return stepper() + body + '<div class="row sp" style="margin-top:6px"><div class="row"><button class="btn dg" onclick="cancelarEntrada()">' + (W.step === 4 ? 'Cancelar Nota' : 'Cancelar entrada') + '</button>' + (W.step > 0 ? '<button class="btn" onclick="prevStep()">← Voltar</button>' : '') + (W.step !== 0 ? '' : (W.nota && W.nota.xml ? '<button class="btn" onclick="verInfoXML()">Informações do XML</button>' : '') + (W.nota && W.nota.xmlRaw ? '<button class="btn" onclick="verXML()">Código XML</button>' : '')) + '</div>' + (last ? '' : '<div class="row">' + (W.step === 3 && W.nota ? '<button class="btn" onclick="listagemConferencia()">Lista de Conferência</button><button class="btn" onclick="abrirLoteNota()">Cadastrar Lote</button><button class="btn" onclick="editarItensNota()">Editar</button>' : '') + (W.step === 1 ? '' : '<button class="btn pri" onclick="nextStep()" ' + (W.nota ? '' : 'disabled') + '>Avançar →</button>') + '</div>') + '</div>';
}

/* ---------- Etapa 1: Nota ---------- */
function kv(rows){ return '<div class="kv">' + rows.map(r => '<div><small>' + esc(r[0]) + '</small><span>' + esc(r[1]) + '</span></div>').join('') + '</div>'; }
function xmlHTML(n){
  if (!n.xml) return '';
  const x = n.xml, col = ['CFOP', 'NCM', 'Unidade comercial', 'Quantidade comercial', 'Valor unitário', 'Valor do produto'];
  const get = (it, k) => { const r = it.rows.find(r => r[0] === k); return r ? r[1] : ''; };
  const imp = it => it.rows.filter(r => / · /.test(r[0]));
  const tabela = '<div class="tw"><table><tr><th>#</th><th>Código</th><th>Descrição</th>' + col.map(c => '<th>' + c + '</th>').join('') + '<th>CST/CSOSN</th><th>Base ICMS</th><th>Alíq. ICMS</th><th>Valor ICMS</th></tr>' +
    x.its.map(it => '<tr><td>' + it.n + '</td><td>' + esc(get(it, 'Código do produto')) + '</td><td class="wr">' + esc(get(it, 'Descrição')) + '</td>' + col.map(c => '<td>' + esc(get(it, c)) + '</td>').join('') + '<td>' + esc(imp(it).filter(r => /CST|CSOSN/.test(r[0]) && /ICMS/.test(r[0])).map(r => r[1]).join('') || '') + '</td><td>' + esc((imp(it).find(r => /^ICMS\w* · Base de cálculo/.test(r[0])) || [0, ''])[1]) + '</td><td>' + esc((imp(it).find(r => /^ICMS\w* · Alíquota/.test(r[0])) || [0, ''])[1]) + '</td><td>' + esc((imp(it).find(r => /^ICMS\w* · Valor do ICMS/.test(r[0])) || [0, ''])[1]) + '</td></tr>').join('') + '</table></div>' +
    x.its.map(it => '<details style="margin-top:6px"><summary class="sm">Todos os campos do item ' + it.n + '</summary>' + kv(it.rows) + '</details>').join('');
  return '<div class="card"><h3>Informações do XML</h3>' + x.secs.map((s, i) => '<details ' + (i < 4 ? 'open' : '') + ' style="margin-bottom:8px"><summary style="font-weight:600;cursor:pointer">' + esc(s.t) + '</summary>' + kv(s.rows) + '</details>').join('') + '<details open><summary style="font-weight:600;cursor:pointer">Itens (' + x.its.length + ')</summary>' + tabela + '</details></div>';
}
function stNota(){
  let h = '<div class="ctr"><div class="card"><h3>1. Nota fiscal de entrada</h3><p class="mut" style="margin-top:-4px">Importe o XML do fornecedor. O sistema lê emitente, itens, impostos e duplicatas e preenche tudo sozinho.</p>' +
    '<div class="drop"><div style="font-weight:600;margin-bottom:6px">Arquivo XML da NF-e</div><input type="file" accept=".xml,text/xml" onchange="lerArquivo(this)"></div>' +
    '<div class="or"><span>ou cole o conteúdo do XML</span></div>' +
    '<textarea id="xmltxt" rows="5" style="width:100%" placeholder="Cole aqui o XML da NF-e" onpaste="setTimeout(lerXML,0)" onchange="lerXML()"></textarea></div>';
  if (W.nota) {
    const n = W.nota, tot = n.itens.reduce((a, i) => a + i.vProd, 0);
    h += '<div class="card"><h3>Nota carregada</h3><div class="grid g4" style="margin-bottom:12px">' +
      [['Emitente', n.emit.nome], ['CNPJ', fmtCnpj(n.emit.cnpj)], ['Município/UF', n.emit.cidade + '/' + n.emit.uf], ['Itens', String(n.itens.length)], ['Valor total', brl(tot)]].map(x => '<div class="kpi"><div class="l">' + x[0] + '</div><div class="sm" style="font-weight:600;word-break:break-word">' + esc(x[1]) + '</div></div>').join('') + '</div>' +
      '<div class="fgrid"><label>Número<input value="' + esc(n.num) + '" onchange="setNota(\'num\',this.value)"></label><label>Série<input value="' + esc(n.serie) + '" onchange="setNota(\'serie\',this.value)"></label><label>Emissão<input type="date" value="' + esc(n.emissao) + '" onchange="setNota(\'emissao\',this.value)"></label><label class="w2">Chave de acesso (44 dígitos)<input value="' + esc(n.chave) + '" onchange="setNota(\'chave\',this.value)"></label></div>' +
      (n.chave && n.chave.length !== 44 ? '<div class="box w">A chave de acesso deve ter 44 dígitos.</div>' : '') + '</div>';
  }
  return h + '</div>';
}

/* ---------- Etapa 2: Fornecedor ---------- */
const FKEYS = [['end', 'Logradouro'], ['nro', 'Número'], ['bairro', 'Bairro'], ['cidade', 'Município'], ['uf', 'UF'], ['cep', 'CEP']];
function fornDiffs(f){ const e = W.nota.emit; return FKEYS.filter(k => e[k[0]] && norm(e[k[0]]) !== norm(f[k[0]])).map(k => ({ k: k[0], l: k[1], de: f[k[0]], para: e[k[0]] })); }
function fornResumo(e, f){
  const src = f || {}, v = (a, b) => a || b || '—', k = (l, x, w) => '<div style="min-width:' + (w || 150) + 'px;flex:1"><div class="sm mut">' + l + '</div><b style="word-break:break-word">' + x + '</b></div>';
  const nt = f ? DB.notas.filter(n => n.dir === 'E' && n.parceiroId === f.id && n.status !== 'Cancelada') : [];
  const tot = nt.reduce((a, n) => a + (n.vNF || 0), 0), ult = nt.map(n => n.emissao).filter(Boolean).sort().pop();
  const aberto = f ? DB.titulos.filter(t => t.tipo === 'P' && t.status === 'Aberto' && (nt.some(n => n.id === t.nfId))).reduce((a, t) => a + (t.valor || 0), 0) : 0;
  const doc = digits(src.cnpj || e.cnpj), pf = doc.length === 11, nota = W.nota || {};
  return '<div style="border:1px solid var(--bd);border-radius:8px;padding:12px 14px;margin:8px 0 12px;background:var(--card)"><div class="row sp" style="margin-bottom:8px"><b>Resumo do fornecedor</b><span class="tag ' + (f ? '' : 'w') + '">' + (f ? 'Cadastrado' : 'Não cadastrado') + '</span></div>' +
    '<div class="row" style="gap:14px;margin-bottom:10px;align-items:flex-start">' + k('Razão social', esc(v(src.razao, e.nome)), 240) + k(pf ? 'CPF' : 'CNPJ', esc(fmtCnpj(src.cnpj || e.cnpj) || '—')) + k('Tipo', pf ? 'Produtor rural PF' : 'Pessoa jurídica', 120) + k('Inscrição estadual', esc(v(src.ie, e.ie)), 120) + '</div>' +
    '<div class="row" style="gap:14px;margin-bottom:10px;align-items:flex-start">' + k('Cidade / UF', esc([v(src.cidade, e.cidade), v(src.uf, e.uf)].filter(x => x !== '—').join(' / ') || '—'), 240) + k('Endereço', esc(v(src.end, e.end))) + k('Fone', esc(v(src.fone, e.fone)), 120) + '</div>' +
    '<div class="row" style="gap:14px;padding-top:10px;border-top:1px solid var(--bd);align-items:flex-start">' + k('Nesta nota', 'Nº ' + esc(nota.num || '—') + ' · ' + brl((nfeValores(nota).vNF) || 0), 240) + (f ? k('Notas de entrada anteriores', String(nt.length)) + k('Total já comprado', brl(tot), 120) + k('Última compra', ult ? fdate(ult) : '—', 120) + k('A pagar em aberto', brl(aberto), 120) : k('Histórico', 'Sem compras anteriores', 240)) + '</div></div>';
}
function stForn(){
  const e = W.nota.emit, f = findForn(e.cnpj);
  if (f) { W.fornId = f.id; const d = fornDiffs(f);
    return '<div class="card"><h3>2. Fornecedor</h3>' + fornResumo(e, f) + '<div class="box o">Fornecedor já cadastrado: <b>' + esc(f.razao) + '</b> · CNPJ ' + fmtCnpj(f.cnpj) + '</div>' +
      (d.length ? '<div class="box w">O endereço da nota é diferente do cadastro.</div><div class="tw"><table><tr><th>Campo</th><th>No cadastro</th><th>Na nota</th></tr>' + d.map(x => '<tr><td>' + x.l + '</td><td>' + esc(x.de) + '</td><td><b>' + esc(x.para) + '</b></td></tr>').join('') + '</table></div><label class="row" style="margin-top:8px"><input type="checkbox" ' + (W.atualizar ? 'checked' : '') + ' onchange="W.atualizar=this.checked"> Atualizar o cadastro com os dados da nota ao avançar</label>' : '<div class="sm mut">Endereço conferido — nenhuma alteração necessária.</div>') + '<div class="mf"><button class="btn" onclick="editarFornecedor(\'' + f.id + '\')">Editar</button><button class="btn pri" onclick="novoFornecedor()">Cadastrar fornecedor</button><button class="btn pri" onclick="nextStep()">Avançar →</button></div></div>'; }
  const F = fornFields().filter(x => x.k !== 'tipo');
  return '<div class="card"><h3>2. Fornecedor</h3>' + fornResumo(e, null) + '<div class="box w">Fornecedor não cadastrado. Confira os dados lidos da nota e cadastre com um clique.</div><div class="fgrid">' + F.map(x => fieldHTML(Object.assign({}, x, { k: 'nf_' + x.k.replace('nf_', '') }), x.k === 'razao' ? e.nome : e[x.k])).join('') + fieldHTML({ k: 'nf_tipo', l: 'Tipo', t: 'select', o: [['PJ', 'Pessoa jurídica'], ['PF', 'Produtor rural PF']] }, digits(e.cnpj).length === 11 ? 'PF' : 'PJ') + '</div><div class="mf"><button class="btn pri" onclick="cadForn()">Cadastrar fornecedor</button><button class="btn pri" onclick="nextStep()">Avançar →</button></div></div>';
}
function novoFornecedor(){
  formModal('Cadastrar fornecedor', fornFields(), { tipo: 'PJ', uf: 'BA' }, o => {
    if (!o.razao || digits(o.cnpj).length < 11) return 'Informe razão social e CNPJ/CPF.';
    if (DB.fornecedores.some(x => digits(x.cnpj) === digits(o.cnpj))) return 'Já existe fornecedor com este CNPJ/CPF.';
    DB.fornecedores.push(Object.assign({ id: uid('F') }, o)); toast('Fornecedor cadastrado.');
  }, true);
}
function editarFornecedor(id){
  const f = DB.fornecedores.find(x => x.id === id); if (!f) { toast('Fornecedor não encontrado.', 'err'); return; }
  const campos = fornFields().map(x => x.k === 'cnpj' ? Object.assign({}, x, { ro: true, l: 'CNPJ / CPF (não editável: identifica o emitente da nota)' }) : x);
  formModal('Editar fornecedor', campos, f, o => {
    if (!o.razao) return 'Informe a razão social.';
    Object.assign(f, o); toast('Cadastro do fornecedor atualizado.');
  }, true);
}
function cadForn(){
  const o = {}; ['razao', 'cnpj', 'ie', 'end', 'nro', 'bairro', 'cidade', 'uf', 'cep', 'tipo'].forEach(k => o[k] = $('#f_nf_' + k).value);
  if (!o.razao || digits(o.cnpj).length < 11) { toast('Informe razão social e CNPJ/CPF.', 'err'); return; }
  progressoCircular('Processando...', () => { const f = Object.assign({ id: uid('F') }, o); DB.fornecedores.push(f); W.fornId = f.id; save(); render(); toast('Fornecedor cadastrado.'); });
}
const PROG_ALVO = 100, PROG_SEG = 20;
function progressoCircular(texto, aoConcluir, alvo, msg){
  alvo = alvo || PROG_ALVO; msg = msg || 'Fornecedor cadastrado com sucesso.';
  const R = 54, C = 2 * Math.PI * R, gap = 4, seg = C / PROG_SEG - gap;
  let circ = '';
  for (let i = 0; i < PROG_SEG; i++) circ += '<circle class="pc-s" data-i="' + i + '" cx="70" cy="70" r="' + R + '" fill="none" stroke-width="12" stroke-dasharray="' + seg.toFixed(2) + ' ' + (C - seg).toFixed(2) + '" stroke-dashoffset="' + (-(i * C / PROG_SEG)).toFixed(2) + '" transform="rotate(-90 70 70)"/>';
  modal('<div style="text-align:center;padding:10px 6px"><div class="pc"><svg viewBox="0 0 140 140" width="160" height="160">' + circ + '</svg><div class="pc-c"><div id="pc_t" style="font-weight:600">' + esc(texto) + '</div><div id="pc_p" class="sm mut">0%</div></div></div><div id="pc_m" style="margin-top:10px;min-height:22px;font-weight:600"></div></div>');
  let p = 0;
  const t = setInterval(() => {
    p++; const on = Math.round(p / 100 * PROG_SEG);
    document.querySelectorAll('.pc-s').forEach(c => c.classList.toggle('on', +c.dataset.i < on));
    const e = $('#pc_p'); if (e) e.textContent = p + '%';
    if (p >= alvo) { clearInterval(t); const m = $('#pc_m'), x = $('#pc_t'); if (x) x.textContent = 'Concluído'; if (m) m.textContent = msg; setTimeout(() => { closeModal(); aoConcluir(); }, 900); }
  }, 25);
}
function aplicarForn(){ const f = curForn(); if (!f || !W.atualizar) return; const d = fornDiffs(f); if (!d.length) return; d.forEach(x => f[x.k] = x.para); save(); toast('Cadastro do fornecedor atualizado.'); }

/* ---------- Etapa 3: Produtos ---------- */
function matchProd(it){
  const key = W.fornId + ':' + it.cProd; let p = DB.produtos.find(x => (x.alias || []).includes(key)); if (p) return p;
  const n = digits(it.ncm);
  if (isGrainNcm(n)) return DB.produtos.find(x => x.grao && digits(x.ncm).slice(0, 4) === n.slice(0, 4));
  const nd = norm(it.desc); return DB.produtos.find(x => !x.grao && norm(x.nome) === nd);
}
function matchAll(){ itens().forEach(it => { if (!it.prodId) { const p = matchProd(it); if (p) it.prodId = p.id; } }); }
function kpiPro(t, v, s, ic, tom){
  const c = tom === 'w' ? 'var(--warn)' : tom === 'o' ? 'var(--ok)' : 'var(--ac)', bg = tom === 'w' ? 'var(--warnbg)' : 'var(--ac2)';
  return '<div class="kpi" style="display:flex;gap:12px;align-items:center;padding:14px;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.06)"><div style="width:46px;height:46px;border-radius:12px;background:' + bg + ';color:' + c + ';display:grid;place-items:center;flex:none"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ic + '</svg></div><div style="min-width:0"><div class="l" style="font-weight:600">' + t + '</div><div class="v" style="font-size:26px;line-height:1.15;color:' + (tom === 'w' ? c : 'var(--tx)') + '">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div></div>';
}
function stProd(){
  const its = itens(), pend = its.filter(i => !i.prodId).length, tot = its.reduce((s, i) => s + (i.vProd || 0), 0);
  const kgTot = its.reduce((s, i) => { const p = itemProd(i); return s + (p && p.grao ? (itemKg(i) || 0) : 0); }, 0);
  const kp = (l, v, s) => '<div class="kpi"><div class="l">' + l + '</div><div class="v">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>';
  const linhas = its.map((it, i) => { const p = itemProd(it);
    const fator = p && p.grao && toKg(1, it.un) == null ? '<div class="sm">Fator kg/' + esc(it.un) + ': <input style="width:70px" value="' + (it.fatorKg || '') + '" onchange="itens()[' + i + '].fatorKg=numIn(this.value);render()"></div>' : '';
    return '<tr style="cursor:pointer" title="Duplo clique para editar o produto" ondblclick="editProdItem(' + i + ')"><td class="c">' + (i + 1) + '</td><td>' + esc(it.cProd || '') + '</td><td class="wr">' + esc(it.desc) + '</td><td>' + esc(it.ncm) + '</td><td class="c">' + esc(it.un) + '</td><td class="n">' + nq(it.qtd) + '</td><td class="n">' + nf(it.vUn, 4) + '</td><td class="n"><b>' + brl(it.vProd) + '</b></td><td>' + (p ? esc(p.nome) + (it.assoc ? ' <span class="tag i">Produto Associado</span>' : '') + (p.grao ? '<div class="sm mut">' + kgf(itemKg(it) || 0) + ' · ' + scf(itemKg(it) || 0) + '</div>' : '') + fator + (p.grao && it.umid !== undefined && it.umid !== '' && (/^1005/.test(digits(p.ncm)) || /MILHO/.test(norm(p.nome))) ? '<div class="sm">Umidade: <b>' + nf(it.umid, 1) + '%</b></div>' : '') + (it.grupoSel && grNome(it.grupoSel) ? '<div class="sm">Grupo: <b>' + esc(grNome(it.grupoSel)) + '</b></div>' : '') : '<span class="mut">—</span>') + '</td><td class="c">' + (p ? '<span class="tag">Cadastrado</span>' : '<span class="tag e">Pendente</span>') + '</td></tr>'; }).join('');
  return '<div class="card erp"><div class="row sp" style="margin-bottom:10px"><div><h3 style="margin:0">4. Produtos da nota</h3><div class="sm mut">Conferência e vínculo dos itens da NF-e com o cadastro de produtos</div></div>' + '<div class="row">' + (pend ? '<button class="btn pri" onclick="perguntaCadProd()">Cadastrar ' + pend + ' produto(s) pendente(s)</button>' : '') + '</div>' + '</div>' +
    '<div class="tw"><table class="erpt"><thead><tr><th class="c">Item</th><th>Código</th><th>Descrição na nota</th><th>NCM</th><th class="c">Un.</th><th class="n">Quantidade</th><th class="n">Valor unit.</th><th class="n">Valor total</th><th>Produto no sistema</th><th class="c">Situação</th></tr></thead><tbody>' + linhas + '</tbody><tfoot><tr><td colspan="7" class="n">Total dos produtos</td><td class="n">' + brl(tot) + '</td><td colspan="2"></td></tr></tfoot></table></div></div>';
}
function editarItensNota(){
  const its = itens();
  modal('<h3 style="margin:0 0 2px">Editar itens da nota</h3><div class="sm mut" style="margin-bottom:10px">Altere quantidade e valor unitário. O valor total é recalculado.</div><div class="tw"><table class="erpt"><thead><tr><th class="c">Item</th><th>Descrição</th><th class="c">Un.</th><th>Quantidade</th><th>Valor unit.</th><th class="n">Valor total</th><th>Código</th><th>NCM</th><th class="c">CFOP</th><th class="c">CST/CSOSN</th><th class="n">Base ICMS</th><th class="n">Valor ICMS</th><th>Produto no sistema</th><th></th></tr></thead><tbody>' + its.map((it, i) => '<tr><td class="c">' + (i + 1) + '</td><td class="wr">' + esc(it.desc) + '</td><td class="c">' + esc(it.un) + '</td><td><input id="ei_q' + i + '" value="' + esc(String(it.qtd).replace('.', ',')) + '" style="width:110px"></td><td><input id="ei_v' + i + '" value="' + esc(String(it.vUn).replace('.', ',')) + '" style="width:110px"></td><td class="n">' + brl(it.vProd) + '</td><td>' + esc(it.cProd || '—') + '</td><td>' + esc(it.ncm || '—') + '</td><td class="c">' + esc(it.cfopOrig || '—') + '</td><td class="c">' + esc(it.cstOrig || '—') + '</td><td class="n">' + brl(it.vBC || 0) + '</td><td class="n">' + brl(it.vICMS || 0) + '</td><td class="wr">' + (itemProd(it) ? esc(itemProd(it).nome) + ' <span class="sm mut">· cód. ' + esc(itemProd(it).cod) + '</span>' : '<span class="mut">Não cadastrado</span>') + '</td><td>' + (it.prodId ? '<button class="btn sm" onclick="editProd(\'' + it.prodId + '\')">Editar produto</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' + (W.nota.xml ? '<div class="sm" style="margin-top:10px"><b>Todos os campos do XML por item</b></div>' + W.nota.xml.its.map(x => '<details style="margin-top:6px"><summary class="sm">Item ' + x.n + ' · todos os campos</summary>' + kv(x.rows) + '</details>').join('') : '') + '<div class="mf"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn pri" onclick="salvarItensNota()">Salvar</button></div>', true);
}
function listagemConferencia(){
  const n = W.nota, e = n.emit || {}, its = itens();
  const ln = (l, v, w) => '<div style="flex:' + (w || 1) + ';min-width:180px"><div class="sm mut">' + l + '</div><div style="border-bottom:1px dotted var(--tx);min-height:24px;padding:2px 0;font-weight:600">' + (v ? esc(v) : '&nbsp;') + '</div></div>';
  const rows = its.map((it, i) => '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(it.cProd || '') + '</td><td class="wr">' + esc(it.desc) + '</td><td style="min-width:200px;padding-top:18px"><div style="border-bottom:1px dotted var(--tx);height:20px"></div></td></tr>').join('');
  modal('<div class="row sp" style="align-items:flex-start;flex-wrap:nowrap"><div><h3 style="margin:0 0 2px">Lista de Conferência</h3><div class="sm mut">Preencher a quantidade recebida após a conferência</div></div></div>' +
    '<div style="max-height:68vh;overflow-y:auto;margin-top:12px"><div class="row" style="gap:16px;align-items:flex-end;margin-bottom:14px">' + ln('Número da NF', n.num) + ln('Número do Pedido', '') + ln('Data', '') + ln('Placa da Carreta', '') + '</div>' +
    '<div class="row" style="gap:16px;align-items:flex-end;margin-bottom:14px">' + ln('Fornecedor', e.nome, 2) + ln('UF', e.uf, .4) + ln('Silo', '', 1) + '</div>' +
    '<div class="tw"><table class="erpt"><thead><tr><th class="c" style="min-width:48px">Item</th><th>Código</th><th>Produto da NF</th><th>Quantidade recebida</th></tr></thead><tbody>' + rows + '</tbody></table></div><div style="margin-top:16px"><div class="sm mut">Anotações</div><div style="border-bottom:1px dotted var(--tx);height:26px"></div><div style="border-bottom:1px dotted var(--tx);height:26px"></div><div style="border-bottom:1px dotted var(--tx);height:26px"></div><div style="border-bottom:1px dotted var(--tx);height:26px"></div></div></div><div class="mf"><button class="btn" onclick="listagemPDF()">Baixar PDF</button><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>', true);
}
async function listagemPDF(){
  if (!window.jspdf) { toast('A biblioteca de PDF não carregou. Verifique a conexão e tente de novo.', 'err'); return; }
  try {
    const n = W.nota, e = n.emit || {}, its = itens(), doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), X = 12, Wd = 186;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Lista de Conferência', X, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('Preencher a quantidade recebida após a conferência', X, 21);
    const campo = (l, v, x, y, w) => { doc.setFontSize(7); doc.setTextColor(100); doc.text(l, x, y); doc.setTextColor(0); doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.text(String(v || ''), x, y + 5); doc.setFont('helvetica', 'normal'); doc.setLineDashPattern([0.4, 0.8], 0); doc.line(x, y + 6.5, x + w, y + 6.5); doc.setLineDashPattern([], 0); };
    campo('Número da NF', n.num, X, 30, 42); campo('Número do Pedido', '', X + 47, 30, 42); campo('Data', '', X + 94, 30, 42); campo('Placa da Carreta', '', X + 141, 30, 45);
    campo('Fornecedor', e.nome, X, 44, 100); campo('UF', e.uf, X + 106, 44, 20); campo('Silo', '', X + 132, 44, 54);
    const body = its.map((it, i) => [i + 1, it.cProd || '', it.desc, '']);
    doc.autoTable({ startY: 56, head: [['Item', 'Código', 'Produto da NF', 'Quantidade recebida']], body, margin: { left: X, right: X }, theme: 'grid', styles: { fontSize: 9, cellPadding: 3, minCellHeight: 12, lineColor: 0, lineWidth: 0.15, textColor: 0 }, headStyles: { fillColor: [238, 238, 238], textColor: 0 }, columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 28 }, 3: { cellWidth: 50 } } });
    let ny = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 100) + 10; if (ny + 40 > 285) { doc.addPage(); ny = 20; }
    doc.setFontSize(7); doc.setTextColor(100); doc.text('Anotações', X, ny); doc.setTextColor(0); doc.setLineDashPattern([0.4, 0.8], 0); for (let k = 1; k <= 4; k++) doc.line(X, ny + k * 8, X + Wd, ny + k * 8); doc.setLineDashPattern([], 0);
    const dl = window._dl || (window.claude && window.claude.use ? await window.claude.use('downloads') : null);
    if (!dl) { toast('Download indisponível nesta visualização. Abra o artefato no navegador.', 'err'); return; }
    await dl.save({ filename: 'Lista-de-Conferencia-NF-' + String(n.num || 'previa').replace(/[^\w-]/g, '') + '.pdf', data: doc.output('arraybuffer') });
    toast('PDF da lista salvo.');
  } catch (err) { if (err && err.code === 'declined') return; toast('Não foi possível gerar o PDF' + (err && err.message ? ': ' + err.message : '.'), 'err'); }
}
function listagemConferenciaAntiga(){
  const its = itens(), tot = its.reduce((a, i) => a + i.vProd, 0);
  const rows = its.map((it, i) => { const p = itemProd(it); return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(it.cProd || '') + '</td><td class="wr">' + esc(it.desc) + '</td><td>' + esc(it.ncm) + '</td><td class="c">' + esc(it.un) + '</td><td class="n">' + nq(it.qtd) + '</td><td class="n">' + nf(it.vUn, 4) + '</td><td class="n">' + brl(it.vProd) + '</td><td>' + (p ? esc(p.nome) : '<span class="mut">Não cadastrado</span>') + '</td></tr>'; }).join('');
  modal('<div class="row sp" style="align-items:flex-start;flex-wrap:nowrap"><div><h3 style="margin:0 0 2px">Lista de Conferência</h3><div class="sm mut">NF-e ' + esc(W.nota.num || '') + ' · ' + its.length + ' item(ns)</div></div></div><div class="tw" style="margin-top:10px;max-height:65vh;overflow-y:auto"><table class="erpt"><thead><tr><th class="c">Item</th><th>Código</th><th>Descrição na nota</th><th>NCM</th><th class="c">Un.</th><th class="n">Quantidade</th><th class="n">Valor unit.</th><th class="n">Valor total</th><th>Produto no sistema</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td colspan="7" class="n">Total</td><td class="n">' + brl(tot) + '</td><td></td></tr></tfoot></table></div><div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>', true);
}
// Itens editados na tela: os componentes do total (frete, seguro etc.) são mantidos e o vNF é recalculado a partir deles.
function refazTot(){ const n = W.nota; if (!n.tot) return; n.tot.vProd = r2(n.itens.reduce((a, i) => a + i.vProd, 0)); n.tot.vNF = nfeCalcVNF(totaisDe(n)); n.tot.editado = true; n.dups = []; }
function salvarItensNota(){
  const its = itens();
  for (let i = 0; i < its.length; i++) { if (!(numIn($('#ei_q' + i).value) > 0) || !(numIn($('#ei_v' + i).value) >= 0)) { toast('Item ' + (i + 1) + ': informe quantidade maior que zero e valor válido.', 'err'); return; } }
  its.forEach((it, i) => { if (!it.xml0) it.xml0 = { qtd: it.qtd, vUn: it.vUn, vProd: it.vProd }; it.qtd = numIn($('#ei_q' + i).value); it.vUn = numIn($('#ei_v' + i).value); it.vProd = valorLinha(it.qtd, it.vUn); it.alloc = null; }); refazTot(); W.parc = null; W.loteNotaOk = false;
  closeModal(); save(); render(); toast('Itens da nota atualizados.');
}
function editProdItem(i){ const it = itens()[i]; if (!it) return; if (!it.prodId) { toast('Produto ainda não cadastrado. Use "Cadastrar produto(s) pendente(s)".', 'err'); return; } editProd(it.prodId); }
function avisoProdNaoCad(){ if (document.getElementById('cp_bulk') || document.querySelector('.cpsel')) return;
  if (!W || !W.nota) return;
  const pend = itens().filter(i => !i.prodId).length; if (!pend) return;
  modal('<div style="text-align:center"><h3 style="margin-bottom:8px">Produto Não Cadastrado !</h3><p style="font-size:15px;margin:0 0 4px"><b>Deseja Cadastrar Agora ou Associar a Produto Existente ?</b></p><div class="sm mut">' + pend + ' item(ns) da nota sem cadastro.</div><div class="mf" style="justify-content:center;margin-top:16px"><button class="btn" style="min-width:110px" onclick="closeModal()">Não</button><button class="btn pri" style="min-width:110px" onclick="perguntaEstoqueProd()">Sim</button></div></div>');
}
function perguntaEstoqueProd(){
  modal('<div style="text-align:center"><h3 style="margin-bottom:8px">Produto vai ser Controlado Estoque ?</h3><div class="mf" style="justify-content:center;margin-top:16px"><button class="btn" style="min-width:110px" onclick="W.ctrlEst=false;closeModal();perguntaCadProd()">Não</button><button class="btn pri" style="min-width:110px" onclick="W.ctrlEst=true;closeModal();perguntaCadProd()">Sim</button></div></div>');
}
function perguntaCadProd(){
  if (itens().filter(i => !i.prodId).length <= 1) { abrirCadProd(); return; }
  const tot = itens().length, pend = itens().filter(i => !i.prodId).length;
  modal('<div style="text-align:center"><h3 style="margin-bottom:12px">Cadastrar todos itens?</h3>' +
    '<div class="row" style="justify-content:center;gap:12px;margin-bottom:12px"><div class="kpi" style="min-width:120px"><div class="l">Itens na nota</div><div class="v">' + tot + '</div></div><div class="kpi" style="min-width:120px"><div class="l">Pendentes</div><div class="v">' + pend + '</div></div></div>' +
    '<div class="sm" style="line-height:1.7;margin-bottom:6px"><b>Sim</b> — cadastra todos os pendentes de uma vez.<br><b>Não</b> — abre a lista para escolher quais cadastrar.</div>' +
    '<div class="mf" style="justify-content:center;margin-top:16px"><button class="btn" style="min-width:110px" onclick="closeModal();abrirCadProd(\'nenhum\')">Não</button><button class="btn pri" style="min-width:110px" onclick="closeModal();abrirCadProd();cpSalvar()">Sim</button></div></div>');
  const md = document.querySelector('.ov .md'); if (md) { md.style.width = 'min(440px,100%)'; }
}
function abrirCadProd(modo){
  const marc = modo === 'nenhum' ? '' : 'checked';
  ['Grupo Milho', 'Grupo Soja', 'Grupo Sorgo'].forEach(n => { if (!DB.grupos.some(x => norm(x.nome) === norm(n))) DB.grupos.push({ id: uid('G'), nome: n }); }); save();
  const pend = itens().map((it, i) => ({ it, i })).filter(x => !x.it.prodId);
  const grOpts = grOptsHTML();
  const forn = (DB.fornecedores.find(x => x.id === W.fornId) || {}).razao || '';
  const kp = (l, v, s, id) => '<div class="kpi"><div class="l">' + l + '</div><div class="v"' + (id ? ' id="' + id + '"' : '') + '>' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>';
  const graos = pend.filter(x => isGrainNcm(x.it.ncm)).length;
  modal('<div class="row sp" style="margin-bottom:10px"><div><h3 style="margin:0">Cadastrar produtos pendentes</h3><div class="sm mut">Cadastro de produtos a partir da NF-e' + (forn ? ' · Fornecedor: ' + esc(forn) : '') + '</div></div></div>' +
    '<div class="grid g4" style="margin-bottom:12px">' + kp('Pendentes', pend.length, 'itens sem cadastro') + kp('Grãos', graos, 'un. SC · 60 kg') + kp('Outros produtos', pend.length - graos, 'unidade da nota') + kp('Selecionados', marc ? pend.length : 0, 'para cadastrar', 'cp_selcnt') + '</div>' +
    '<div class="card" style="margin-bottom:12px;padding:10px"><div class="row" style="flex-wrap:wrap;gap:8px"><b class="sm">Ações em lote</b><label class="sm"><input type="checkbox" id="cp_all" ' + marc + ' onchange="cpTodos(this.checked)"> Selecionar todos</label><span class="sm mut">·</span><button class="btn sm" onclick="cpAssoc()">Associar a Produto Existente</button></div></div>' +
    loteBlocoHTML(true) + '<div class="tw"><table class="erpt"><thead><tr><th class="c"></th><th class="c">Item</th><th>Código forn.</th><th>Descrição na nota</th><th>Nome no sistema</th><th>NCM</th><th class="c">Un. nota</th><th class="n">Qtd</th><th>Tipo</th></tr></thead><tbody>' +
    pend.map(x => '<tr><td class="c"><input type="checkbox" class="cpsel" ' + marc + ' data-i="' + x.i + '" onchange="cpConta()"></td><td class="c">' + (x.i + 1) + '</td><td>' + esc(x.it.cProd || '') + '</td><td class="wr sm" id="cpd_' + x.i + '">' + esc(x.it.desc) + '</td><td><input id="cpn_' + x.i + '" value="' + esc(x.it.desc) + '" style="min-width:220px"></td><td><input id="cpc_' + x.i + '" value="' + esc(x.it.ncm) + '" style="width:100px"></td><td class="c">' + esc(x.it.un) + '</td><td class="n">' + nq(x.it.qtd) + '</td><td>' + (isGrainNcm(x.it.ncm) ? '<span class="tag i">Grão</span>' : '<span class="tag w">Outros</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
    '<div class="mf"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn pri" onclick="cpSalvar()">Cadastrar selecionados</button></div>', true);
}
function cpConta(){ const n = document.querySelectorAll('.cpsel:checked').length, t = document.querySelectorAll('.cpsel').length; const e = $('#cp_selcnt'); if (e) e.textContent = n; const a = $('#cp_all'); if (a) a.checked = n === t; }
function cpTodos(v){ document.querySelectorAll('.cpsel').forEach(c => { if (!c.disabled) c.checked = v; }); cpConta(); }
function cpAssoc(){ const s = [...document.querySelectorAll('.cpsel:checked')]; if (s.length !== 1) { toast('Marque um único item para associar a um produto existente.', 'err'); return; } assocProd(+s[0].dataset.i); }
function assocProd(i){
  const it = itens()[i]; if (!it) return;
  document.querySelectorAll('.ov2').forEach(x => x.remove());
  const o = document.createElement('div'); o.className = 'ov2'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:20px;z-index:60';
  const rows = DB.produtos.map(p => '<tr class="clk" onclick="document.getElementById(\'apr_' + p.id + '\').checked=true"><td class="c"><input type="radio" name="apr" id="apr_' + p.id + '" value="' + p.id + '"></td><td>' + esc(p.cod) + '</td><td class="wr"><b>' + esc(p.nome) + '</b></td><td>' + esc(p.ncm) + '</td><td>' + esc((DB.grupos.find(g => g.id === p.grupoId) || {}).nome || '') + '</td><td>' + (p.grao ? 'Grão' : 'Uso e consumo') + '</td></tr>').join('') || '<tr><td colspan="6" class="mut">Nenhum produto cadastrado.</td></tr>';
  o.innerHTML = '<div class="md lg"><h3 style="margin:0 0 2px">Associar a produto existente</h3><div class="sm mut" style="margin-bottom:10px">Item ' + (i + 1) + ' · ' + esc(it.desc) + ' · NCM ' + esc(it.ncm) + '. Selecione o produto cadastrado e confirme.</div><div class="tw" style="max-height:55vh;overflow-y:auto"><table class="erpt"><thead><tr><th class="c"></th><th>Cód.</th><th>Produto</th><th>NCM</th><th>Grupo</th><th>Tipo</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="mf"><button class="btn" onclick="this.closest(\'.ov2\').remove()">Cancelar</button><button class="btn pri" onclick="assocConfirma(' + i + ')">Confirmar</button></div></div>';
  document.body.appendChild(o);
}
function assocConfirma(i){
  const r = document.querySelector('input[name=apr]:checked'); if (!r) { toast('Selecione um produto.', 'err'); return; }
  const p = prodById(r.value), it = itens()[i]; if (!p || !it) return;
  it.prodId = p.id; it.assoc = true; const key = W.fornId + ':' + it.cProd; p.alias = p.alias || []; if (!p.alias.includes(key)) p.alias.push(key);
  document.querySelectorAll('.ov2').forEach(x => x.remove());
  const c = document.querySelector('.cpsel[data-i="' + i + '"]'); if (c) { c.checked = false; c.disabled = true; }
  ['cpn_', 'cpc_', 'cpg_'].forEach(k => { const e = document.getElementById(k + i); if (e) e.disabled = true; });
  const b = document.getElementById('cpb_' + i); if (b) b.remove();
  const d = document.getElementById('cpd_' + i); if (d) d.insertAdjacentHTML('beforeend', '<div style="margin-top:4px" id="cpas_' + i + '"><span class="tag i">Produto Associado</span> <span class="sm mut">' + esc(p.nome) + '</span> <button class="btn sm" style="padding:1px 8px" onclick="assocDesfazer(' + i + ')">Desfazer</button></div>');
  cpConta(); save(); toast('Item ' + (i + 1) + ' associado a ' + p.nome + '.');
}
function assocDesfazer(i){
  const it = itens()[i]; if (!it) return;
  const p = prodById(it.prodId), key = W.fornId + ':' + it.cProd;
  if (p && p.alias) p.alias = p.alias.filter(a => a !== key);
  it.prodId = null; it.assoc = false;
  ['cpn_', 'cpc_', 'cpg_'].forEach(k => { const e = document.getElementById(k + i); if (e) e.disabled = false; });
  const c = document.querySelector('.cpsel[data-i="' + i + '"]'); if (c) { c.disabled = false; c.checked = true; }
  const a = document.getElementById('cpas_' + i); if (a) a.remove();
  cpConta(); save(); toast('Associação do item ' + (i + 1) + ' desfeita. Selecione novamente.');
}
function cpBulk(){ const src = $('#cp_apl') && $('#cp_apl').parentNode.querySelector('input'); const g = ((src && src.value) || '').trim(); if (!g) { toast('Escolha o grupo antes de aplicar.', 'err'); return; } if (!document.querySelectorAll('.cpsel:checked').length) { toast('Selecione ao menos um item para aplicar o grupo.', 'err'); return; } document.querySelectorAll('.cpsel:checked').forEach(c => { const e = $('#cpg_' + c.dataset.i); if (e) e.value = grNome(g) || g; }); }
function cpNovoGrupo(){ const n = $('#cp_ng').value.trim(); if (!n) return; const ex = DB.grupos.find(x => norm(x.nome) === norm(n)); if (ex) { $('#cp_bulk').value = ex.id; $('#cp_ng').value = ''; toast('Grupo "' + ex.nome + '" já existe e foi selecionado. Use "Aplicar grupo".'); return; } const g = { id: uid('G'), nome: n }; DB.grupos.push(g); const o = '<option value="' + g.id + '">' + esc(n) + '</option>'; $('#cp_bulk').insertAdjacentHTML('beforeend', o);  $('#cp_bulk').value = g.id; $('#cp_ng').value = ''; toast('Grupo criado. Use "Aplicar grupo aos selecionados".'); }
function cpSalvar(){
  if (!DB.grupos.length) { toast('Crie um grupo de produtos antes de cadastrar.', 'err'); return; }
  const sel = [...document.querySelectorAll('.cpsel:checked')].map(c => +c.dataset.i); if (!sel.length) { toast('Selecione ao menos um item.', 'err'); return; }
  for (const i of sel) { if (digits($('#cpc_' + i).value).length !== 8 || !$('#cpn_' + i).value.trim()) { toast('Item ' + (i + 1) + ': informe nome e NCM com 8 dígitos.', 'err'); return; } }
  sel.forEach(i => { const it = itens()[i]; const ncm = digits($('#cpc_' + i).value); const gr = isGrainNcm(ncm);
    const p = { id: uid('P'), cod: String(DB.seq.prod++).padStart(4, '0'), nome: $('#cpn_' + i).value.trim(), ncm, grupoId: grResolve($('#cpg_' + i).value) || defG(it), grao: gr, ctrlEstoque: W.ctrlEst !== false, un: gr ? 'SC' : it.un, kgUn: gr ? 60 : null, alias: [W.fornId + ':' + it.cProd] };
    DB.produtos.push(p); it.prodId = p.id; });
  save(); closeModal(); render(); modal('<div style="min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:16px"><h3 style="margin:0;text-align:center">Cadastro de Produtos Realizados com Sucesso !</h3><button class="btn pri" style="min-width:110px" onclick="closeModal()">OK</button></div>');
}

/* ---------- Etapa 4: Operação fiscal ---------- */
function sugItem(it){ const f = curForn(); return sugerirEntrada(DB.ops, { grao: itGrao(it), ufForn: f.uf, cfopForn: it.cfopOrig, cstForn: it.cstOrig, vICMS: it.vICMS, regime: regime() }); }
function prepOps(forcar){ const f = curForn(), esc = f ? (f.uf === HOME ? 'INT' : 'INTER') : ''; if (f) W.fornSnap = fornKey(f); itens().forEach(it => { const s = sugItem(it), cur = it.opId && opById(it.opId); it.sug = s.pref; if (!cur || !(cur.grupo === 'DEV' || cur.grao === itGrao(it)) || (forcar && cur.escopo !== esc)) it.opId = s.pref; }); }
function impEntrada(it){ const f = curForn(); return calcular(itemOp(it), it.vProd, ctxBase(f.uf, HOME, { vICMSorig: it.vICMS, vBCorig: it.vBC })); }
function setOp(i, v){ itens()[i].opId = v; render(); }
function setOpTipo(grao, v){ itens().forEach(it => { if (itGrao(it) === grao && sugItem(it).opcoes.find(o => o.id === v)) it.opId = v; }); render(); }
function resumoOps(its, ims){
  const gr = {}, tot = its.reduce((a, i) => a + i.vProd, 0) || 1;
  its.forEach((it, k) => { const op = itemOp(it), g = gr[op.id] || (gr[op.id] = { op, n: 0, v: 0, c: 0 }); g.n++; g.v += it.vProd; g.c += ims[k].sn ? 0 : (ims[k].credito || 0); });
  const rows = Object.values(gr).sort((a, b) => b.v - a.v).map(g => { const p = g.v / tot * 100; return '<tr><td class="wr"><b>' + esc(g.op.codigo) + '</b> · ' + esc(g.op.nome) + '</td><td class="c"><b>' + esc(g.op.cfop) + '</b></td><td class="c">' + g.n + '</td><td class="n">' + brl(g.v) + '</td><td style="min-width:150px"><div class="row" style="flex-wrap:nowrap;gap:8px"><div class="bar" style="flex:1"><i style="width:' + p.toFixed(1) + '%"></i></div><span class="sm" style="min-width:44px;text-align:right">' + nf(p, 1) + '%</span></div></td><td class="n">' + brl(g.c) + '</td></tr>'; }).join('');
  return '<div style="margin-bottom:14px"><h4 style="margin:0 0 2px;font-size:14px">Resumo executivo por operação fiscal</h4><div class="sm mut" style="margin-bottom:6px">' + its.length + ' item(ns) em ' + Object.keys(gr).length + ' operação(ões), total de ' + brl(tot) + '.</div><div class="tw"><table class="erpt"><thead><tr><th>Operação fiscal</th><th class="c">CFOP</th><th class="c">Itens</th><th class="n">Valor</th><th>Participação</th><th class="n">Crédito ICMS</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}
function stOps(){
  const f = curForn(), its = itens(), sn = regime() === 'SN';
  const grupos = [true, false].filter(g => its.some(i => itGrao(i) === g));
  const bar = grupos.map(g => { const it = its.find(i => itGrao(i) === g), s = sugItem(it); return '<label class="sm">Todos os itens de ' + (g ? 'grãos' : 'uso e consumo') + ': <select onchange="setOpTipo(' + g + ',this.value)"><option value="">— escolher —</option>' + s.opcoes.map(o => '<option value="' + o.id + '">' + esc(o.codigo + ' · ' + o.cfop + ' · ' + o.nome) + '</option>').join('') + '</select></label>'; }).join(' ');
  const ims = its.map(impEntrada);
  const tProd = its.reduce((a, i) => a + i.vProd, 0), tCred = ims.reduce((a, m) => a + (m.sn ? 0 : (m.credito || 0)), 0);
  const nSug = its.filter(it => it.opId === sugItem(it).pref).length, nAlt = its.length - nSug;
  const linhas = its.map((it, i) => { const op = itemOp(it), im = ims[i], sug = it.opId === sugItem(it).pref, cst = (im.icmsCst && im.icmsCst !== '—') ? im.icmsCst : (op.cst || '—');
    return '<tr style="cursor:pointer" tabindex="0" title="Duplo clique para ver a regra fiscal do item" ondblclick="rfAbrir(' + i + ')" onkeydown="if(event.key===\'Enter\')rfAbrir(' + i + ')"><td class="c">' + (i + 1) + '</td><td>' + esc(it.cProd || '') + '</td><td class="wr">' + esc(it.desc) + '</td><td>' + esc(it.ncm) + '</td><td class="c">' + esc(it.un) + '</td><td class="n">' + nq(it.qtd) + '</td><td class="n"><b>' + brl(it.vProd) + '</b></td><td class="wr"><b>' + esc(op.codigo) + '</b> · ' + esc(op.nome) + (itGrao(it) ? '<div class="sm mut">' + kgf(itKg(it) || 0) + ' · ' + scf(itKg(it) || 0) + '</div>' : '') + '</td><td class="c"><span class="tag i" style="font-weight:700">' + esc(im.cfop) + '</span></td><td class="c">' + esc(cst) + '</td><td class="c">' + esc(im.pisCst) + '</td><td class="c"><span class="tag ' + (sug ? '' : 'w') + '">' + (sug ? 'Sugerida' : 'Alterada') + '</span></td></tr>'; }).join('');
  return '<div class="card erp"><div class="row sp" style="margin-bottom:10px"><div><h3 style="margin:0">3. Operação fiscal</h3><div class="sm mut">Regra fiscal sugerida para cada item da NF-e · dê dois cliques no item para ver e trocar a regra</div></div></div>' +
    '<div class="row" style="flex-wrap:wrap;gap:10px;margin-bottom:8px"><b class="sm">Ações em lote</b>' + bar + '</div>' +
    '<div class="tw"><table class="erpt"><thead><tr><th class="c">Item</th><th>Código</th><th>Descrição na nota</th><th>NCM</th><th class="c">Un.</th><th class="n">Quantidade</th><th class="n">Valor total</th><th>Operação fiscal</th><th class="c">CFOP entrada</th><th class="c">CST ICMS</th><th class="c">PIS/COFINS</th><th class="c">Situação</th></tr></thead><tbody>' + linhas + '</tbody><tfoot><tr><td colspan="6" class="n">Total dos produtos</td><td class="n">' + brl(tProd) + '</td><td colspan="5"></td></tr></tfoot></table></div></div>';
}

/* ---------- Janela "Regra Fiscal do Item" ---------- */
const RF_FIN = [
  { id: 'REV_INT', nome: 'revenda / mercado interno', grupo: 'REV' },
  { id: 'USO', nome: 'uso e consumo', grupo: 'CONS' },
  { id: 'INSUMO', nome: 'insumo', grupo: null },
  { id: 'EXPORT', nome: 'exportação (fim específico/direta)', grupo: 'EXP' },
  { id: 'DEVOL', nome: 'devolução', grupo: 'DEV' },
  { id: 'TRANSF', nome: 'transferência/remessa', grupo: null }
];
const RF_GRP = { REV: 'Compras de grãos para revenda', CONS: 'Compras para uso e consumo', EXP: 'Exportação (fim específico e direta)', DEV: 'Devoluções' };
const RF_OPLBL = { E01: 'Compra de grãos p/ revenda dentro da UF COM crédito', E02: 'Compra de grãos dentro da UF, diferimento/sem destaque', E03: 'Compra de grãos fora da UF COM crédito', E04: 'Compra de grãos fora da UF SEM crédito' };
let RF = null;
function rfCompat(it, grp){ return (itGrao(it) ? ['REV', 'EXP', 'DEV'] : ['CONS', 'DEV']).includes(grp); }
function rfOps(it, grp){ return DB.ops.filter(o => o.dir === 'E' && o.ativo && o.grupo === grp).sort((x, y) => x.codigo < y.codigo ? -1 : 1); }
function rfFinDe(grp){ return (RF_FIN.find(f => f.grupo === grp) || RF_FIN[0]).id; }
function rfOpTxt(o, pref){ return (o.id === pref ? '★ ' : '') + esc(o.codigo + ' — ' + (RF_OPLBL[o.id] || o.nome) + ' (CFOP ' + o.cfop + ')'); }
function rfAbrir(i){
  const it = itens()[i]; if (!it) return; const op = itemOp(it);
  RF = { i, fin: rfFinDe(op.grupo), grp: op.grupo, op: op.id };
  modal('<div class="rf"><div class="row sp" style="align-items:flex-start;flex-wrap:nowrap;margin-bottom:12px"><h3 style="margin:0">Item ' + (i + 1) + ' — ' + esc(itNome(it).replace(/\s*\(.*\)/, '')) + '</h3></div>' +
    '<button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="rfCancelar()">✕</button>' +
    '<div id="rf-body">' + rfCorpo() + '</div>' +
    '<div class="mf"><button class="btn" onclick="rfCancelar()">Cancelar</button><button class="btn pri" id="rf-ok" onclick="rfConfirmar()">Confirmar</button></div></div>', 'lg');
}
function rfMotivo(it){
  const f = curForn(), s = sugItem(it), pr = s.opcoes.find(o => o.id === s.pref) || {}, grao = itGrao(it);
  const fe = /^[56]50[12]$/.test(String(it.cfopOrig || ''));
  const fin = (RF_FIN.find(x => x.grupo === pr.grupo) || {}).nome || '—';
  const icms = fe ? 'CFOP de fim específico de exportação' : ((it.cstOrig === '51' || !(it.vICMS > 0)) ? 'sem ICMS destacado (diferido/sem destaque)' : 'com ICMS destacado');
  return 'fornecedor ' + (f.uf === HOME ? 'dentro' : 'fora') + ' da UF (' + esc(f.uf) + ') + finalidade: ' + esc(fin) + ' + item: ' + (grao ? 'grão' : 'uso e consumo') + (grao ? ' + ' + icms : '') + ' + ' + (regime() === 'SN' ? 'Simples Nacional' : 'regime normal');
}
function rfCorpo(){
  const it = itens()[RF.i], op = opById(RF.op), s = sugItem(it), sn = regime() === 'SN';
  const opt = (v, t, sel, dis) => '<option value="' + v + '"' + (sel ? ' selected' : '') + (dis ? ' disabled' : '') + '>' + t + '</option>';
  const sels = '<div class="rf-g3"><label><small>Finalidade (para que será usado)</small><select onchange="rfSet(\'fin\',this.value)">' + RF_FIN.map(x => opt(x.id, esc(x.nome), x.id === RF.fin, x.grupo && !rfCompat(it, x.grupo))).join('') + '</select></label>' +
    '<label><small>Grupo da regra fiscal</small><select onchange="rfSet(\'grp\',this.value)">' + (RF.grp ? '' : opt('', '— sem grupo cadastrado —', true, true)) + Object.keys(RF_GRP).map(g => opt(g, esc(RF_GRP[g]), g === RF.grp, !rfCompat(it, g))).join('') + '</select></label>' +
    '<label><small>Operação fiscal (★ = sugestão)</small><select onchange="rfSet(\'op\',this.value)">' + (RF.op ? rfOps(it, RF.grp).map(o => opt(o.id, rfOpTxt(o, s.pref), o.id === RF.op)).join('') : opt('', '— sem operação cadastrada —', true, true)) + '</select></label></div>';
  if (!op) return '<div class="rf-box"><div class="rf-h"><span>Regra fiscal do item</span></div><div class="rf-sec">Trocar a regra</div>' + sels + '<div class="box w" style="margin:10px 12px 12px">Não há operação fiscal cadastrada para a finalidade "' + esc((RF_FIN.find(x => x.id === RF.fin) || {}).nome) + '". Escolha outra finalidade para continuar.</div></div>';
  const f = curForn(), c = calcular(op, it.vProd, ctxBase(f.uf, HOME, { vICMSorig: it.vICMS, vBCorig: it.vBC }));
  if (!c.icmsCst || c.icmsCst === '—') c.icmsCst = op.cst || '—';
  const qtd = itGrao(it) ? kgf(itKg(it) || 0) : nq(it.qtd) + ' ' + esc(it.un);
  const sug = RF.op === s.pref;
  const cell = (l, v, cls) => '<div class="rf-c ' + (cls || '') + '"><small>' + l + '</small><b>' + v + '</b></div>';
  const aliq = nf(c.aliq, 2).replace(/,00$/, '');
  const credito = sn ? 'R$ 0,00<br>(Simples)' : brl(c.credito);
  const estoque = op.estoque === 'ENTRA' ? 'Movimenta estoque — ' + (op.grao ? 'entra no saldo/silo' : 'entra no almoxarifado') : 'Não movimenta estoque';
  const fiscal = 'CFOP ' + esc(c.cfop) + ' · CST ' + esc(c.icmsCst) + ' · PIS/COFINS CST ' + esc(c.pisCst) + ' · ' + (!sn && c.credito > 0 ? 'crédito de ICMS ' + brl(c.credito) : 'sem crédito de ICMS') + (op.difal && !sn ? ' · DIFAL est. ' + brl(c.difal) : '');
  const fin = op.fin === 'P' ? 'Gera contas a pagar' : (op.fin === 'R' ? 'Gera contas a receber' : 'Não gera financeiro');
  const debito = op.grao ? '1.1.3.01 Estoque de grãos' : '1.1.3.05 Material de uso e consumo';
  const cont = (op.estoque === 'ENTRA' ? 'D ' + debito + (!sn && c.credito > 0 ? ' · D 1.1.4.01 ICMS a recuperar' : '') : 'D — sem lançamento de estoque') + ' · C ' + (op.fin === 'P' ? '2.1.1.01 Fornecedores' : '—');
  return '<div class="rf-box"><div class="rf-h"><span>Regra fiscal do item</span>' + (sug ? '<span class="rf-s">★ Regra sugerida</span>' : '<span class="rf-s w">Regra alterada</span>') + '</div>' +
    '<div class="rf-g4">' + cell('Quantidade · valor', qtd + ' · ' + brl(it.vProd), 'r') + cell('Grupo', esc(RF_GRP[op.grupo] || op.grupo)) + cell('Operação fiscal', esc(op.codigo) + ' — ' + esc(op.nome)) + cell('CFOP · CST', esc(c.cfop) + ' · ' + esc(c.icmsCst), 'r') + '</div>' +
    '<div class="rf-t">' + esc(String(it.desc || '').toUpperCase()) + ' · NCM ' + esc(it.ncm) + ' · CFOP do XML: ' + esc(it.cfopOrig || '—') + ' · <b>Motivo da sugestão:</b> ' + rfMotivo(it) + '.</div>' +
    '<div class="rf-sec">Trocar a regra</div>' + sels +
    '<div class="rf-sec">Impostos do item</div><div class="rf-g5">' + cell('CFOP', esc(c.cfop), 'r') + cell('CST / PIS-COFINS', esc(c.icmsCst) + ' / ' + esc(c.pisCst), 'r') + cell('Base · alíquota', brl(c.vBC) + ' · ' + aliq + '%', 'r') + cell('ICMS', brl(c.vICMS), 'r') + cell('Crédito de ICMS', credito, 'r hi') + '</div>' +
    '<div class="rf-ef"><div class="rf-sec">Efeitos da regra ao finalizar</div><div class="rf-g2">' + cell('Fiscal', fiscal) + cell('Estoque', estoque) + cell('Financeiro', fin) + cell('Contábil', cont) + '</div></div></div>' +
    '<p class="sm mut" style="margin:12px 0 0">Finalidade, grupo e operação podem ser trocados aqui; impostos e efeitos acima já mostram a regra escolhida. Nada muda na nota até clicar em Confirmar — Cancelar descarta a troca.</p>';
}
function rfSet(campo, v){
  if (!RF) return; const it = itens()[RF.i], pref = sugItem(it).pref;
  const pick = () => { const o = rfOps(it, RF.grp); RF.op = o.length ? (o.find(x => x.id === pref) || o[0]).id : ''; };
  if (campo === 'fin') { const f = RF_FIN.find(x => x.id === v); if (!f) return; RF.fin = v; RF.grp = f.grupo || ''; pick(); }
  if (campo === 'grp') { if (!RF_GRP[v] || !rfCompat(it, v)) return; RF.grp = v; RF.fin = rfFinDe(v); pick(); }
  if (campo === 'op' && rfOps(it, RF.grp).some(x => x.id === v)) RF.op = v;
  const b = document.getElementById('rf-body'); if (b) b.innerHTML = rfCorpo();
  const ok = document.getElementById('rf-ok'); if (ok) ok.disabled = !RF.op;
}
function rfCancelar(){ RF = null; closeModal(); }
function rfConfirmar(){ if (!RF) return; const it = itens()[RF.i]; if (!RF.op || !opById(RF.op) || !rfCompat(it, RF.grp)) return; it.opId = RF.op; RF = null; closeModal(); render(); toast('Regra fiscal do item atualizada.'); }

function execOps(its, ims, sn){
  const cores = ['var(--ac)', 'var(--inf)', '#d9a21b', 'var(--mut)', 'var(--err)', '#8e5bd0'], tot = its.reduce((a, i) => a + i.vProd, 0) || 1, g = {};
  its.forEach((it, k) => { const op = itemOp(it), x = g[op.id] || (g[op.id] = { op, n: 0, v: 0, cr: 0, dif: 0, sug: 0 }); x.n++; x.v += it.vProd; if (!sn) { x.cr += ims[k].credito || 0; if (op.difal) x.dif += ims[k].difal || 0; } if (it.opId === sugItem(it).pref) x.sug++; });
  const L = Object.values(g).sort((a, b) => b.v - a.v), top = L[0], comCred = L.filter(x => x.op.credito).reduce((a, x) => a + x.v, 0);
  const barra = L.map((x, i) => '<i style="display:block;height:100%;width:' + (x.v / tot * 100).toFixed(2) + '%;background:' + cores[i % cores.length] + '" title="' + esc(x.op.codigo) + ' · ' + nf(x.v / tot * 100, 1) + '%"></i>').join('');
  const rows = L.map((x, i) => '<tr><td><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:' + cores[i % cores.length] + ';vertical-align:middle;margin-right:8px"></i><b>' + esc(x.op.codigo) + '</b></td><td class="wr">' + esc(x.op.nome) + '</td><td class="c"><span class="tag i" style="font-weight:700">' + esc(x.op.cfop) + '</span></td><td class="c">' + x.n + '</td><td class="n"><b>' + brl(x.v) + '</b></td><td class="n">' + nf(x.v / tot * 100, 1) + '%</td><td class="n">' + (sn ? '—' : brl(x.cr)) + '</td><td class="c"><span class="tag ' + (x.sug === x.n ? '' : 'w') + '">' + (x.sug === x.n ? 'Sugerida' : 'Alterada') + '</span></td></tr>').join('');
  const frase = '<b>' + esc(top.op.codigo) + ' · CFOP ' + esc(top.op.cfop) + '</b> concentra ' + nf(top.v / tot * 100, 0) + '% do valor da nota' + (sn ? '. No Simples Nacional não há aproveitamento de crédito pela NF.' : '; ' + nf(comCred / tot * 100, 0) + '% do valor está em operações que geram crédito de ICMS.');
  return '<div style="margin:4px 0 16px;padding-bottom:10px;border-bottom:1px solid var(--bd)"><div class="row sp" style="margin-bottom:8px"><div><h3 style="margin:0">Resumo executivo das operações fiscais</h3><div class="sm mut">' + L.length + ' operação(ões) em ' + its.length + ' item(ns) · ' + brl(tot) + '</div></div></div>' +
    '<div class="sm" style="margin-bottom:10px">' + frase + '</div>' +
    '<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;background:var(--bd);margin-bottom:10px">' + barra + '</div>' +
    '<div class="tw"><table class="erpt"><thead><tr><th>Operação</th><th>Descrição</th><th class="c">CFOP</th><th class="c">Itens</th><th class="n">Valor</th><th class="n">% da nota</th><th class="n">Crédito ICMS</th><th class="c">Situação</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '<div class="row sm" style="margin:0 0 6px"><b>Detalhamento por item</b><span class="mut">· altere a operação de cada item abaixo</span></div>';
}

/* ---------- Etapa 5: Estoque (local + reserva) ---------- */
function localUsoReal(local){
  const e = DB.est.filter(x => x.local === local && x.kg > 0);
  return { kg: DB.est.filter(x => x.local === local).reduce((a, x) => a + x.kg, 0), prods: new Set(e.map(x => x.prodId)), fe: new Set(e.map(x => !!x.fimEsp)) };
}
function localUso(local, except){
  let kg = DB.est.filter(e => e.local === local).reduce((a, e) => a + e.kg, 0); const prods = new Set(DB.est.filter(e => e.local === local && e.kg > 0).map(e => e.prodId));
  const fe = new Set(DB.est.filter(e => e.local === local && e.kg > 0).map(e => !!e.fimEsp));
  itens().forEach(it => { if (it === except || !it.alloc) return; it.alloc.forEach(a => { if (a.local === local) { kg += a.kg; prods.add(it.prodId); fe.add(!!itemOp(it).fimEsp); } }); });
  return { kg, prods, fe };
}
const isSoja = p => !!p && (/^1201/.test(digits(p.ncm)) || /SOJA/.test(norm(p.nome)));
const s7ok = (id, it) => id !== 'S7' || isSoja(itemProd(it));
const sojaEmS7 = () => itens().some(it => itemOp(it).estoque === 'ENTRA' && isSoja(itemProd(it)) && (it.alloc || []).some(a => a.local === 'S7'));
function avisoSiloS7(avancar){
  modal('<div style="text-align:center;padding:10px 6px"><svg width="64" height="64" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Atenção"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" fill="#FFCB05" stroke="#1a1a1a" stroke-width="1.4"/><path d="M12 9v4M12 17h.01" fill="none" stroke="#1a1a1a" stroke-width="2"/></svg><h3 style="margin:10px 0 6px">Esse Silo só pode armazenar Soja Transgênica</h3><p class="mut" style="margin:0">Silo 07 · Soja Transgênica. Confirme a operação para continuar.</p></div><div class="mf" style="justify-content:center"><button class="btn pri" onclick="confirmaS7(' + (avancar ? 'true' : 'false') + ')">OK</button></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(460px,100%)';
}
function confirmaS7(avancar){ W.s7ok = true; closeModal(); if (avancar) nextStep(); }
function prepEstoque(){
  itens().forEach(it => { const op = itemOp(it); if (op.estoque !== 'ENTRA') { it.alloc = null; return; }
    const p = itemProd(it);
    if (!p.grao) { it.kg = it.qtd; it.alloc = [{ local: 'ALM', kg: it.qtd, res: 0, preco: 0 }]; return; }
    it.kg = itemKg(it);
    if (!it.alloc || !it.alloc.length || it.alloc.some(a => a.local === 'ALM')) it.alloc = [];
  });
  itens().forEach(it => { if (it.alloc && !it.alloc.length && itemProd(it).grao) autoDistribute(it); });
}
function autoDistribute(it){
  it.alloc = []; W.s7ok = false; let rem = it.kg;
  const cand = DB.silos.filter(s => s.tipo === 'SILO').map(s => ({ s, u: localUso(s.id, it) })).filter(x => s7ok(x.s.id, it) && (x.u.prods.size === 0 || (x.u.prods.size === 1 && x.u.prods.has(it.prodId))) && (x.u.fe.size === 0 || (x.u.fe.size === 1 && x.u.fe.has(!!itemOp(it).fimEsp))));
  cand.sort((a, b) => (a.u.prods.has(it.prodId) ? 0 : 1) - (b.u.prods.has(it.prodId) ? 0 : 1) || a.s.id.localeCompare(b.s.id));
  for (const c of cand) { const free = c.s.capKg - c.u.kg; if (free <= 0) continue; const t = Math.min(free, rem); it.alloc.push({ local: c.s.id, kg: r2(t), res: 0, preco: 0 }); rem -= t; if (rem <= 0.001) break; }
  it.autoSig = JSON.stringify(it.alloc);
  if (rem > 0.5) toast('Sem espaço suficiente nos silos para ' + kgf(rem) + '.', 'err');
}
function errAlloc(it){
  const e = [], a = it.alloc || []; const tot = a.reduce((x, r) => x + r.kg, 0);
  if (Math.abs(tot - it.kg) > 0.5) e.push('distribuído ' + kgf(tot) + ' de ' + kgf(it.kg) + '.');
  a.forEach(r => { if (r.kg <= 0) e.push('quantidade deve ser maior que zero.'); if (r.res < 0 || r.res > r.kg) e.push('reserva deve estar entre 0 e a quantidade do silo.'); });
  if (itemProd(it).grao) [...new Set(a.map(r => r.local))].forEach(l => { const s = DB.silos.find(x => x.id === l), u = localUso(l, it), mine = a.filter(r => r.local === l).reduce((x, r) => x + r.kg, 0);
    if (s.tipo !== 'SILO') e.push('grãos devem ir para silo.'); else { if (!s7ok(s.id, it)) e.push(s.nome + ' só pode armazenar Soja Transgênica.'); if (u.kg + mine > s.capKg + 0.01) e.push(s.nome + ' excede a capacidade (' + kgf(s.capKg) + ').'); if ([...u.prods].some(p => p !== it.prodId)) e.push(s.nome + ' contém outro produto.'); if ([...u.fe].some(x => x !== !!itemOp(it).fimEsp)) e.push(s.nome + ' guarda lote com tratamento diferente (fim específico de exportação não pode ser misturado).'); } });
  return e;
}
function exSug(i){
  const it = itens()[i], a = it.alloc || [];
  for (let j = 0; j < a.length; j++) { const s = DB.silos.find(x => x.id === a[j].local); if (!s || s.tipo !== 'SILO') continue;
    const mine = a.filter(r => r.local === s.id).reduce((x, r) => x + r.kg, 0), exc = localUso(s.id, it).kg + mine - s.capKg; if (exc <= 0.01) continue;
    const cand = DB.silos.filter(t => t.tipo === 'SILO' && !a.some(r => r.local === t.id)).map(t => ({ t, u: localUso(t.id, it) })).filter(x => s7ok(x.t.id, it) && (x.u.prods.size === 0 || (x.u.prods.size === 1 && x.u.prods.has(it.prodId))) && (x.u.fe.size === 0 || (x.u.fe.size === 1 && x.u.fe.has(!!itemOp(it).fimEsp))) && x.t.capKg - x.u.kg > 0.5);
    cand.sort((p, q) => (q.t.capKg - q.u.kg >= exc ? 1 : 0) - (p.t.capKg - p.u.kg >= exc ? 1 : 0) || (q.u.prods.has(it.prodId) ? 1 : 0) - (p.u.prods.has(it.prodId) ? 1 : 0));
    return { j, exc: r2(exc), c: cand[0] || null }; }
  return null;
}
function exSugHTML(i){
  const x = exSug(i); if (!x) return '';
  if (!x.c) return '<div class="box w">Nenhum outro silo tem espaço livre compatível para receber o excedente de ' + kgf(x.exc) + '.</div>';
  const livre = x.c.t.capKg - x.c.u.kg;
  return '<div class="box i">Sugestão: mover o excedente de <b>' + kgf(x.exc) + '</b> para o <b>' + esc(x.c.t.nome) + '</b> (espaço livre: ' + kgf(livre) + (livre < x.exc ? ', não cobre tudo' : '') + '). <button class="btn sm" onclick="aplicaSug(' + i + ')">Aplicar sugestão</button></div>';
}
function aplicaSug(i){
  const x = exSug(i); if (!x || !x.c) return; const it = itens()[i], r = it.alloc[x.j], livre = x.c.t.capKg - x.c.u.kg, mv = r2(Math.min(x.exc, r.kg, livre));
  r.kg = r2(r.kg - mv); r.res = Math.min(r.res, r.kg); it.alloc.splice(x.j + 1, 0, { local: x.c.t.id, kg: mv, res: 0, preco: 0 });
  it.alloc = it.alloc.filter(q => q.kg > 0); render(); toast('Excedente movido para ' + x.c.t.nome + '.');
}
function setAl(i, j, k, v){ const r = itens()[i].alloc[j]; r[k] = k === 'local' ? v : r2(numIn(v)); const s7 = k === 'local' && v === 'S7' && isSoja(itemProd(itens()[i])); if (s7) W.s7ok = false; render(); if (s7) avisoSiloS7(false); }
function addAl(i){ const it = itens()[i], rem = it.kg - it.alloc.reduce((a, r) => a + r.kg, 0); const free = DB.silos.find(s => s.tipo === 'SILO' && s7ok(s.id, it) && localUso(s.id, it).prods.size === 0 && !it.alloc.some(r => r.local === s.id)) || DB.silos[0]; it.alloc.push({ local: free.id, kg: Math.max(0, r2(rem)), res: 0, preco: 0 }); render(); }
function delAl(i, j){ itens()[i].alloc.splice(j, 1); render(); }
function reAuto(i){ autoDistribute(itens()[i]); render(); }
function liberarTudo(i){ itens()[i].alloc.forEach(r => { r.res = 0; r.preco = 0; }); render(); }
function rpAtalho(i, pc){ itens()[i].rp = String(pc); reservePct(i, pc); }
function reservePct(i, p){ const pc = Math.max(0, Math.min(100, numIn(p))); itens()[i].alloc.forEach(r => r.res = r2(r.kg * pc / 100)); render(); }
function resTxt(it){
  const r = it.resInfo; if (!r) return '';
  const c = DB.clientes.find(x => x.id === r.cli);
  return ['Reservar ' + nf(r.pct, 0) + '%', c ? 'Comprador: ' + c.razao : '', r.data ? 'até ' + fdate(r.data) : '', r.obs ? 'Obs.: ' + r.obs : ''].filter(Boolean).join(' · ');
}
function abrirReserva(i){
  const it = itens()[i], r = it.resInfo || {}, p = itemProd(it); window._rvI = i; window._rvSel = null;
  modal('<h3 style="margin:0 0 2px">Detalhar reserva</h3><div class="sm mut" style="margin-bottom:4px">Itens da nota — selecione o item para reservar</div><div class="tw" style="max-height:200px;overflow-y:auto;margin-bottom:12px"><table class="erpt"><thead><tr><th class="c"></th><th class="c">Item</th><th>Produto</th><th class="n">Quantidade</th><th class="n">Reservado</th><th>Silo / %</th></tr></thead><tbody id="rv_list"></tbody></table></div><div class="fgrid">' +
    '<label>Reservar (%)<input id="rv_pct" oninput="rvLista()" value="0"></label>' +
    '<div class="row" style="gap:6px;align-self:end"><span class="sm mut">Atalhos:</span>' + [25, 50, 75, 100, 0].map(pc => '<button type="button" class="btn sm" onclick="rvPct(' + pc + ')">' + pc + '%</button>').join('') + '</div>' +
    '<label>Data limite da reserva<input id="rv_data" type="date" value="' + esc(r.data || '') + '"></label>' +
    '<label class="w2">Comprador (opcional)<select id="rv_cli"><option value="">— nenhum —</option>' + DB.clientes.map(c => '<option value="' + c.id + '" ' + (c.id === r.cli ? 'selected' : '') + '>' + esc(c.razao) + '</option>').join('') + '</select></label>' +
    '<label class="w2">Observação<textarea id="rv_obs" rows="3">' + esc(r.obs || '') + '</textarea></label></div>' +
    '<div class="mf"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn" onclick="rvOk(true)">Aplicar reserva</button><button class="btn pri" onclick="rvOk()">Confirmar</button></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(900px,100%)';
  rvLista();
}
function rvOk(keep){ if (window._rvSel == null) { toast('Marque o item que deseja reservar.', 'err'); return; } confirmaReserva(window._rvI, keep); }
function rvPct(v){ const e = $('#rv_pct'); if (e) e.value = v; rvLista(); }
function rvLista(){
  const el = $('#rv_list'); if (!el) return;
  el.innerHTML = itens().map((it, k) => { const p = itemProd(it), ok = !!(it.alloc && it.alloc.length && p && p.grao && itemOp(it).estoque === 'ENTRA'); const pv = (ok && k === window._rvSel && $('#rv_pct')) ? Math.max(0, Math.min(100, numIn($('#rv_pct').value))) : null; const rs = r => pv != null ? r2(r.kg * pv / 100) : r.res; const res = ok ? it.alloc.reduce((a, r) => a + rs(r), 0) : 0;
    return '<tr class="' + (ok ? 'clk' : '') + '"' + (ok ? ' onclick="rvSel(' + k + ')"' : '') + '><td class="c"><input type="radio" name="rvi" ' + (k === window._rvSel ? 'checked' : '') + (ok ? '' : ' disabled') + '></td><td class="c">' + (k + 1) + '</td><td class="wr">' + esc(p ? p.nome : it.desc) + '</td><td class="n">' + (ok ? kgf(it.kg) : '—') + '</td><td class="n">' + (ok ? '<b>' + kgf(res) + '</b> · ' + nf(it.kg ? res / it.kg * 100 : 0, 0) + '%' : 'sem reserva') + '</td><td class="wr">' + (res > 0 ? it.alloc.filter(r => rs(r) > 0).map(r => esc(localNome(r.local)) + ' · ' + kgf(rs(r)) + ' · ' + nf(r.kg ? rs(r) / r.kg * 100 : 0, 0) + '%').join('<br>') : (ok ? kgf(it.kg) : nq(it.qtd) + ' ' + esc(it.un))) + '</td></tr>'; }).join('');
}
function rvSel(k){
  const it = itens()[k]; if (!it) return; window._rvI = k; window._rvSel = k; const r = it.resInfo || {};
  $('#rv_pct').value = r.pct != null ? r.pct : (it.rp != null ? it.rp : 0); $('#rv_data').value = r.data || ''; $('#rv_cli').value = r.cli || ''; $('#rv_obs').value = r.obs || '';
  rvLista();
}
function confirmaReserva(i, keep){
  const it = itens()[i], pc = numIn($('#rv_pct').value), data = $('#rv_data').value;
  if (pc < 0 || pc > 100) { toast('Informe a porcentagem entre 0 e 100.', 'err'); return; }
  if (data && data < today()) { toast('A data limite não pode estar no passado.', 'err'); return; }
  it.rp = String(pc); it.resInfo = { pct: pc, data, cli: $('#rv_cli').value, obs: $('#rv_obs').value.trim() };
  it.alloc.forEach(r => { r.res = r2(r.kg * pc / 100); });
  if (keep) { render(); rvLista(); toast('Reserva aplicada ao item ' + (i + 1) + '.'); return; }
  closeModal(); render(); toast('Reserva confirmada.');
}
function splitEq(i){ const it = itens()[i], n = it.alloc.length; if (!n) { toast('Adicione ao menos um silo.', 'err'); return; } const each = r2(it.kg / n); it.alloc.forEach((r, j) => { r.kg = j === n - 1 ? r2(it.kg - each * (n - 1)) : each; r.res = Math.min(r.res, r.kg); }); render(); toast('Carga dividida igualmente entre ' + n + ' silo(s).'); }
function fillRow(i, j){ const it = itens()[i], r = it.alloc[j], s = DB.silos.find(x => x.id === r.local); if (!s) return; const mine = it.alloc.reduce((a, q) => q.local === r.local ? a + q.kg : a, 0), free = s.capKg - localUso(s.id, it).kg - mine, falta = it.kg - it.alloc.reduce((a, q) => a + q.kg, 0), add = Math.max(0, Math.min(free, falta)); if (add <= 0.01) { toast(free <= 0.01 ? s.nome + ' não tem espaço livre.' : 'Não há quantidade restante para distribuir.', 'err'); return; } r.kg = r2(r.kg + add); render(); toast(s.nome + ' completado com ' + kgf(add) + '.'); }
function ocupRisco(p, livre, nome, cap, ocup){
  const pc = Math.max(0, Math.min(100, p)), k = p > 90 ? { c: '#D64545', bg: '#FBE7E7', t: 'CRÍTICO' } : p > 70 ? { c: '#C98A12', bg: '#FDF1D8', t: 'ATENÇÃO' } : { c: '#2E9E5B', bg: '#E4F5EA', t: 'SEGURO' };
  const txt = p > 100.01 ? 'excede a capacidade' : p > 90 ? (livre <= 0.5 ? 'na zona crítica, não recebe mais carga' : 'na zona crítica') : p > 70 ? 'na zona de atenção' : (p >= 60 ? 'ainda na zona segura, perto da atenção' : 'na zona segura');
  const seg = (w, c, t) => '<div class="rkseg" data-tip="' + (w === 70 ? 'Faixa segura: até 70% da capacidade' : w === 20 ? 'Faixa de atenção: de 70% a 90% da capacidade' : 'Faixa crítica: acima de 90% da capacidade') + ' · Este silo: ' + nf(p, 1) + '%" style="cursor:pointer;flex:' + w + ';background:' + c + ';height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:10px;letter-spacing:.04em;min-width:0;overflow:hidden">' + t + '</div>';
  const esc2 = (v, st) => '<span style="position:absolute;' + st + '">' + v + '%</span>';
  return '<div class="rk" tabindex="0" role="button" title="Clique para ver os detalhes" data-nome="' + esc(nome || '') + '" data-cap="' + (cap || 0) + '" data-ocup="' + (ocup || 0) + '" data-p="' + p + '" data-livre="' + livre + '" style="min-width:260px;cursor:pointer"><div style="padding:0 6px"><div style="position:relative;padding-top:12px"><div class="rkar" data-pc="' + pc + '" style="transition:left .2s;position:absolute;left:' + pc + '%;top:0;transform:translateX(-50%);width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #18263A"></div>' +
    '<div style="position:relative"><div style="display:flex;gap:2px">' + seg(70, '#3FAE6A', 'SEGURO') + seg(20, '#F2B544', 'ATENÇÃO') + seg(10, '#D64545', '') + '</div><div style="position:absolute;top:0;bottom:0;left:' + pc + '%;width:2px;margin-left:' + (pc >= 100 ? '-2px' : '-1px') + ';background:#fff"></div></div>' +
    '<div style="position:relative;height:16px;margin-top:3px;font-size:11px;color:var(--mut)">' + esc2(0, 'left:0') + esc2(70, 'left:70%;transform:translateX(-50%)') + esc2(90, 'left:90%;transform:translateX(-50%)') + esc2(100, 'right:0') + '</div></div></div>' +
    '<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:2px"><span style="background:' + k.bg + ';color:' + k.c + ';font-weight:700;font-size:10px;letter-spacing:.05em;padding:2px 9px;border-radius:999px">' + k.t + '</span><span class="sm"><b style="color:' + k.c + '">' + nf(p, 0) + '% ocupado</b> <span class="mut">· livre ' + kgf(livre) + ' — ' + txt + '</span></span></div></div>';
}
(function(){
  if (window._rkInit) return; window._rkInit = true;
  const st = document.createElement('style'); st.textContent = '.rkseg{transition:transform .15s,filter .15s}.rkseg:hover{transform:scaleY(1.25);filter:brightness(1.12)}.rk:focus-visible{outline:2px solid var(--ac);outline-offset:2px;border-radius:6px}'; document.head.appendChild(st);
  const tip = document.createElement('div'); tip.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;background:var(--tx);color:var(--card);padding:6px 9px;border-radius:7px;font-size:12px;line-height:1.4;max-width:260px;display:none'; document.body.appendChild(tip);
  const mv = ev => { const w = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(window.innerWidth - w - 8, ev.clientX + 12)) + 'px'; tip.style.top = (ev.clientY + 16) + 'px'; };
  document.addEventListener('mouseover', ev => { const e = ev.target.closest && ev.target.closest('.rkseg'); if (e) { tip.textContent = e.dataset.tip; tip.style.display = 'block'; mv(ev); } });
  document.addEventListener('mousemove', ev => { if (tip.style.display === 'block') mv(ev); });
  document.addEventListener('mouseout', ev => { if (ev.target.closest && ev.target.closest('.rkseg')) tip.style.display = 'none'; });
  const abre = el => { tip.style.display = 'none'; const p = +el.dataset.p, cap = +el.dataset.cap, oc = +el.dataset.ocup, lv = +el.dataset.livre; const f = p > 90 ? 'Crítico' : p > 70 ? 'Atenção' : 'Seguro'; const L = (a, b) => '<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid var(--bd)"><span class="mut">' + a + '</span><b>' + b + '</b></div>'; modal('<h3 style="margin:0 0 8px">' + esc(el.dataset.nome) + '</h3>' + L('Faixa atual', f) + L('Ocupação após lançar', nf(p, 1) + '%') + L('Quantidade ocupada', kgf(oc) + ' · ' + scf(oc)) + L('Capacidade', kgf(cap) + ' · ' + scf(cap)) + L('Espaço livre', kgf(lv) + ' · ' + scf(lv)) + '<div class="sm mut" style="margin-top:8px">Faixas: até 70% seguro · 70–90% atenção · acima de 90% crítico</div><div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>'); const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(420px,100%)'; };
  document.addEventListener('click', ev => { const e = ev.target.closest && ev.target.closest('.rk'); if (e) abre(e); });
  const segue = ev => { const rk = ev.target.closest && ev.target.closest('.rk'); if (!rk) return; const ar = rk.querySelector('.rkar'); if (!ar) return; const r = ar.parentElement.getBoundingClientRect(); const x = Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100)); ar.style.left = x + '%'; if (tip.style.display === 'block') { const z = x > 90 ? 'faixa crítica' : x > 70 ? 'faixa de atenção' : 'faixa segura'; tip.textContent = 'Ponteiro em ' + nf(x, 1) + '% (' + z + ') · Este silo: ' + nf(+rk.dataset.p, 1) + '%'; } };
  document.addEventListener('mousemove', segue);
  document.addEventListener('mouseout', ev => { const rk = ev.target.closest && ev.target.closest('.rk'); if (rk && !(ev.relatedTarget && rk.contains(ev.relatedTarget))) { const ar = rk.querySelector('.rkar'); if (ar) ar.style.left = ar.dataset.pc + '%'; } });
  document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('rk')) { ev.preventDefault(); abre(ev.target); } });
})();
/* ---------- Etapa 5 (nova tela): Itens da nota fiscal · Distribuição nos silos ---------- */
const ES_KEY = 'gmx_reservas_v1', ES_USER = 'Rodrigo', ES_PASS = '1234', ES_PG = 100000;
const esN = v => nf(v, 0);
const esPn = p => { const w = String((p && p.nome) || '').split(/[\s(,\-–]/)[0].toLowerCase(); return w.charAt(0).toUpperCase() + w.slice(1); };
const esFull = p => { const t = String((p && p.nome) || '').split(/ - | \(/)[0].toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const esNF = () => String((W && W.nota && W.nota.num) || '0').padStart(9, '0').replace(/(\d{3})(\d{3})(\d{3})$/, '$1.$2.$3');
const esKey = () => W && W.nota ? String(W.nota.chave || (W.nota.num + '/' + W.nota.serie)) : '';
function esCss(){
  if (document.getElementById('es5css')) return;
  const s = document.createElement('style'); s.id = 'es5css';
  s.textContent = `
.es5{font-family:inherit;font-size:14px;color:#123b2e;line-height:1.35}
.es5 *{box-sizing:border-box;font-family:inherit}
.es5 button,.es5 input,.es5 select{font-size:13px}
.es5 label{font-size:12px}
.es5-pg{background:#f4f7f5;border:1px solid #dfe7e3;border-radius:12px;padding:16px}
.es5 .es-h{display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap}
.es5 .es-ic{width:38px;height:38px;border-radius:9px;background:#0b5b45;display:grid;place-items:center;flex:none}
.es5 .es-t{flex:1;min-width:200px}.es5 .es-t h1{font-size:17px;margin:0;color:#123b2e}.es5 .es-t div{font-size:12px;color:#6b7f77;margin-top:2px}
.es5 .es-t div b{color:#123b2e;font-weight:400}
.es5 .es-pri{background:#0b5b45;color:#fff;border:1px solid #0b5b45;border-radius:7px;padding:8px 12px;font-weight:700;cursor:pointer}
.es5 .es-pri:hover{background:#094a38}.es5 .es-pri[disabled]{background:#9cc2b6;border-color:#9cc2b6;cursor:not-allowed}
.es5 .es-b{background:#fff;color:#123b2e;border:1px solid #cfdad4;border-radius:7px;padding:6px 10px;cursor:pointer}
.es5 .es-b:hover{border-color:#0b5b45}.es5 .es-b.sm{padding:4px 8px;font-size:12px}
.es5 .es-k{display:grid;grid-template-columns:1fr 1fr 1fr 1.2fr 1.3fr 1.3fr;background:#fff;border:1px solid #dfe7e3;border-radius:10px;overflow:hidden;margin-bottom:14px}
.es5 .es-k>div{padding:12px 14px;border-left:1px solid #e7eeea;cursor:pointer}.es5 .es-k>div:first-child{border-left:0}
.es5 .es-k small{display:block;font-size:12px;color:#6b7f77}.es5 .es-k b{display:block;font-size:21px;margin-top:3px}
.es5 .es-k .bl{background:#e8f1fd;color:#1a4f9c}.es5 .es-k .bl small{color:#1a4f9c}
.es5 .es-k .am{background:#fdf1d6;color:#a96a00}.es5 .es-k .am small{color:#a96a00}
.es5 .es-k .rd{background:#fde8e8;color:#b42318}.es5 .es-k .rd small{color:#b42318}
.es5 .es-k .on{box-shadow:inset 0 0 0 2px #0b5b45}
.es5 .es-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.es5 .es-tabs{display:flex;gap:4px;background:#e9efec;border-radius:8px;padding:3px}
.es5 .es-tabs button{border:0;background:transparent;padding:7px 12px;border-radius:6px;cursor:pointer;font-weight:700;color:#4a6358}
.es5 .es-tabs button.on{background:#0b5b45;color:#fff}
.es5 .es-f{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
.es5 .es-f input,.es5 .es-f select,.es5 .es-in{border:1px solid #cfdad4;border-radius:7px;padding:7px 9px;background:#fff;color:#123b2e}
.es5 .es-sum{font-size:12px;color:#4a6358;margin-bottom:8px}.es5 .es-sum b{color:#1a4f9c}
.es5 .es-tw{background:#fff;border:1px solid #dfe7e3;border-radius:10px;overflow-x:auto}
.es5 table{width:100%;border-collapse:collapse;font-size:12.5px}
.es5 th{font-size:12px;color:#4a6358;text-align:left;padding:10px 5px;background:#f0f5f2;border-bottom:1px solid #dfe7e3}
.es5 td{padding:8px 5px;border-bottom:1px solid #edf2ef;white-space:nowrap}
.es5 td.n,.es5 th.n{text-align:right}
.es5 .es-rs{display:inline-block;background:#e8f1fd;color:#1a4f9c;border-radius:6px;padding:2px 8px;font-weight:700;cursor:pointer}
.es5 .es-ob{display:inline-block;width:96px;height:6px;border-radius:4px;background:#e4ebe7;vertical-align:middle;overflow:hidden}.es5 .es-ob i{display:block;height:100%}
.es5 .g{color:#1d7a4a}.es5 .a{color:#a96a00}.es5 .r{color:#c0392b}
.es5 .bg{background:#1e8a55}.es5 .ba{background:#e8a62b}.es5 .br{background:#d2504a}
.es5 .es-tg{display:inline-block;border-radius:6px;padding:2px 9px;font-size:12px;font-weight:700}
.es5 .tg-s{background:#e0f3e8;color:#1d7a4a}.es5 .tg-a{background:#fdf0d2;color:#a96a00}.es5 .tg-c{background:#fbe0e0;color:#c0392b}
.es5 .es-ft{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;font-size:12px;color:#4a6358;flex-wrap:wrap;gap:6px}
.es5 .es-lg{font-size:12px;color:#4a6358;display:flex;gap:14px;flex-wrap:wrap;margin-top:10px}.es5 .es-lg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px}
.es5 .es-map{display:grid;grid-template-columns:1fr 320px;gap:14px;align-items:start}
.es5 .es-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.es5 .es-c{background:#fff;border:1px solid #dfe7e3;border-top:3px solid #1e8a55;border-radius:8px;padding:9px 10px;cursor:pointer;font-size:12px;color:#4a6358}
.es5 .es-c.fa{border-top-color:#e8a62b}.es5 .es-c.fc{border-top-color:#d2504a}.es5 .es-c.sel{background:#e9f5ee;box-shadow:0 0 0 2px #0b5b45}
.es5 .es-c .l1{display:flex;justify-content:space-between;color:#123b2e;font-size:15px;font-weight:700}.es5 .es-c .l1 span{font-size:12px;font-weight:400;color:#6b7f77}
.es5 .es-c .l3 u,.es5 .es-c .l3 span{white-space:nowrap;font-size:11px}.es5 .es-c .l3{display:flex;justify-content:space-between;margin:3px 0 5px}.es5 .es-c .l3 u{text-decoration:none;color:#1a4f9c;font-weight:700}
.es5 .es-c .l4{display:flex;align-items:center;gap:6px}.es5 .es-c .l4 .es-ob{flex:1;width:auto}.es5 .es-c .l4 b{font-size:12px}
.es5 .es-p{background:#fff;border:1px solid #dfe7e3;border-radius:10px;padding:14px;font-size:13px}
.es5 .es-ph{display:flex;justify-content:space-between;align-items:center;font-weight:700}
.es5 .es-p h3{font-size:15px;margin:10px 0 2px}.es5 .es-p .mt{font-size:12px;color:#6b7f77}
.es5 .es-nfb{background:#eef4f1;border-radius:8px;padding:9px 10px;margin:10px 0;display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;color:#4a6358}.es5 .es-nfb b{display:block;color:#0b5b45;font-size:13px}
.es5 .es-ln{display:flex;justify-content:space-between;padding:3px 0}.es5 .es-ln b{color:#123b2e}
.es5 .es-sb{border-radius:8px;padding:10px;margin:8px 0}.es5 .es-sb.s{background:#e9f5ee}.es5 .es-sb.a{background:#fdf1d6}.es5 .es-sb.c{background:#fde8e8}
.es5 .es-sb .es-ob{display:block;width:100%;height:9px;margin:6px 0}
.es5 .es-sec{border-top:1px solid #e7eeea;margin-top:10px;padding-top:8px}
.es5 .es-ar{display:grid;grid-template-columns:1fr 92px 30px;gap:5px;margin:4px 0}
.es5 .es-ar select,.es5 .es-ar input{border:1px solid #cfdad4;border-radius:6px;padding:5px;min-width:0}
.es5 .es-err{background:#fde8e8;color:#b42318;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:12px}
.es5 .es-note{font-size:12px;color:#6b7f77;margin-top:8px}
.es5 .es-seg{display:flex;background:#e9efec;border-radius:8px;padding:3px;margin:10px 0}
.es5 .es-seg button{flex:1;border:0;background:transparent;padding:9px;border-radius:6px;font-weight:700;cursor:pointer;color:#4a6358}.es5 .es-seg button.on{background:#0b5b45;color:#fff}
.es5 .es-m3{display:grid;grid-template-columns:repeat(3,1fr);background:#eef4f1;border-radius:8px;padding:10px 12px;gap:8px;font-size:12px;color:#4a6358}.es5 .es-m3 b{display:block;font-size:15px;color:#123b2e}
.es5 .es-fg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0 4px}
.es5 .es-fg label{display:flex;flex-direction:column;gap:3px;color:#4a6358}.es5 .es-fg input{border:1px solid #cfdad4;border-radius:7px;padding:8px}
.es5 .es-hist{max-height:170px;overflow:auto;border-top:1px solid #e7eeea}
.es5 .es-hi{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #edf2ef;font-size:12px;color:#4a6358}.es5 .es-hi b{color:#123b2e;font-size:13px}
.es5 .es-x{border:1px solid #e5b4ae;color:#b42318;background:#fff;border-radius:6px;padding:4px 8px;cursor:pointer;height:fit-content}
.es5m{background:#fff;color:#123b2e;margin:-18px;padding:18px;border-radius:12px}
.es5m h2{font-size:15px;margin:0 0 2px;color:#123b2e}
.es-auth{position:fixed;inset:0;background:rgba(10,24,19,.55);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:20px;z-index:75}
.es-auth .bx{background:#fff;color:#123b2e;border-radius:14px;width:min(440px,100%);font-family:inherit;font-size:13px;box-shadow:0 20px 50px rgba(0,0,0,.30);overflow:hidden}
.es-auth .hd{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid #e3ebe7;background:#f6faf8}.es-auth .ic{flex:none;width:38px;height:38px;border-radius:10px;background:#0b5b45;color:#fff;display:flex;align-items:center;justify-content:center}
.es-auth h2{font-size:16px;margin:0;line-height:1.2}.es-auth .sb{font-size:12px;color:#5c726a;margin-top:2px}.es-auth .cl{margin-left:auto;flex:none;width:30px;height:30px;border-radius:50%;border:1px solid #cfdad4;background:#fff;color:#123b2e;font-size:18px;line-height:1;cursor:pointer;padding:0}
.es-auth .bd{padding:16px 18px 18px}.es-auth .sm2{border:1px solid #e3ebe7;border-radius:10px;overflow:hidden;margin-bottom:14px}.es-auth .sm2 div{display:flex;justify-content:space-between;gap:10px;padding:9px 12px}.es-auth .sm2 div+div{border-top:1px solid #e3ebe7}.es-auth .sm2 span{color:#5c726a}.es-auth .sm2 b{color:#123b2e;text-align:right}.es-auth .sm2 .us b{color:#0b5b45}
.es-auth label{display:block;font-size:12px;font-weight:600;color:#123b2e;margin-bottom:5px}
.es-auth input{width:100%;box-sizing:border-box;border:1.5px solid #b9c9c1;border-radius:9px;padding:11px;font-size:20px;text-align:center;letter-spacing:.5em;font-family:inherit;color:#123b2e;outline:none}.es-auth input:focus{border-color:#0b5b45;box-shadow:0 0 0 3px rgba(11,91,69,.15)}
.es-auth .hn{font-size:12px;color:#6b7f77;margin:7px 0 0}.es-auth .er{font-size:12px;color:#b42318;min-height:16px;margin:6px 0 10px}
.es-auth .ac{display:flex;gap:10px}.es-auth .ac button{border-radius:9px;padding:11px 14px;font-size:13px;cursor:pointer;font-family:inherit}
.es-ok{position:fixed;top:16px;left:50%;transform:translateX(-50%);background:#0b5b45;color:#fff;padding:12px 18px;border-radius:10px;z-index:90;font-family:inherit;font-size:14px;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.es5 .es-pg{background:#fff;border:1px solid #dfe7e3;box-shadow:0 1px 3px rgba(0,0,0,.05);padding:20px}
.es5 .es-h{padding-bottom:14px;border-bottom:1px solid #e7eeea;margin-bottom:16px}
.es5 .es-t h1{font-size:20px}
.es5 .es-k{background:transparent;border:0;border-radius:0;overflow:visible;gap:10px}
.es5 .es-k>div{background:#fff;border:1px solid #dfe7e3;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.05);padding:14px 16px;transition:box-shadow .2s,transform .2s}
.es5 .es-k>div:first-child{border-left:1px solid #dfe7e3}
.es5 .es-k>div:hover{box-shadow:0 4px 12px rgba(11,91,69,.12);transform:translateY(-1px)}
.es5 .es-k .bl{background:#e8f1fd;border-color:#c9dcf6}.es5 .es-k .am{background:#fdf1d6;border-color:#f1dca6}.es5 .es-k .rd{background:#fde8e8;border-color:#f3c4c0}
.es5 .es-k b{font-size:24px}
.es5 .es-tw{box-shadow:0 1px 3px rgba(0,0,0,.05)}
.es5 th{text-transform:uppercase;letter-spacing:.03em;font-size:11px;padding:11px 8px}
.es5 td{padding:11px 8px}
.es5 tbody tr:hover td{background:#f6faf8}
.es5 .es-conf{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:16px;padding:14px 16px;border:1px solid #dfe7e3;border-radius:12px;background:#f6faf8}
.es5 .es-conf.ok{background:#e9f5ee;border-color:#b7dcc6}
.es5 .es-conf .tx{flex:1;min-width:220px}.es5 .es-conf .tx b{display:block;font-size:14px;color:#123b2e}.es5 .es-conf .tx span{font-size:12px;color:#4a6358}
.es5 .es-conf .es-pri{padding:10px 22px;font-size:14px}
.es5 .es-ok-b{display:inline-flex;align-items:center;gap:6px;background:#0b5b45;color:#fff;border-radius:999px;padding:3px 12px;font-size:12px;font-weight:700}
@media(max-width:1000px){.es5 .es-k{grid-template-columns:repeat(2,1fr)}.es5 .es-k>div{border-top:1px solid #e7eeea}.es5 .es-map{grid-template-columns:1fr}.es5 .es-cards{grid-template-columns:repeat(2,1fr)}.es5 .es-f{margin-left:0}.es5 .es-fg{grid-template-columns:1fr}}
`;
  document.head.appendChild(s);
}
/* ---- reservas: persistência, expiração ---- */
function esLoad(){
  if (!W || W.resHist) return;
  let all = {}; try { all = JSON.parse(localStorage.getItem(ES_KEY) || '{}') || {}; } catch (e) { all = {}; }
  W.resHist = (all[esKey()] || []).filter(h => h && Array.isArray(h.partes));
  W.resHist.forEach(h => { if (h.status !== 'ativa') return; h.partes.forEach(p => { const it = itens()[p.i], a = it && it.alloc && it.alloc[p.j];
    if (a && a.local === p.local && (a.res || 0) + p.kg <= a.kg + 0.01) a.res = r2((a.res || 0) + p.kg); else p.skip = true; }); });
}
function esSalva(){ try { const all = JSON.parse(localStorage.getItem(ES_KEY) || '{}') || {}; all[esKey()] = W.resHist; localStorage.setItem(ES_KEY, JSON.stringify(all)); } catch (e) { /* sem armazenamento disponível */ } }
function esLimpa(k){ try { const all = JSON.parse(localStorage.getItem(ES_KEY) || '{}') || {}; delete all[k]; localStorage.setItem(ES_KEY, JSON.stringify(all)); } catch (e) { /* ignora */ } }
function esLibera(h, novo){
  h.partes.forEach(p => { if (p.skip) return; const it = itens()[p.i], a = it && it.alloc && it.alloc[p.j]; if (a && a.local === p.local) a.res = Math.max(0, r2((a.res || 0) - p.kg)); });
  h.status = novo; h.fim = new Date().toISOString();
}
function esExpira(){
  if (!W || !W.resHist) return false; let ch = false;
  W.resHist.forEach(h => { if (h.status === 'ativa' && h.exp && h.exp < today()) { esLibera(h, 'expirada'); ch = true; } });
  if (ch) esSalva(); return ch;
}
/* ---- linhas e filtros ---- */
function esRows(){
  const out = [];
  itens().forEach((it, i) => { const op = itemOp(it), p = itemProd(it);
    if (op.estoque !== 'ENTRA' || !p || !p.grao || !it.alloc) return;
    it.alloc.forEach((a, j) => { const s = DB.silos.find(x => x.id === a.local); if (!s) return;
      const fis = localUso(s.id, null).kg, cap = s.capKg || 1, pc = fis / cap * 100, res = a.res || 0;
      out.push({ k: i + ':' + j, i, j, it, a, p, s, kg: a.kg, sc: a.kg / 60, res, disp: a.kg - res, pc, livre: cap - fis, livreLiq: Math.max(0, cap - fis - res), cap, fx: pc > 90 ? 'c' : pc > 70 ? 'a' : 's' }); });
  });
  return out;
}
const esUi = () => { if (!W.ui) W.ui = { v: 't', q: '', prod: '', res: '', fx: '', pg: 1, sel: null, det: null, rv: null }; return W.ui; };
function esItemRows(){
  const g = {}; esRows().forEach(r => { (g[r.i] = g[r.i] || []).push(r); });
  const ord = { s: 0, a: 1, c: 2 };
  return Object.keys(g).map(Number).sort((a, b) => a - b).map(i => { const rs = g[i], f = rs[0]; if (rs.length === 1) return Object.assign({ rows: rs }, f);
    const w = rs.reduce((m, r) => (ord[r.fx] > ord[m.fx] ? r : m), rs[0]), res = rs.reduce((a, r) => a + r.res, 0), kg = rs.reduce((a, r) => a + r.kg, 0);
    return Object.assign({}, f, { rows: rs, s: { id: f.s.id, nome: rs.map(r => r.s.nome).join(' + ') }, kg, sc: kg / 60, res, disp: kg - res, pc: w.pc, livre: Math.min.apply(null, rs.map(r => r.livre)), livreLiq: Math.min.apply(null, rs.map(r => r.livreLiq)), cap: w.cap, fx: w.fx }); });
}
function esFilt(rows){
  const u = esUi(), q = norm(u.q || '');
  return rows.filter(r => {
    if (q && !norm(esPn(r.p) + ' ' + r.s.nome + ' ' + (r.i + 1) + ' ' + esFull(r.p)).includes(q)) return false;
    if (u.prod && esPn(r.p) !== u.prod) return false;
    if (u.res === 'com' && !(r.res > 0.5)) return false;
    if (u.res === 'parcial' && !(r.res > 0.5 && r.res < r.kg - 0.5)) return false;
    if (u.res === 'total' && !(r.res >= r.kg - 0.5)) return false;
    if (u.res === 'sem' && r.res > 0.5) return false;
    if (u.fx === 'al' ? r.fx === 's' : (u.fx && r.fx !== u.fx)) return false;
    return true;
  });
}
const esAtivo = () => { const u = esUi(); return !!(u.q || u.prod || u.res || u.fx); };
function esSet(k, v){ const u = esUi(); u[k] = v; if (k !== 'pg' && k !== 'sel') u.pg = 1; esRefresh(k === 'q'); }
function esLimparF(){ const u = esUi(); u.q = ''; u.prod = ''; u.res = ''; u.fx = ''; u.pg = 1; esRefresh(); }
function esRefresh(foco){
  render();
  if (foco) { const e = document.getElementById('es_q'); if (e) { e.focus(); const n = e.value.length; try { e.setSelectionRange(n, n); } catch (x) { /* ignora */ } } }
}
function esConfirmar(){ const u = esUi(); if (u.conf) { u.conf = null; } else { const d = new Date(); u.conf = d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); toast('Conferência do estoque confirmada.', 'ok'); esRefresh(); if (typeof cfEstFechar === 'function') cfEstFechar(); return; } esRefresh(); }
function esKpi(t){ const u = esUi(); if (t === 'all') { esLimparF(); return; } if (t === 'res') u.res = u.res === 'com' ? '' : 'com'; if (t === 'a') u.fx = u.fx === 'a' ? '' : 'a'; if (t === 'c') u.fx = u.fx === 'c' ? '' : 'c'; u.pg = 1; esRefresh(); }
function esView(v){ esUi().v = v; esRefresh(); }
/* ---- tela ---- */
function esDistHTML(i){
  const it = itens()[i], silos = DB.silos.filter(s => s.tipo === 'SILO'), er = errAlloc(it), dist = it.alloc.reduce((a, r) => a + r.kg, 0);
  const rows = it.alloc.map((a, j) => `<div class="es-ar"><select onchange="esAl(${i},${j},'local',this.value)">${silos.map(t => `<option value="${t.id}" ${t.id === a.local ? 'selected' : ''}>${esc(t.nome)}</option>`).join('')}</select><input value="${a.kg}" onchange="esAl(${i},${j},'kg',this.value)"><button class="es-b sm" title="Remover silo" onclick="esDel(${i},${j})">✕</button></div>`).join('');
  return `<div class="es-sec"><div class="es-ln"><b>Distribuição do item</b><span class="mt">Distribuído ${kgf(dist)} de ${kgf(it.kg)}</span></div>${rows}<button class="es-b sm" onclick="esAdd(${i})">+ Dividir em outro silo</button>` +
    (er.length ? `<div class="es-err">${esc(er[0])} <button class="es-b sm" onclick="relEstoque()">Ver relatório detalhado</button></div>` + (/excede a capacidade/.test(er[0]) ? exSugHTML(i).replace('aplicaSug(', 'esSug(') : '') : '') + '</div>';
}
function esRefDet(){ if (W && W.ui && W.ui.det != null && document.querySelector('.ov')) esDet(W.ui.det); }
function esAl(i, j, k, v){ setAl(i, j, k, v); if (!(k === 'local' && v === 'S7' && isSoja(itemProd(itens()[i])))) esRefDet(); }
function esAdd(i){ addAl(i); esRefDet(); }
function esDel(i, j){ delAl(i, j); esRefDet(); }
function esSug(i){ aplicaSug(i); esRefDet(); }
function esPanel(r, modal){
  const it = r.it, er = errAlloc(it), ok = !er.length && Math.abs(it.kg - it.alloc.reduce((a, x) => a + x.kg, 0)) <= 0.5;
  const fl = r.fx === 'c' ? 'Crítico' : r.fx === 'a' ? 'Atenção' : 'Seguro', cl = r.fx === 'c' ? 'c' : r.fx === 'a' ? 'a' : 's';
  const lst = esFilt(esItemRows()), idx = lst.findIndex(x => x.k === r.k);
  const bs = 'font-size:13px;font-weight:600;padding:6px 12px;min-width:92px;white-space:nowrap';
  const nav = lst.length > 1 ? `<span style="display:flex;align-items:center;gap:6px"><button class="es-b" style="${bs}" title="Item anterior" ${idx <= 0 ? 'disabled' : ''} onclick="esNav('${r.k}',-1,${modal ? 1 : 0})">← Anterior</button><button class="es-b" style="${bs}" title="Próximo item" ${idx >= lst.length - 1 ? 'disabled' : ''} onclick="esNav('${r.k}',1,${modal ? 1 : 0})">Próximo →</button></span>` : '<span></span>';
  return `<div class="es-ph"><span>Item ${String(r.i + 1).padStart(2, '0')}</span>${nav}</div><h3>${esc(esFull(r.p))}</h3><div class="mt">Saca de 60 kg · ${ok ? 'Item válido' : 'Item com pendência'}</div>` +
    `<div class="es-nfb"><div>Número da nota fiscal<b>${esNF()}</b></div><div>Data de recebimento<b>${fdate(today())}</b></div></div>` +
    `<div class="es-ln"><span>Quantidade (NF-e)</span><b>${nq(it.qtd)} ${esc(it.un)}</b></div><div class="es-ln"><span>Peso (kg) da NF-e</span><b>${kgf(it.kg)}</b></div><div class="es-ln"><span>Total de sacas</span><b>${nq(it.kg / 60, 1)} sc</b></div>${Math.abs(r.kg - it.kg) > 0.5 ? `<div class="es-ln"><span>Neste silo</span><b>${kgf(r.kg)}</b></div>` : ''}<div class="es-ln"><span>Peso reservado</span><b>${kgf(r.res)}</b></div><div class="es-ln"><span>Peso sem reserva</span><b>${kgf(r.disp)}</b></div>` +
    `<button class="es-pri" style="width:100%;margin:10px 0" onclick="esReservar('${r.k}')">Reservar produto</button>` +
    (r.rows || [r]).map(q => { const fl2 = q.fx === 'c' ? 'Crítico' : q.fx === 'a' ? 'Atenção' : 'Seguro', cl2 = q.fx === 'c' ? 'c' : q.fx === 'a' ? 'a' : 's';
      return `<div class="es-ph" style="border-top:1px solid #e7eeea;padding-top:10px"><span style="font-size:15px">${esc(q.s.nome)}</span><span class="es-tg tg-${cl2}">${fl2}</span></div>` +
    `<div class="es-sb ${cl2}"><b class="${q.fx === 'c' ? 'r' : q.fx === 'a' ? 'a' : 'g'}">${nf(q.pc, 0)}% ocupado</b><span class="es-ob"><i class="${q.fx === 'c' ? 'br' : q.fx === 'a' ? 'ba' : 'bg'}" style="width:${Math.min(100, q.pc)}%"></i></span><div class="mt">Espaço restante <b>${kgf(q.livre)}</b>${(r.rows || []).length > 1 ? ' · Neste silo <b>' + kgf(q.kg) + '</b>' : ''}</div></div>` +
    `<div class="es-ln"><span>Capacidade total</span><b>${kgf(q.cap)}</b></div>`; }).join('') + `<div class="es-note">A reserva não altera o estoque físico nem a ocupação do silo.</div>` + esDistHTML(r.i);
}
function esNav(k, d, modal){ const lst = esFilt(esItemRows()), idx = lst.findIndex(x => x.k === k), n = lst[idx + d]; if (!n) return; esUi().sel = n.k; if (modal) { esUi().det = n.k; render(); esDet(n.k); } else render(); }
function esDet(k){ const r = esItemRows().find(x => x.k === k); if (!r) { closeModal(); esUi().det = null; return; } esUi().det = k; esUi().sel = k;
  modal(`<div class="es5 es5m"><div style="display:flex;justify-content:flex-end;margin-bottom:6px"><button class="es-b" aria-label="Fechar janela" title="Fechar" onclick="esFecharDet()" style="width:34px;height:34px;padding:0;border-radius:50%;font-size:20px;line-height:1">&times;</button></div>${esPanel(r, true)}</div>`); const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(470px,100%)'; }
function esFecharDet(){ esUi().det = null; closeModal(); render(); }
function esFaixaTg(fx){ return fx === 'c' ? '<span class="es-tg tg-c">Crítico</span>' : fx === 'a' ? '<span class="es-tg tg-a">Atenção</span>' : '<span class="es-tg tg-s">Seguro</span>'; }
function esFaixaTx(fx){ return fx === 'c' ? 'r' : fx === 'a' ? 'a' : 'g'; }
function esFaixaBg(fx){ return fx === 'c' ? 'br' : fx === 'a' ? 'ba' : 'bg'; }
function stEstoque(){
  esCss(); esLoad(); esExpira();
  const u = esUi(), all = esItemRows(), lst = esFilt(all);
  const grIt = [...new Set(all.map(r => r.it))], nIt = grIt.length, tot = grIt.reduce((a, it) => a + it.kg, 0), totRes = all.reduce((a, r) => a + r.res, 0), nRes = new Set(all.filter(r => r.res > 0.5).map(r => r.i)).size;
  const nA = all.filter(r => r.fx === 'a').length, nC = all.filter(r => r.fx === 'c').length;
  const pn = [...new Set(all.map(r => esPn(r.p)))].sort();
  const alm = itens().filter(it => itemOp(it).estoque === 'ENTRA' && !itemProd(it).grao).length, semMov = itens().filter(it => itemOp(it).estoque !== 'ENTRA').length;
  const pend = itens().filter(it => itemOp(it).estoque === 'ENTRA' && itemProd(it).grao && errAlloc(it).length);
  const pgs = Math.max(1, Math.ceil(lst.length / ES_PG)); if (u.pg > pgs) u.pg = pgs; if (u.pg < 1) u.pg = 1;
  if (!lst.some(r => r.k === u.sel)) u.sel = lst.length ? lst[0].k : null;
  const sel = lst.find(r => r.k === u.sel);
  const kpi = `<div class="es-k"><div onclick="esKpi('all')"><small>Itens da NF-e</small><b>${nIt}</b></div><div onclick="esKpi('all')"><small>Peso recebido</small><b>${kgf(tot)}</b></div><div onclick="esKpi('all')"><small>Sacas de 60 kg</small><b>${nq(tot / 60, 1)}</b></div>` +
    `<div class="bl ${u.res === 'com' ? 'on' : ''}" onclick="esKpi('res')"><small>Reservado na NF-e</small><b>${kgf(totRes)}</b><small>${nRes} itens de ${nIt}</small></div>` +
    `<div class="am ${u.fx === 'a' ? 'on' : ''}" onclick="esKpi('a')"><small>Itens em silos com ocupação elevada</small><b>${nA}</b></div><div class="rd ${u.fx === 'c' ? 'on' : ''}" onclick="esKpi('c')"><small>Itens em silos com ocupação crítica</small><b>${nC}</b></div></div>`;
  const bar = `<div class="es-bar"><div class="es-tabs"><button class="${u.v === 't' ? 'on' : ''}" onclick="esView('t')">1. Tabela compacta</button><button class="${u.v === 'm' ? 'on' : ''}" onclick="esView('m')">2. Mapa de itens</button></div>` +
    `<div class="es-f"><input id="es_q" placeholder="Buscar produto, silo ou item" value="${esc(u.q)}" oninput="esSet('q',this.value)"><select onchange="esSet('prod',this.value)"><option value="">Produtos</option>${pn.map(x => `<option ${u.prod === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` +
    `<select onchange="esSet('res',this.value)">${[['', 'Reserva: todas'], ['com', 'Com reserva'], ['parcial', 'Reserva parcial'], ['total', '100% reservado'], ['sem', 'Sem reserva']].map(o => `<option value="${o[0]}" ${u.res === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>` +
    `<select onchange="esSet('fx',this.value)">${[['', 'Todas as faixas'], ['s', 'Seguro'], ['a', 'Atenção'], ['c', 'Crítico'], ['al', 'Somente alertas']].map(o => `<option value="${o[0]}" ${u.fx === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><button class="es-b" onclick="esLimparF()">Limpar</button></div></div>`;
  const sRes = lst.reduce((a, r) => a + r.res, 0), sDisp = lst.reduce((a, r) => a + r.disp, 0);
  const sum = `<div class="es-sum">${new Set(lst.map(r => r.i)).size} itens na seleção &nbsp; Reservado <b>${kgf(sRes)}</b> &nbsp; Disponível <b>${kgf(sDisp)}</b></div>`;
  let corpo;
  if (!lst.length) corpo = `<div class="es-tw"><div style="padding:26px;text-align:center;color:#6b7f77">Nenhum item encontrado com os filtros atuais.</div></div>`;
  else if (u.v === 't') {
    const pag = lst.slice((u.pg - 1) * ES_PG, u.pg * ES_PG);
    corpo = `<div class="es-tw"><table><thead><tr><th>Item</th><th>Produto</th><th>Silo</th><th class="n">Quantidade (NF-e)</th><th class="n">Peso (kg)</th><th class="n">Reservado (kg)</th><th class="n">Disponível (kg)</th><th>Ocupação</th><th class="n" title="Espaço livre no silo menos a quantidade reservada">Espaço no silo</th><th>Faixa</th></tr></thead><tbody>` +
      pag.map(r => `<tr style="cursor:pointer" title="Clique para ver os detalhes do item" onclick="esDet('${r.k}')"><td>${String(r.i + 1).padStart(2, '0')}</td><td><b>${esc(esPn(r.p))}</b></td><td>${esc(r.s.nome.replace(/Silo\s*/gi, ''))}</td><td class="n"><b>${nq(r.it.qtd)} ${esc(r.it.un)}</b></td><td class="n"><b>${esN(r.it.kg)}</b></td><td class="n">${r.res > 0.5 ? `<span class="es-rs" onclick="esDet('${r.k}')">${esN(r.res)} ›</span>` : 0}</td><td class="n">${esN(r.disp)}</td>` +
        `<td><span class="es-ob"><i class="${esFaixaBg(r.fx)}" style="width:${Math.min(100, r.pc)}%"></i></span> <b class="${esFaixaTx(r.fx)}">${nf(r.pc, 0)}%</b></td><td class="n">${kgf(r.livreLiq)}</td><td>${esFaixaTg(r.fx)}</td></tr>`).join('') +
      `</tbody></table><div class="es-ft"><span>Exibindo ${(u.pg - 1) * ES_PG + 1}–${Math.min(lst.length, u.pg * ES_PG)} de ${lst.length} itens · Totais da nota no topo</span></div></div>`;
  } else {
    corpo = `<div class="es-map"><div class="es-cards">` + lst.map(r => `<div class="es-c ${r.fx === 'a' ? 'fa' : r.fx === 'c' ? 'fc' : ''} ${r.k === u.sel ? 'sel' : ''}" onclick="esSet('sel','${r.k}')"><div class="l1">${esc(esPn(r.p))}<span>#${String(r.i + 1).padStart(2, '0')}</span></div><div>${esc(r.s.nome)} · ${esN(r.kg)} kg${Math.abs(r.kg - r.it.kg) > 0.5 ? ' (de ' + esN(r.it.kg) + ' kg)' : ''}</div>` +
      `<div class="l3"><u>Res. ${esN(r.res)} kg</u><span>Disp. ${esN(r.disp)} kg</span></div><div class="l4"><span class="es-ob"><i class="${esFaixaBg(r.fx)}" style="width:${Math.min(100, r.pc)}%"></i></span><b class="${esFaixaTx(r.fx)}">${nf(r.pc, 0)}%</b></div></div>`).join('') +
      `</div><div class="es-p">${sel ? esPanel(sel, false) : ''}</div></div>`;
  }
  const lg = `<div class="es-lg"><span><i class="bg"></i>Seguro até 70%</span><span><i class="ba"></i>Atenção acima de 70% até 90%</span><span><i class="br"></i>Crítico acima de 90%</span><span>Ocupação após a entrada · Sacas de 60 kg</span></div>`;
  const aviso = pend.length ? `<div class="es-err">Pendência na distribuição: item ${itens().indexOf(pend[0]) + 1} — ${esc(errAlloc(pend[0])[0])} <button class="es-b sm" onclick="relEstoque()">Ver relatório detalhado</button> ${u.v === 't' ? '<button class="es-b sm" onclick="esView(\'m\');esSet(\'sel\',\'' + itens().indexOf(pend[0]) + ':0\')">Corrigir distribuição</button>' : ''}</div>` : '';
  const extra = (alm || semMov) ? `<div class="es-note">${alm ? alm + ' item(ns) vão para o Almoxarifado (automático). ' : ''}${semMov ? semMov + ' item(ns) com operação que não movimenta estoque.' : ''}</div>` : '';
  return `<div class="es5"><div class="es5-pg"><div class="es-h"><div class="es-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l9-5 9 5v12"/><path d="M8 21v-7h8v7M8 17h8"/></svg></div>` +
    `<div class="es-t"><h1>Estoque</h1><div>NF-e de entrada &nbsp;/&nbsp; <b>Distribuição nos silos</b></div></div></div>` +
    kpi + aviso + bar + sum + corpo + lg + extra +
    `<div class="es-conf ${u.conf ? 'ok' : ''}"><div class="tx"><b>${u.conf ? 'Conferência confirmada' : 'Confirmar a conferência do estoque'}</b><span>${u.conf ? 'Distribuição nos silos conferida em ' + u.conf + '.' : `Confirme que a distribuição de ${nIt} item(ns) (${kgf(tot)}) nos silos foi conferida.`}</span></div>` +
    (u.conf ? `<span class="es-ok-b">✓ Confirmado</span><button class="es-b" onclick="esConfirmar()">Desfazer</button>` : `<button class="es-pri" onclick="esConfirmar()"${pend.length ? ' disabled title="Resolva a pendência na distribuição antes de confirmar"' : ''}>Confirmar</button>`) + `</div></div></div>`;
}
/* ---- reservar ---- */
function esReservar(k, tab){
  const all = esRows(); const rv = { tab: tab || 'p', k: k || '', qty: '', un: 'kg', cli: '', mot: '', exp: '' };
  if (!rv.k) { const d = all.find(r => r.disp > 0.5); rv.k = d ? d.k : ''; }
  if (tab === 't') rv.tab = 't'; esUi().rv = rv; esRvDraw();
}
function esRvSel(){ const rv = esUi().rv; return esRows().find(r => r.k === rv.k) || null; }
function esRvCalc(){
  const rv = esUi().rv, all = esRows(); let parts = [], msg = '', falt = [];
  if (rv.tab === 't') { parts = esFilt(all).filter(r => r.disp > 0.5).map(r => ({ r, kg: r2(r.disp) })); if (!parts.length) msg = 'Não há saldo disponível para reservar.'; }
  else { const r = all.find(x => x.k === rv.k); const q = numIn(rv.qty), kg = r2(rv.un === 'sc' ? q * 60 : q);
    if (!r) msg = 'Selecione um item com saldo disponível.'; else if (!(q > 0)) falt.push('quantidade'); else if (kg > r.disp + 0.001) msg = 'Quantidade acima do disponível (' + kgf(r.disp) + ').'; else parts = [{ r, kg }]; }
  if (!String(rv.mot || '').trim()) falt.push('motivo'); if (!rv.exp) falt.push('data de expiração'); else if (rv.exp < today()) msg = msg || 'A data de expiração não pode estar no passado.';
  if (falt.length) msg = 'Preencha os campos obrigatórios (' + falt.join(', ') + ').';
  const kgT = parts.reduce((a, p) => a + p.kg, 0);
  return { ok: !msg && parts.length > 0, msg, parts, kgT };
}
function esRvUpd(){ const c = esRvCalc(), m = document.getElementById('es_msg'), b = document.getElementById('es_conf'), s = document.getElementById('es_saldo'); if (m) m.textContent = c.msg || (esUi().rv.tab === 't' ? c.parts.length + ' itens · Reservar ' + kgf(c.kgT) : 'Saldo do item após reserva ' + kgf(Math.max(0, (esRvSel() ? esRvSel().disp : 0) - c.kgT))); if (b) { b.disabled = !c.ok; b.textContent = 'Confirmar reserva de ' + kgf(c.kgT); } if (s) s.textContent = ''; }
function esRvSet(k, v){ const rv = esUi().rv; rv[k] = v; if (k === 'k') { rv.qty = ''; esRvDraw(); return; } esRvUpd(); }
function esRvTab(t){ const rv = esUi().rv; rv.tab = t; esRvDraw(); }
function esRvDraw(){
  const rv = esUi().rv, all = esRows(), tot = all.reduce((a, r) => a + r.kg, 0), res = all.reduce((a, r) => a + r.res, 0), nfl = esAtivo();
  const dispo = all.filter(r => r.disp > 0.5), sel = all.find(r => r.k === rv.k);
  const tabela = rv.tab === 't' ? `<div class="mt" style="font-size:12px;color:#6b7f77">Todo o saldo disponível da nota será reservado. Reservas existentes serão mantidas.</div><div style="max-height:190px;overflow:auto;border:1px solid #dfe7e3;border-radius:8px;margin-top:6px"><table><thead><tr><th>Item / Silo</th><th class="n">Disponível (kg)</th><th class="n">Reservar</th><th class="n">Unidade</th></tr></thead><tbody>` +
      esFilt(all).filter(r => r.disp > 0.5).map(r => `<tr><td><b>${String(r.i + 1).padStart(2, '0')} · ${esc(esPn(r.p))}</b> ${esc(r.s.nome)}</td><td class="n">${esN(r.disp)}</td><td class="n">${esN(r.disp)}</td><td class="n">kg</td></tr>`).join('') + `</tbody></table></div>`
    : `<div style="font-size:12px;color:#6b7f77">Escolha um item e informe a quantidade em kg ou sacas inteiras de 60 kg.</div><label style="display:block;margin-top:8px;font-size:12px;color:#4a6358">Item da NF-e *<select class="es-in" style="width:100%;margin-top:3px" onchange="esRvSet('k',this.value)">${DB.silos.filter(x => x.tipo === 'SILO').map(sl => { const rs = all.filter(r => r.s.id === sl.id); if (!rs.length) return `<option disabled>${esc(sl.nome)} · sem item da NF-e neste silo</option>`; return rs.map(r => `<option value="${r.k}" ${r.disp > 0.5 ? '' : 'disabled'} ${r.k === rv.k ? 'selected' : ''}>${esc(sl.nome)} · Item ${String(r.i + 1).padStart(2, '0')} · ${esc(esPn(r.p))} · ${r.disp > 0.5 ? esN(r.disp) + ' kg disponíveis' : 'sem saldo disponível'}</option>`).join(''); }).join('')}</select></label>` +
      (sel ? `<div style="border:1px solid #dfe7e3;border-radius:8px;margin-top:8px"><table><thead><tr><th>Item / Silo</th><th class="n">Disponível (kg)</th><th class="n">Reservar</th><th class="n">Unidade</th></tr></thead><tbody><tr><td><b>${String(sel.i + 1).padStart(2, '0')} · ${esc(esPn(sel.p))}</b> ${esc(sel.s.nome)}</td><td class="n">${esN(sel.disp)}</td><td class="n"><input class="es-in" style="width:96px;text-align:right" value="${esc(rv.qty)}" oninput="esRvSet('qty',this.value)"></td><td class="n"><select class="es-in" onchange="esRvSet('un',this.value)"><option value="kg" ${rv.un === 'kg' ? 'selected' : ''}>kg</option><option value="sc" ${rv.un === 'sc' ? 'selected' : ''}>sc</option></select></td></tr></tbody></table></div>` : '');
  const hist = (W.resHist || []).map(h => `<div class="es-hi"><div><b>${esc(h.cli || 'Reserva')}</b><br>Usuário: ${esc(h.usuario)}<br>${esN(h.kg)} kg · ${h.status === 'ativa' ? 'Ativa' : h.status === 'cancelada' ? 'Cancelada' : 'Expirada'} · ${h.exp ? 'Até ' + fdate(h.exp) : 'Sem prazo definido'}<br>${h.partes.map(p => '#' + String(p.i + 1).padStart(2, '0') + ' ' + esc(p.prod) + ' ' + esN(p.kg) + ' kg').join(' · ')}<br>Motivo: ${esc(h.mot)}</div>${h.status === 'ativa' ? `<button class="es-x" onclick="esCancelar('${h.id}')">Cancelar reserva</button>` : ''}</div>`).join('') || '<div class="es-hi">Nenhuma reserva registrada nesta NF-e.</div>';
  modal(`<div class="es5 es5m"><div style="display:flex;justify-content:space-between;align-items:start"><div><h2>Reserva da NF-e</h2><div style="font-size:12px;color:#6b7f77">NF-e ${esNF()} · Recebimento em ${fdate(today())} · ${all.length} itens · ${nfl ? 'Filtros ativos' : 'Sem filtros'}</div></div><button class="es-b sm" onclick="closeModal()">×</button></div>` +
    `<div class="es-m3" style="margin-top:10px"><div>Recebido na NF<b>${kgf(tot)}</b></div><div>Reservado<b>${kgf(res)}</b></div><div>Disponível<b style="color:#1d7a4a">${kgf(tot - res)}</b></div></div>` +
    `<div class="es-seg"><button class="${rv.tab === 't' ? 'on' : ''}" onclick="esRvTab('t')">Reservar NF total</button><button class="${rv.tab === 'p' ? 'on' : ''}" onclick="esRvTab('p')">Reservar NF parcial</button></div>${tabela}` +
    `<div class="es-fg"><label>Cliente ou pedido (opcional)<input placeholder="Ex. Pedido 142" value="${esc(rv.cli)}" oninput="esRvSet('cli',this.value)"></label><label>Motivo da reserva *<input placeholder="Ex. Venda contratada" value="${esc(rv.mot)}" oninput="esRvSet('mot',this.value)"></label><label>Data de expiração da reserva *<input type="date" min="${today()}" value="${esc(rv.exp)}" oninput="esRvSet('exp',this.value)" onchange="esRvSet('exp',this.value)"></label></div>` +
    `<div style="font-size:12px;color:#6b7f77">Válida até o fim do dia escolhido, no horário de Brasília.</div><div id="es_msg" style="font-size:12px;margin:8px 0;color:#4a6358"></div><button id="es_conf" class="es-pri" style="width:100%;padding:11px" onclick="esConfirma()">Confirmar reserva</button>` +
    `<div class="es-ph" style="margin-top:14px;font-size:14px"><span>Histórico de reservas da NF-e</span><span style="font-size:12px;font-weight:400;color:#6b7f77">${(W.resHist || []).filter(h => h.status === 'ativa').length} ativas</span></div><div class="es-hist">${hist}</div></div>`);
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(640px,100%)'; esRvUpd();
}
function esConfirma(){ const c = esRvCalc(); if (!c.ok) { toast(c.msg || 'Preencha os campos obrigatórios.', 'err'); return; } esAuth(c); }
function esAuth(c){
  document.querySelectorAll('.es-auth').forEach(x => x.remove());
  const o = document.createElement('div'); o.className = 'es-auth';
  o.innerHTML = `<div class="bx" role="dialog" aria-modal="true" aria-label="Autorizar reserva"><div class="hd"><span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span><div><h2>Autorizar reserva</h2><div class="sb">Confirmação com senha do usuário</div></div><button type="button" class="cl" aria-label="Fechar" title="Fechar" onclick="this.closest('.es-auth').remove()">&times;</button></div><div class="bd"><div class="sm2"><div><span>Tipo de reserva</span><b>${esUi().rv.tab === 't' ? 'NF total' : 'NF parcial'}</b></div><div><span>Peso a reservar</span><b>${kgf(c.kgT)}</b></div><div class="us"><span>Usuário autorizado</span><b>${ES_USER}</b></div></div><label for="es_pw">Senha (4 dígitos)</label><input id="es_pw" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="••••"><div class="hn">A reserva é confirmada ao digitar o 4º dígito, se a senha estiver correta.</div><div class="er" id="es_pwe"></div><div class="ac"><button type="button" style="background:#fff;border:1px solid #cfdad4;color:#123b2e;min-width:96px" onclick="this.closest('.es-auth').remove()">Voltar</button><button type="button" style="flex:1;background:#0b5b45;border:1px solid #0b5b45;color:#fff;font-weight:700" id="es_pwb">Autorizar reserva</button></div></div></div>`;
  document.body.appendChild(o);
  const inp = o.querySelector('#es_pw'), er = o.querySelector('#es_pwe');
  const tenta = () => { if (inp.value === ES_PASS) { o.remove(); esGrava(c); } else if (inp.value.length >= 4) { er.textContent = 'Senha incorreta. Tente novamente.'; inp.value = ''; } else er.textContent = ''; };
  inp.addEventListener('input', () => { if (inp.value.length >= 4) tenta(); else er.textContent = ''; });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { if (inp.value.length < 4) er.textContent = 'Digite os 4 dígitos da senha.'; else tenta(); } });
  o.querySelector('#es_pwb').onclick = () => { if (inp.value.length < 4) er.textContent = 'Digite os 4 dígitos da senha.'; else tenta(); };
  setTimeout(() => inp.focus(), 30);
}
function esGrava(c){
  const rv = esUi().rv, id = 'R' + Date.now().toString(36);
  const partes = c.parts.map(p => ({ i: p.r.i, j: p.r.j, local: p.r.s.id, kg: p.kg, prod: esPn(p.r.p), silo: p.r.s.nome }));
  partes.forEach(p => { const it = itens()[p.i], a = it.alloc[p.j]; a.res = r2((a.res || 0) + p.kg); it.resInfo = { pct: it.kg ? r2(it.alloc.reduce((x, y) => x + (y.res || 0), 0) / it.kg * 100) : 0, data: rv.exp, cli: '', obs: rv.mot }; });
  W.resHist.unshift({ id, tipo: rv.tab === 't' ? 'total' : 'parcial', kg: r2(c.kgT), cli: String(rv.cli || '').trim(), mot: String(rv.mot || '').trim(), exp: rv.exp, usuario: ES_USER, status: 'ativa', criado: new Date().toISOString(), partes });
  esSalva(); esUi().rv = null; closeModal(); render();
  esOk('Reserva confirmada: ' + kgf(c.kgT) + ' · autorizada por ' + ES_USER + '.');
}
function esOk(t){ document.querySelectorAll('.es-ok').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'es-ok'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 5000); }
function esCancelar(id){ const h = (W.resHist || []).find(x => x.id === id); if (!h || h.status !== 'ativa') return; esLibera(h, 'cancelada'); esSalva(); render(); esRvDraw(); toast('Reserva cancelada: ' + kgf(h.kg) + ' liberados.'); }
(function(){
  if (window._esInit) return; window._esInit = true;
  setInterval(() => { try { if (W && W.step === 4 && esExpira()) render(); } catch (e) { /* ignora */ } }, 60000);
  const f = finalizarEntradaReal;
  window.finalizarEntradaReal = function(){ const k = esKey(); const r = f.apply(this, arguments); if (W === null && k) esLimpa(k); return r; };
})();

function stEstoqueAnterior(){
  const its = itens(), gr = its.filter(it => itemOp(it).estoque === 'ENTRA' && itemProd(it).grao && it.alloc);
  const tChega = gr.reduce((a, it) => a + it.kg, 0), tDist = gr.reduce((a, it) => a + it.alloc.reduce((x, r) => x + r.kg, 0), 0), tRes = gr.reduce((a, it) => a + it.alloc.reduce((x, r) => x + r.res, 0), 0), falta = r2(tChega - tDist);
  const pD = tChega ? Math.min(100, tDist / tChega * 100) : 0, pR = tChega ? Math.min(100, tRes / tChega * 100) : 0, done = Math.abs(falta) < 0.5;
  const ring = (p, col) => '<svg width="46" height="46" viewBox="0 0 46 46" role="img" aria-label="' + nf(p, 0) + '%"><circle cx="23" cy="23" r="18" fill="none" stroke="var(--bd)" stroke-width="5"/><circle cx="23" cy="23" r="18" fill="none" stroke="' + col + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + (p / 100 * 113.1).toFixed(1) + ' 113.1" transform="rotate(-90 23 23)"/><text x="23" y="26.5" text-anchor="middle" font-size="10" font-weight="700" fill="var(--tx)">' + nf(p, 0) + '%</text></svg>';
  const k2 = (l, v, s, ic, p, tone) => '<div class="k2 ' + (tone || '') + '"><div class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ic + '</svg></div><div class="t"><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>' + ring(p, tone === 'er' ? 'var(--err)' : tone === 'pe' ? 'var(--warn)' : 'var(--ac)') + '</div>';
  const resumo = '<div class="grid g4" style="margin-bottom:14px">' + k2('Total a distribuir', kgf(tChega), scf(tChega), '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', 100) + k2('Distribuído', kgf(tDist), done ? 'concluído · ' + scf(tDist) : scf(tDist), '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', pD, done ? '' : (falta < 0 ? 'er' : 'pe')) + k2('Falta distribuir', kgf(Math.max(0, falta)), done ? 'tudo distribuído' : (falta < 0 ? 'excede em ' + kgf(-falta) : 'pendente · ' + scf(falta)), done ? '<path d="M5 12l5 5 9-10"/>' : '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', done ? 100 : Math.max(0, 100 - pD), done ? '' : (falta < 0 ? 'er' : 'pe')) + k2('Reservado p/ venda', kgf(tRes), scf(tRes) + ' · ' + nf(pR, 0) + '% da carga', '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', pR) + '</div>';
  const cards = its.map((it, i) => { const op = itemOp(it), p = itemProd(it);
    if (op.estoque !== 'ENTRA') return '<div class="ei2"><b>' + esc(p.nome) + '</b> — a operação ' + esc(op.codigo) + ' não movimenta estoque.</div>';
    if (!p.grao) return '<div class="ei2"><b>' + esc(p.nome) + '</b> · ' + nq(it.qtd) + ' ' + esc(it.un) + ' → <span class="tag">Almoxarifado (automático)</span></div>';
    const silos = DB.silos.filter(s => s.tipo === 'SILO'), er = errAlloc(it);
    const dist = it.alloc.reduce((a, r) => a + r.kg, 0), res = it.alloc.reduce((a, r) => a + r.res, 0), pI = it.kg ? dist / it.kg * 100 : 0, okI = !er.length && Math.abs(it.kg - dist) <= 0.5;
    const rows = it.alloc.map((a, j) => { const s = DB.silos.find(x => x.id === a.local), u = localUso(s.id, it), mine = it.alloc.filter(r => r.local === a.local).reduce((x, r) => x + r.kg, 0), base = u.kg + mine - a.kg, cap = s.capKg;
      const pA = Math.min(100, base / cap * 100), pB = Math.max(0, Math.min(100 - pA, a.kg / cap * 100)), tot = (base + a.kg) / cap * 100, over = tot > 100.01, full = !over && tot >= 99.5, smax = Math.max(a.kg, Math.min(cap - base, it.kg)), cid = 'sc' + i + '_' + j;
      const hA = 28 * pA / 100, hB = 28 * pB / 100;
      const icon = '<svg width="26" height="38" viewBox="0 0 24 36" aria-hidden="true"><clipPath id="' + cid + '"><path d="M4 8Q12 0 20 8V32H4z"/></clipPath><g clip-path="url(#' + cid + ')"><rect x="0" y="0" width="24" height="36" fill="var(--bd)"/><rect x="0" y="' + (32 - hA) + '" width="24" height="' + hA + '" fill="var(--mut)"/><rect x="0" y="' + (32 - hA - hB) + '" width="24" height="' + hB + '" fill="' + (over ? 'var(--err)' : 'var(--ac)') + '"/></g><path d="M4 8Q12 0 20 8V32H4z" fill="none" stroke="' + (over ? 'var(--err)' : full ? 'var(--warn)' : 'var(--mut)') + '" stroke-width="1.5"/></svg>';
      const sel = '<select style="min-width:190px;font-weight:400" onchange="setAl(' + i + ',' + j + ',\'local\',this.value)">' + silos.map(t => { const uu = localUsoReal(t.id), ok = s7ok(t.id, it) && (!uu.prods.size || (uu.prods.size === 1 && uu.prods.has(it.prodId))) && (!uu.fe.size || (uu.fe.size === 1 && uu.fe.has(!!op.fimEsp))); return '<option value="' + t.id + '" ' + (t.id === a.local ? 'selected' : '') + '>' + esc(t.nome) + (ok ? '' : ' ✕') + '</option>'; }).join('') + '</select>';
      return '<tr class="' + (over ? 'rw-e' : full ? 'rw-w' : '') + '"><td>' + sel + (over ? '<div><span class="tag e">Excede a capacidade</span></div>' : full ? '<div><span class="tag w">Silo cheio (100%)</span></div>' : '') + '</td><td class="n">' + nf(a.kg, 0) + '</td><td class="n">' + scf(a.kg) + '</td><td class="n">' + kgf(a.res) + '</td><td class="n">' + kgf(a.kg - a.res) + '</td><td>' + ocupRisco(tot, Math.max(0, cap - base - a.kg), s.nome, cap, base + a.kg) + '</td></tr>'; }).join('');
    const tag = okI ? '<span class="tag">Válido</span>' : '<span class="tag e">Com pendência</span>';
    return '<div class="ei2"><div class="row sp" style="margin-bottom:8px"><div><div class="row"><h4>' + esc(p.nome) + '</h4>' + tag + '</div><div class="sm mut">Chegaram ' + kgf(it.kg) + ' (' + scf(it.kg) + ')</div></div><div class="row"><button class="btn sm" onclick="addAl(' + i + ')">+ Dividir em outro silo</button><button class="btn sm" onclick="abrirReserva(' + i + ')">Detalhar reserva</button></div></div>' +
      '' +
      '<div class="sm mut" style="margin-bottom:6px">Faixas de referência: até 70% seguro · 70–90% atenção · acima de 90% crítico</div>' +
      '<div class="tw erp"><table class="erpt"><thead><tr><th>Silo</th><th class="n">Quantidade (kg)</th><th class="n">Sacas</th><th class="n">Reservado</th><th class="n">Livre</th><th>Ocupação do silo</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td>Total do item</td><td class="n">' + kgf(dist) + '</td><td class="n">' + scf(dist) + '</td><td class="n">' + kgf(res) + '</td><td class="n">' + kgf(dist - res) + '</td><td></td></tr></tfoot></table></div>' +
      (er.length ? '<div class="box e">' + esc(er[0]) + ' <button class="btn sm" onclick="relEstoque()">Ver relatório detalhado</button></div>' + (/excede a capacidade/.test(er[0]) ? exSugHTML(i) : '') : '') + '</div>'; }).join('');
  return '<div class="card"><h3>5. Local de estoque e reserva</h3><div class="sm mut">Para onde cada produto vai fisicamente. Cada silo guarda um único produto (80.000 kg). A parte reservada fica fisicamente no silo, mas não é oferecida na venda.</div></div>' + cards;
}
function stEstoqueV1(){
  const its = itens(), gr = its.filter(it => itemOp(it).estoque === 'ENTRA' && itemProd(it).grao && it.alloc);
  const tChega = gr.reduce((a, it) => a + it.kg, 0), tDist = gr.reduce((a, it) => a + it.alloc.reduce((x, r) => x + r.kg, 0), 0), tRes = gr.reduce((a, it) => a + it.alloc.reduce((x, r) => x + r.res, 0), 0), falta = r2(tChega - tDist);
  const kpi = (l, v, s, c) => '<div class="kpi"><div class="l">' + l + '</div><div class="v"' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</div><div class="s">' + s + '</div></div>';
  const resumo = '<div class="grid g4" style="margin-bottom:14px">' + kpi('Total a distribuir', kgf(tChega), scf(tChega)) + kpi('Distribuído', kgf(tDist), scf(tDist)) + kpi('Falta distribuir', kgf(Math.max(0, falta)), Math.abs(falta) < 0.5 ? 'tudo distribuído' : (falta < 0 ? 'excede em ' + kgf(-falta) : scf(falta)), Math.abs(falta) < 0.5 ? '' : 'var(--err)') + kpi('Reservado p/ venda', kgf(tRes), scf(tRes)) + '</div>';
  const cards = its.map((it, i) => { const op = itemOp(it), p = itemProd(it);
    if (op.estoque !== 'ENTRA') return '<div class="ei"><b>' + esc(p.nome) + '</b> — a operação ' + esc(op.codigo) + ' não movimenta estoque.</div>';
    if (!p.grao) return '<div class="ei"><b>' + esc(p.nome) + '</b> · ' + nq(it.qtd) + ' ' + esc(it.un) + ' → <span class="tag">Almoxarifado (automático)</span></div>';
    const silos = DB.silos.filter(s => s.tipo === 'SILO'), er = errAlloc(it);
    const dist = it.alloc.reduce((a, r) => a + r.kg, 0), res = it.alloc.reduce((a, r) => a + r.res, 0);
    const rows = it.alloc.map((a, j) => { const s = DB.silos.find(x => x.id === a.local), mine = it.alloc.filter(r => r.local === a.local).reduce((x, r) => x + r.kg, 0), pc = s && s.capKg ? (localUso(s.id, it).kg + mine) / s.capKg * 100 : 0;
      const sel = '<select style="min-width:190px;font-weight:400" onchange="setAl(' + i + ',' + j + ',\'local\',this.value)">' + silos.map(t => { const u = localUsoReal(t.id), ok = s7ok(t.id, it) && (!u.prods.size || (u.prods.size === 1 && u.prods.has(it.prodId))) && (!u.fe.size || (u.fe.size === 1 && u.fe.has(!!op.fimEsp))); return '<option value="' + t.id + '" ' + (t.id === a.local ? 'selected' : '') + '>' + esc(t.nome) + (ok ? '' : ' ✕') + '</option>'; }).join('') + '</select>';
      return '<tr><td>' + sel + '</td><td class="n"><input style="width:110px;text-align:right" value="' + a.kg + '" onchange="setAl(' + i + ',' + j + ',\'kg\',this.value)"></td><td class="n">' + scf(a.kg) + '</td><td class="n">' + kgf(a.res) + '</td><td class="n">' + kgf(a.kg - a.res) + '</td><td><div class="bar" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:' + Math.min(100, pc) + '%' + (pc > 100 ? ';background:var(--err)' : '') + '"></i></div> <span class="sm mut">' + nf(pc, 0) + '%</span></td><td class="c"><button class="btn sm dg" title="Remover linha" onclick="delAl(' + i + ',' + j + ')">✕</button></td></tr>'; }).join('');
    const tag = er.length || Math.abs(it.kg - dist) > 0.5 ? '<span class="tag e">Com pendência</span>' : '<span class="tag">Válido</span>';
    return '<div class="ei"><div class="row sp" style="margin-bottom:8px"><div class="row"><b>' + esc(p.nome) + '</b>' + tag + '<span class="sm mut">Chegaram ' + kgf(it.kg) + ' (' + scf(it.kg) + ')</span></div><div class="row"><button class="btn sm" onclick="addAl(' + i + ')">+ Dividir em outro silo</button><button class="btn sm pri" onclick="abrirReserva(' + i + ')">Detalhar reserva</button></div></div>' +
      '<div class="tw erp"><table class="erpt"><thead><tr><th>Silo</th><th class="n">Quantidade (kg)</th><th class="n">Sacas</th><th class="n">Reservado</th><th class="n">Livre</th><th>Ocupação do silo</th><th class="c"></th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td>Total do item</td><td class="n">' + kgf(dist) + '</td><td class="n">' + scf(dist) + '</td><td class="n">' + kgf(res) + '</td><td class="n">' + kgf(dist - res) + '</td><td></td><td></td></tr></tfoot></table></div>' +
      (er.length ? '<div class="box e">' + esc(er[0]) + ' <button class="btn sm" onclick="relEstoque()">Ver relatório detalhado</button></div>' + (/excede a capacidade/.test(er[0]) ? exSugHTML(i) : '') : '') + '</div>'; }).join('');
  return '<div class="card"><h3>5. Local de estoque e reserva</h3><div class="sm mut">Para onde cada produto vai fisicamente. Cada silo guarda um único produto (80.000 kg). A parte reservada fica fisicamente no silo, mas não é oferecida na venda.</div></div>' + resumo + '<div class="card">' + cards + '</div>';
}
function stEstoqueOld(){
  const cards = itens().map((it, i) => { const op = itemOp(it), p = itemProd(it);
    if (op.estoque !== 'ENTRA') return '<div class="ei"><b>' + esc(p.nome) + '</b> — a operação ' + esc(op.codigo) + ' não movimenta estoque.</div>';
    if (!p.grao) return '<div class="ei"><b>' + esc(p.nome) + '</b> · ' + nq(it.qtd) + ' ' + esc(it.un) + ' → <span class="tag">Almoxarifado (automático)</span></div>';
    const silos = DB.silos.filter(s => s.tipo === 'SILO'), er = errAlloc(it);
    const rows = it.alloc.map((a, j) => '<div class="alloc"><select style="width:' + ((DB.silos.find(x => x.id === a.local) || { nome: 'Silo 00' }).nome.length + 5) + 'ch;max-width:100%" onchange="setAl(' + i + ',' + j + ',\'local\',this.value)">' + silos.map(s => { const u = localUsoReal(s.id), pr = [...u.prods].map(x => prodById(x).nome.split(' (')[0]).join('+'), ok = s7ok(s.id, it) && (!u.prods.size || (u.prods.size === 1 && u.prods.has(it.prodId))) && (!u.fe.size || (u.fe.size === 1 && u.fe.has(!!op.fimEsp))); return '<option value="' + s.id + '" ' + (s.id === a.local ? 'selected' : '') + '>' + esc(s.nome) + (ok ? '' : ' ✕') + '</option>'; }).join('') + '</select><input style="width:50%" value="' + a.kg + '" onchange="setAl(' + i + ',' + j + ',\'kg\',this.value)"><button class="btn sm dg" onclick="delAl(' + i + ',' + j + ')">✕</button></div>').join('');
    const res = it.alloc.reduce((a, r) => a + r.res, 0);
    return '<div class="ei"><div class="row" style="gap:8px;margin-bottom:6px"><b>' + esc(p.nome) + '</b><button class="btn sm pri" onclick="abrirReserva(' + i + ')">Detalhar reserva</button><button class="btn sm" onclick="addAl(' + i + ')">+ Dividir em outro silo</button><span style="margin-left:auto">Chegaram <b>' + kgf(it.kg) + '</b> (' + scf(it.kg) + ')</span></div><div class="alloc h"><span class="h">Silo</span><span class="h">Quantidade (kg)</span><span></span></div>' + rows +
      '' +
      '' + (er.length ? '<div class="box e">' + esc(er[0]) + ' <button class="btn sm" onclick="relEstoque()">Ver relatório detalhado</button></div>' + (/excede a capacidade/.test(er[0]) ? exSugHTML(i) : '') : '') + '</div>'; }).join('');
  return '<div class="card"><h3>5. Local de estoque e reserva</h3><div class="sm mut">Para onde cada produto vai fisicamente. Cada silo guarda um único produto (80.000 kg). A parte reservada fica fisicamente no silo, mas não é oferecida na venda.</div></div><div class="card">' + cards + '</div>';
}

/* ---------- Lote (agora dentro da janela "Cadastrar produtos pendentes", etapa 3) ---------- */
function novoLote(){ return 'L' + new Date().getFullYear() + '-' + String(DB.seq.lote++).padStart(4, '0'); }
const stockIdx = () => itens().map((it, i) => i).filter(i => itemOp(itens()[i]).estoque === 'ENTRA');
function umidOk(it){ return it.umid !== undefined && it.umid !== null && String(it.umid).trim() !== '' && !isNaN(numIn(it.umid)); }
function umidErr(){ const k = itens().findIndex(i => { const p = itemProd(i); return p && p.grao && ehMilho(i) && !umidOk(i); }); return k >= 0 ? 'Informe a umidade do milho (item ' + (k + 1) + ').' : ''; }
function loteErr(){ const p = itens().findIndex(i => itemOp(i).estoque === 'ENTRA' && !i.lote); return p >= 0 ? 'Defina o lote do item ' + (p + 1) + '.' : ''; }
function garanteLote(){ const idx = stockIdx().filter(i => !itens()[i].lote); if (!idx.length) return; const c = (W.loteCode || '').trim() || novoLote(); W.loteCode = c; W.loteNotaOk = true; idx.forEach(i => { itens()[i].lote = c; }); }
function loteAplicar(){ const c = (W.loteCode || '').trim() || novoLote(); W.loteCode = c; W.loteNotaOk = true; itens().forEach(it => { it.lote = c; }); const e = document.getElementById('lcode'); if (e) e.value = c; itens().forEach((it, i) => { const q = document.getElementById('li_' + i); if (q) q.value = c; }); avisoLoteCad(c); }
function loteItem(i, v){ const it = itens()[i]; if (!it) return; v = String(v || '').trim(); it.lote = v; const q = document.getElementById('li_' + i); if (q) q.value = v; }
function loteItemGerar(i){ const c = novoLote(); loteItem(i, c); toast('Lote ' + c + ' definido para o item ' + (i + 1) + '.'); }
function avisoLoteCad(c){
  document.querySelectorAll('.ov2').forEach(x => x.remove());
  const o = document.createElement('div'); o.className = 'ov2'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;overflow:auto;padding:20px;z-index:70';
  o.innerHTML = '<div class="md sm" style="text-align:center"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Sucesso"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg><h3 style="margin:10px 0 6px">Lote Cadastrado !</h3><div class="sm mut">Lote ' + esc(c) + ' aplicado à nota inteira.</div><div class="mf" style="justify-content:center"><button class="btn pri" style="min-width:110px" onclick="this.closest(\'.ov2\').remove()">OK</button></div></div>';
  document.body.appendChild(o);
}
function ehMilho(it){ const p = itemProd(it), nc = digits(p ? p.ncm : it.ncm); return /^1005/.test(nc) || (!/^(1201|1007)/.test(nc) && /^MILHO/.test(norm(p ? p.nome : it.desc))); }
function classAplicar(){
  const temU = W.umid !== '' && String(W.umid).trim() !== '' && itens().some(ehMilho);
  itens().forEach(it => { if (W.safra) it.safra = W.safra; if (temU && ehMilho(it)) it.umid = numIn(W.umid); });
  render();
  if (!temU) { toast(W.umid !== '' && String(W.umid).trim() !== '' ? 'Esta NF não tem Milho: a umidade não foi aplicada.' : 'Safra aplicada a todos os itens.'); return; }
  document.querySelectorAll('.ov2').forEach(x => x.remove());
  const o = document.createElement('div'); o.className = 'ov2'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;overflow:auto;padding:20px;z-index:70';
  o.innerHTML = '<div class="md sm" style="text-align:center"><h3 style="margin:0 0 8px">% da Umidade inserida Somente ao Produto Milho !</h3><div class="mf" style="justify-content:center"><button class="btn pri" style="min-width:110px" onclick="this.closest(\'.ov2\').remove()">OK</button></div></div>';
  document.body.appendChild(o);
}
const grNome = id => ((DB.grupos.find(g => g.id === id)) || {}).nome || '';
function grResolve(v){ v = String(v || '').trim(); if (!v) return ''; const g = DB.grupos.find(x => x.id === v) || DB.grupos.find(x => norm(x.nome) === norm(v)); if (g) return g.id; const n = { id: uid('G'), nome: v }; DB.grupos.push(n); return n.id; }
function grField(id, selId, cls, ph){ return '<span style="position:relative;display:inline-block;flex:none"><input ' + (cls ? 'class="' + cls + '" ' : '') + 'id="' + id + '" autocomplete="off" value="' + esc(grNome(selId)) + '" placeholder="' + (ph == null ? 'Digite ou escolha' : ph) + '" style="min-width:150px;padding-right:26px" onfocus="this.select();grOpen(this,1)" onclick="grOpen(this,1)" oninput="grOpen(this)" onblur="setTimeout(grClose,180)"><button type="button" tabindex="-1" aria-label="Mostrar grupos" title="Mostrar grupos" onmousedown="event.preventDefault();const e=document.getElementById(\'' + id + '\');if(document.getElementById(\'grdd\')){grClose();}else{e.focus();grOpen(e,1);}" style="position:absolute;right:2px;top:2px;bottom:2px;width:22px;border:0;background:transparent;cursor:pointer;color:var(--mut);font-size:12px;padding:0">&#9662;</button></span>'; }
function grClose(){ const d = document.getElementById('grdd'); if (d) d.remove(); }
function grOpen(inp, todos){
  grClose(); const q = todos ? '' : norm(inp.value || ''), r = inp.getBoundingClientRect(), l = ['Grupo Milho', 'Grupo Soja', 'Grupo Sorgo'].map(n => DB.grupos.find(g => norm(g.nome) === norm(n))).filter(g => g && (!q || norm(g.nome).includes(q)));
  const d = document.createElement('div'); d.id = 'grdd'; d.style.cssText = 'position:fixed;z-index:200;left:' + r.left + 'px;top:' + (r.bottom + 2) + 'px;min-width:' + Math.max(r.width, 170) + 'px;max-height:200px;overflow:auto;background:var(--card);border:1px solid var(--bd);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:4px';
  d.innerHTML = l.map(g => '<div class="grdi" data-n="' + esc(g.nome) + '" style="padding:6px 10px;border-radius:6px;cursor:pointer;font-size:13px" onmouseover="this.style.background=\'var(--ac2)\'" onmouseout="this.style.background=\'\'" onmousedown="event.preventDefault();grPick(\'' + inp.id + '\',this.dataset.n)">' + esc(g.nome) + '</div>').join('') || '<div style="padding:6px 10px;font-size:12px;color:var(--mut)">Nenhum grupo encontrado. Ao confirmar, "' + esc(inp.value) + '" será criado.</div>';
  document.body.appendChild(d);
}
function grPick(id, n){ const e = document.getElementById(id); if (e) e.value = n; grClose(); }
const grOptsHTML = () => DB.grupos.map(g => '<option value="' + g.id + '">' + esc(g.nome) + '</option>').join('');
const defG = it => { const nc = digits(it.ncm), old = isGrainNcm(it.ncm) ? (/^1201/.test(nc) ? 'G2' : 'G1') : (/BAG|LONA|EMBAL/i.test(it.desc) ? 'G3' : 'G4'); const nm = /^1201/.test(nc) ? 'Grupo Soja' : /^1007/.test(nc) ? 'Grupo Sorgo' : isGrainNcm(it.ncm) ? 'Grupo Milho' : ''; const g = nm && DB.grupos.find(x => norm(x.nome) === norm(nm)); return g ? g.id : old; };
function garanteGrupos(){ let ch = false; ['Grupo Milho', 'Grupo Soja', 'Grupo Sorgo'].forEach(n => { if (!DB.grupos.some(x => norm(x.nome) === norm(n))) { DB.grupos.push({ id: uid('G'), nome: n }); ch = true; } }); if (ch) save(); }
function loteBlocoHTML(comGrupo, solo){
  garanteGrupos();
  return '<div class="card" style="margin-bottom:12px;padding:10px"><div class="row" style="flex-wrap:wrap;gap:8px"><b class="sm">Lote da nota</b>' + (solo ? '' : '<button class="btn pri sm" onclick="loteAplicar()">Aplicar lote à nota inteira</button>') + '</div>' +
    '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px"><span class="sm mut">Classificação (aplica a todos os itens):</span><input id="lsafra" value="' + esc(W.safra) + '" style="width:90px" oninput="W.safra=this.value" placeholder="Safra"><input id="lumid" value="' + (itens().some(ehMilho) ? esc(W.umid) : '') + '" style="width:90px" oninput="W.umid=this.value" placeholder="Umid. %"' + (itens().some(ehMilho) ? '' : ' disabled title="A NF não tem Milho: umidade bloqueada"') + '><button class="btn sm" onclick="classAplicar()">Aplicar</button><span class="sm mut">Umidade: somente itens de Milho (' + itens().filter(ehMilho).length + ').</span></div>' +
    '<div class="row" style="margin-top:10px"><b class="sm">Lote por item (individual)</b><span class="sm mut">Informe o lote de cada produto; o campo vazio recebe o lote da nota.</span></div>' +
    '<div class="tw" style="margin-top:6px"><table class="erpt"><thead><tr><th class="c">Item</th><th>Produto</th><th>Lote do item</th><th></th>' + (comGrupo ? '<th>Grupo</th>' : solo ? '<th>Grupo</th>' : '') + '</tr></thead><tbody>' +
    itens().map((it, i) => { const gSel = it.grupoSel || ''; return '<tr><td class="c">' + (i + 1) + '</td><td class="wr">' + esc(it.desc || '') + '</td><td><input id="li_' + i + '" value="' + esc(it.lote || '') + '" placeholder="código do lote" style="min-width:170px" onchange="loteItem(' + i + ',this.value)"></td><td><button class="btn sm" onclick="loteItemGerar(' + i + ')">Gerar</button></td>' + (solo ? '<td>' + grField('lg_' + i, gSel, '', '') + '</td>' : comGrupo ? '<td>' + (it.prodId ? esc(((DB.grupos.find(g => g.id === (prodById(it.prodId) || {}).grupoId)) || {}).nome || '—') : '<div style="display:flex;flex-wrap:nowrap;align-items:center;gap:6px;white-space:nowrap">' + grField('cpg_' + i, it.grupoSel || defG(it), 'cpgr') + (i === itens().findIndex(x => !x.prodId) ? '<button class="btn sm" type="button" id="cp_apl" style="flex:none" onclick="cpBulk()">Aplicar grupo</button>' : '') + '</div>') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' +
    '<div class="sm mut" style="margin-top:6px">Se nenhum lote for aplicado, o sistema gera um automaticamente ao avançar para a etapa final.</div></div>';
}
function loteConfirmar(){
  itens().forEach((it, i) => { const e = document.getElementById('lg_' + i); const gid = grResolve(e && e.value); if (!gid) return; if (it.prodId) { const p = prodById(it.prodId); if (p) p.grupoId = gid; } it.grupoSel = gid; }); save();
  const c = (W.loteCode || '').trim() || novoLote(); W.loteCode = c; W.loteNotaOk = true;
  const temU = W.umid !== '' && String(W.umid).trim() !== '';
  itens().forEach(it => { if (!it.lote) it.lote = c; if (W.safra) it.safra = W.safra; if (temU && ehMilho(it)) it.umid = numIn(W.umid); });
  closeModal();
  document.querySelectorAll('.ov2').forEach(x => x.remove());
  const o = document.createElement('div'); o.className = 'ov2'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;overflow:auto;padding:20px;z-index:70';
  o.innerHTML = '<div class="md sm" style="text-align:center"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Sucesso"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg><h3 style="margin:10px 0 6px">Lote e Safra Inseridos com Sucesso !</h3><div class="sm mut">Lote ' + esc(c) + ' · Safra ' + esc(W.safra || '') + '</div><div class="mf" style="justify-content:center"><button class="btn pri" style="min-width:110px" onclick="loteVoltar()">OK</button></div></div>';
  document.body.appendChild(o);
}
function loteVoltar(){ document.querySelectorAll('.ov2').forEach(x => x.remove()); closeModal(); W.step = 3; render(); }
function abrirLoteNota(){
  modal('<div style="margin-bottom:10px"><h3 style="margin:0">Lote da nota</h3><div class="sm mut">Lote, safra e umidade da NF-e</div></div>' + loteBlocoHTML(false, true) + '<div class="mf"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button><button class="btn pri" onclick="loteAplicar()">Aplicar lote à nota inteira</button><button class="btn pri" onclick="loteConfirmar()">Confirmar</button></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(792px,100%)';
}

/* ---------- Etapa 7: Finalizar ---------- */
function prepParc(){ if (W.parc) return; const v = nfeValores(W.nota), d = W.nota.dups.filter(x => x.venc && x.valor > 0); W.parc = d.length && cents(v.somaDups) === cents(v.vNF) ? d.map(x => ({ venc: x.venc, valor: x.valor })) : [{ venc: addDays(today(), 30), valor: v.vNF }]; }
const totNota = () => nfeValores(W.nota).financeiro; // total da NF-e (vNF): mesma origem para parcelas, financeiro e escrituração
function gerarParc(){ const r = parcelar(totNota(), numIn($('#pn').value), numIn($('#pd').value), today(), addDays); if (r.erro) { toast(r.erro, 'err'); return; } W.parc = r.parcelas; render(); }
function setParc(j, k, v){ W.parc[j][k] = k === 'valor' ? numIn(v) : v; render(); }
function errParc(){ return errParcelas(W.parc, totNota()); }
/* ---------- Etapa 6: Conferência final (nova tela) ---------- */
const CF_PG = 10;
function cfSt(){ if (!W.cf) { W.cf = { q: '', flt: 'all', pg: 1, open: {}, init: false, all: false }; } if (!W.cf.init) { W.cf.init = true; if (itens().length <= 3) itens().forEach((x, i) => { W.cf.open[i] = true; }); } return W.cf; }
function cfData(){
  return itens().map((it, i) => { const op = itemOp(it), p = itemProd(it), al = it.alloc || [], g = !!(p && p.grao), kg = g ? itemKg(it) : null, res = al.reduce((a, r) => a + (r.res || 0), 0);
    const rl = []; (W.resHist || []).filter(h => h.status === 'ativa').forEach(h => h.partes.forEach(q => { if (q.i === i && !q.skip) rl.push({ kg: q.kg, exp: h.exp, cli: h.cli, mot: h.mot, silo: q.silo }); }));
    return { it, i, op, p, al, g, kg, res, rl, ent: op.estoque === 'ENTRA' }; });
}
function cfChecks(){
  const pe = errParc();
  return [['Nota carregada sem duplicidade', !!W.nota], ['Fornecedor conferido', !!W.fornId], ['Produtos cadastrados', itens().every(i => i.prodId)], ['Operações fiscais definidas', itens().every(i => i.opId)], ['Estoque distribuído', !validaStep(4)], ['Lotes definidos', !loteErr()], ['Umidade do milho informada', !umidErr()], ['Parcelas conferem com o total', !pe]];
}
function cfCss(){
  if (document.getElementById('cf6css')) return;
  const s = document.createElement('style'); s.id = 'cf6css'; s.textContent = `
.cf6{--g:#0f5c46;--gl:#e7f2ee}
.cf6 .cf-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.cf6 .cf-ic{width:40px;height:40px;border-radius:10px;background:var(--g);color:#fff;display:grid;place-items:center;flex:none}
.cf6 .cf-h h3{margin:0;font-size:20px}.cf6 .cf-sub{font-size:12px;color:var(--mut)}
.cf6 .cf-card{background:var(--card);border:1px solid var(--bd);border-radius:10px;margin-bottom:12px}
.cf6 .cf-info{display:flex;align-items:center;gap:24px;flex-wrap:wrap;padding:14px 16px}
.cf6 .cf-info .l,.cf6 .cf-k .l,.cf6 .cf-g .l{font-size:11px;color:var(--mut)}
.cf6 .cf-info b{display:block;font-size:14px}
.cf6 .cf-bd{display:inline-block;padding:4px 10px;border-radius:6px;background:var(--gl);color:var(--g);font-size:12px;font-weight:600}
.cf6 .cf-k{display:grid;grid-template-columns:repeat(5,1fr);border-top:1px solid var(--bd)}
.cf6 .cf-k>div{padding:12px 16px;border-left:1px solid var(--bd)}.cf6 .cf-k>div:first-child{border-left:0}
.cf6 .cf-k b{display:block;font-size:20px;margin-top:2px}.cf6 .cf-k .m b{color:var(--g)}
.cf6 .cf-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}
.cf6 .cf-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 16px}
.cf6 .cf-top h4{margin:0;font-size:15px}.cf6 .cf-n{background:var(--gl);color:var(--g);border-radius:5px;padding:1px 7px;font-size:12px;font-weight:600;margin-left:6px}
.cf6 .cf-top input,.cf6 .cf-top select{font:inherit;font-size:12px;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--card);color:var(--tx)}
.cf6 .cf-lk{margin-left:auto;background:none;border:0;color:var(--g);font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.cf6 .cf-it{border-top:1px solid var(--bd)}
.cf6 .cf-ih{display:flex;align-items:center;gap:12px;padding:12px 16px;background:transparent;cursor:pointer}.cf6 .cf-ih:hover,.cf6 .cf-it.op .cf-ih{background:var(--bg)}
.cf6 .cf-no{width:28px;height:28px;background:transparent;color:var(--tx);display:grid;place-items:center;font-size:13px;font-weight:600;flex:none}
.cf6 .cf-ih .t{flex:1;min-width:0}.cf6 .cf-ih .t b{display:block;font-size:14px}.cf6 .cf-ih .t span,.cf6 .cf-ih .r small{font-size:11px;color:var(--mut)}
.cf6 .cf-ih .r{text-align:right}.cf6 .cf-ih .r b{display:block;font-size:14px}.cf6 .cf-ih .r small.rs{color:var(--g)}
.cf6 .cf-ch{transition:transform .15s;flex:none;color:var(--mut)}.cf6 .cf-it.op .cf-ch{transform:rotate(180deg)}
.cf6 .cf-bdy{display:none;padding:4px 16px 12px}.cf6 .cf-it.op .cf-bdy{display:block}
.cf6 .cf-sec{padding:10px 0;border-bottom:1px solid var(--bd)}.cf6 .cf-sec:last-child{border-bottom:0}
.cf6 .cf-sec h5{margin:0 0 8px;font-size:12px;color:var(--g);display:flex;align-items:center;gap:6px}
.cf6 .cf-g{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 12px}.cf6 .cf-g b{display:block;font-size:13px;word-break:break-word}
.cf6 .cf-dn{margin-top:8px;font-size:12px;color:var(--mut)}
.cf6 .cf-oc{display:flex;align-items:center;gap:6px}.cf6 .cf-oc i{display:block;width:84px;height:6px;border-radius:4px;background:#e4ebe7;overflow:hidden}.cf6 .cf-oc i s{display:block;height:100%;background:#1f8a5b}
.cf6 .cf-oc.w b{color:#c98a14}.cf6 .cf-oc.w i s{background:#e0a21e}.cf6 .cf-oc.e b{color:var(--err)}.cf6 .cf-oc.e i s{background:var(--err)}
.cf6 .cf-sil{border:1px solid var(--bd);border-radius:10px;padding:12px 14px;margin-bottom:10px;background:var(--card)}
.cf6 .cf-sh{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px}
.cf6 .cf-sh>div:first-child b{display:block;font-size:14px}
.cf6 .cf-sh>div:first-child span{font-size:11px;color:var(--mut)}
.cf6 .cf-sh .cf-oc .l{margin-right:2px}
.cf6 .cf-kps{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.cf6 .cf-kp{background:var(--bg);border-radius:8px;padding:8px 10px}
.cf6 .cf-kp .l{font-size:11px;color:var(--mut)}
.cf6 .cf-kp b{display:block;font-size:15px;margin-top:2px;word-break:break-word}
.cf6 .cf-kp b.rs{color:var(--g)}
.cf6 .cf-sil .cf-pr{margin:10px 0 0}
@media(max-width:700px){.cf6 .cf-kps{grid-template-columns:repeat(2,1fr)}}
.cf6 .cf-sl{background:var(--bg);border-radius:8px;padding:10px 12px;margin-top:8px}
.cf6 .cf-sl .ln{border-top:1px solid var(--bd);margin-top:8px;padding-top:8px;font-size:12px}
.cf6 .cf-sl.m{margin-bottom:12px}
.cf6 .cf-v{padding:14px 16px}.cf6 .cf-v h4{margin:0 0 10px;font-size:15px;display:flex;justify-content:space-between;align-items:center}
.cf6 .cf-pr{height:5px;border-radius:3px;background:#e4ebe7;margin-bottom:10px;overflow:hidden}.cf6 .cf-pr i{display:block;height:100%;background:var(--g)}
.cf6 .cf-vi{display:flex;gap:8px;font-size:12px;padding:4px 0;align-items:flex-start}
.cf6 .cf-vi .ck{width:16px;height:16px;border-radius:50%;background:var(--gl);color:var(--g);display:grid;place-items:center;font-size:10px;flex:none}
.cf6 .cf-vi.x{color:var(--err);font-weight:600}.cf6 .cf-vi.x .ck{background:var(--errbg);color:var(--err)}
.cf6 .cf-fr{display:flex;justify-content:space-between;font-size:12px;padding:4px 0}.cf6 .cf-fr.t{border-top:1px solid var(--bd);margin-top:6px;padding-top:8px;color:var(--g);font-weight:700}
.cf6 .cf-bar{position:sticky;bottom:0;z-index:5;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;background:var(--card);border:1px solid var(--bd);border-radius:10px;box-shadow:0 -4px 14px rgba(0,0,0,.06)}
.cf6 .cf-bar .t{flex:1;min-width:200px}.cf6 .cf-bar .t b{display:block;font-size:14px}.cf6 .cf-bar .t span{font-size:11px;color:var(--mut)}
.cf6 .cf-bar .btn.pri{background:var(--g);border-color:var(--g);font-weight:600}
.cf6 .cf-pg{display:flex;justify-content:center;align-items:center;gap:8px;padding:10px;border-top:1px solid var(--bd);font-size:12px}
.cf6 .cf-em{padding:24px;text-align:center;color:var(--mut);border-top:1px solid var(--bd)}
@media(max-width:1000px){.cf6 .cf-cols{grid-template-columns:1fr}.cf6 .cf-k{grid-template-columns:repeat(2,1fr)}.cf6 .cf-k>div{border-top:1px solid var(--bd)}.cf6 .cf-g{grid-template-columns:repeat(2,1fr)}}
@media print{body *{visibility:hidden}.cf6,.cf6 *{visibility:visible}.cf6{position:absolute;left:0;top:0;width:100%}.cf6 .noprint,.cf6 .cf-bar{display:none!important}.cf6 .cf-bdy{display:block!important}}
`; document.head.appendChild(s);
}
const cfIco = {
  prod: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  op: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
  est: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l9-5 9 5v12M7 21v-8h10v8"/></svg>'
};
function cfItem(d, op){
  const it = d.it, p = d.p, f = (l, v) => '<div><div class="l">' + l + '</div><b>' + v + '</b></div>';
  const mil = d.g && ehMilho(it), umid = mil && umidOk(it);
  const sub = esc(it.cProd || '—') + ' · ' + nq(it.qtd) + ' ' + esc(it.un) + ' × ' + brl(it.vUn) + (d.al.length ? ' · ' + d.al.map(a => esc(localNome(a.local))).join(', ') : '');
  let est = '';
  if (d.ent && d.al.length) {
    const tr = a => { const s = DB.silos.find(x => x.id === a.local), cap = (s && s.capKg) || 1, pc = s ? localUso(s.id, null).kg / cap * 100 : 0, cl = pc >= 95 ? 'e' : pc >= 80 ? 'w' : '', res = a.res || 0;
      return '<tr><td>' + esc(localNome(a.local)) + '</td><td>' + esc(it.lote || '—') + '</td><td class="n">' + kgf(a.kg) + '</td><td class="n">' + kgf(res) + '</td><td class="n">' + nf(a.kg ? res / a.kg * 100 : 0, 1) + '%</td><td class="n">' + kgf(a.kg - res) + '</td><td class="n"><span class="cf-oc ' + cl + '"><b>' + nf(pc, 0) + '%</b></span></td></tr>'; };
    est = '<div class="cf-sec"><h5>' + cfIco.est + 'Estoque e reserva</h5><div class="tw"><table class="erpt"><thead><tr><th>Silo</th><th>Lote</th><th class="n">Destinado</th><th class="n">Reservado</th><th class="n">% reservado</th><th class="n">Disponível</th><th class="n">Ocupação do silo</th></tr></thead><tbody>' + d.al.map(tr).join('') + '</tbody>' +
      (d.al.length > 1 ? '<tfoot><tr><td colspan="2"><b>Total do item</b></td><td class="n"><b>' + kgf(d.kg || 0) + '</b></td><td class="n"><b>' + kgf(d.res) + '</b></td><td class="n"><b>' + nf(d.kg ? d.res / d.kg * 100 : 0, 1) + '%</b></td><td class="n"><b>' + kgf((d.kg || 0) - d.res) + '</b></td><td></td></tr></tfoot>' : '') + '</table></div>' +
      (d.rl.length ? '<div class="cf-dn" style="margin-top:10px"><b>Reservas</b></div>' + d.rl.map(r => '<div class="cf-dn">' + kgf(r.kg) + ' · ' + (r.exp ? 'Até ' + fdate(r.exp) : 'Sem prazo') + (r.cli ? ' · ' + esc(r.cli) : '') + (r.mot ? ' · ' + esc(r.mot) : '') + (r.silo ? ' · ' + esc(r.silo) : '') + '</div>').join('') : '') + '</div>';
  } else est = '<div class="cf-sec"><h5>' + cfIco.est + 'Estoque e reserva</h5><div class="cf-dn">' + (d.ent ? 'Sem distribuição em silo.' : 'Esta operação não movimenta estoque.') + '</div></div>';
  return '<div class="cf-it" id="cfi' + d.i + '"><div class="cf-ih" onclick="cfEst()" title="Clique para abrir a tela de Estoque"><div class="cf-no">' + String(d.i + 1).padStart(2, '0') + '</div><div class="t"><b>' + esc(p ? p.nome : it.desc) + (it.assoc ? ' <span class="tag i">Produto Associado</span>' : '') + '</b><span>' + sub + '</span></div><div class="r"><b>' + brl(it.vProd) + '</b><small' + (d.res > 0 ? ' class="rs"' : '') + '>' + (d.res > 0 ? kgf(d.res) + ' reservados' : 'Sem reserva') + '</small></div></div>' +
    '<div class="cf-bdy"><div class="cf-sec"><h5>' + cfIco.prod + 'Produto e classificação</h5><div class="cf-g">' + f('Código na nota', esc(it.cProd || '—')) + f('NCM', esc(it.ncm || '—')) + f('Safra', esc(it.safra || '—')) + (mil ? '<div><div class="l">Umidade do milho *</div><b' + (umid ? '' : ' style="color:var(--err)"') + '>' + (umid ? nf(numIn(it.umid), 1) + '%' : 'Obrigatória — não informada') + '</b></div>' : f('Umidade', '—')) + '</div>' +
    '<div class="cf-dn">Descrição na nota &nbsp;' + esc(it.desc) + (d.g && d.kg ? ' &nbsp;·&nbsp; ' + kgf(d.kg) + ' · ' + scf(d.kg) : '') + '</div></div>' +
    '<div class="cf-sec"><h5>' + cfIco.op + 'Operação fiscal</h5><div class="cf-g">' + f('Operação', esc(op.codigo)) + f('CFOP de entrada', esc(op.cfop)) + f('CFOP do fornecedor', esc(it.cfopOrig || '—')) + f('CST do fornecedor', esc(it.cstOrig || '—')) + '</div></div>' + est + '</div></div>';
}
function cfList(){
  const c = cfSt(), q = norm(c.q || ''), all = cfData();
  let l = all.filter(d => { if (c.flt === 'res' && !(d.res > 0)) return false; if (c.flt === 'sem' && d.res > 0) return false; if (!q) return true; return norm([d.p ? d.p.nome : '', d.it.desc, d.it.cProd, d.it.lote, d.al.map(a => localNome(a.local)).join(' ')].join(' ')).includes(q); });
  const tot = l.length, pgs = Math.max(1, Math.ceil(tot / CF_PG)); if (c.pg > pgs) c.pg = pgs; if (c.pg < 1) c.pg = 1;
  const v = c.printing ? l : l.slice((c.pg - 1) * CF_PG, c.pg * CF_PG);
  return (v.map(d => cfItem(d, d.op)).join('') || '<div class="cf-em">Nenhum item encontrado para o filtro.</div>') + (pgs > 1 && !c.printing ? '<div class="cf-pg noprint"><button class="btn sm" onclick="cfPg(-1)"' + (c.pg <= 1 ? ' disabled' : '') + '>‹ Anterior</button><span>Página ' + c.pg + ' de ' + pgs + ' · ' + tot + ' itens</span><button class="btn sm" onclick="cfPg(1)"' + (c.pg >= pgs ? ' disabled' : '') + '>Próxima ›</button></div>' : '');
}
function cfDraw(){ const e = document.getElementById('cf_list'); if (e) e.innerHTML = cfList(); const b = document.getElementById('cf_tg'); if (b) b.textContent = cfSt().all ? 'Recolher todos' : 'Expandir todos'; }
function cfConf(){ if (!W.parc) prepParc(); let h = stFinal(); const k = h.indexOf('<div class="cf-bar">'); if (k > 0) h = h.slice(0, k) + '</div>';
  modal('<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="closeModal()">✕</button></div>' + h);
  const md = document.querySelector('.ov .md'); if (md) { md.style.width = 'min(1100px,100%)'; md.style.maxHeight = '90vh'; md.style.overflowY = 'auto'; } }
function cfEstHTML(){ return '<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="cfEstFechar()">✕</button></div>' + stEstoque(); }
function cfEst(){ cfEstFechar(); const o = document.createElement('div'); o.id = 'cf_estov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:20px;z-index:40';
  o.innerHTML = '<div class="md xl" id="cf_estmd">' + cfEstHTML() + '</div>'; o.addEventListener('mousedown', e => { if (e.target === o) cfEstFechar(); }); document.body.appendChild(o); }
function cfEstFechar(){ const o = document.getElementById('cf_estov'); if (o) o.remove(); }
function cfEstRef(){ const o = document.getElementById('cf_estov'); if (!o) return; if (!W || W.step !== 5) { o.remove(); return; } const m = document.getElementById('cf_estmd'); if (m) { const y = o.scrollTop; m.innerHTML = cfEstHTML(); o.scrollTop = y; } }
(function(){ if (window._cfEstInit) return; window._cfEstInit = true; const r0 = window.render; window.render = function(){ const v = r0.apply(this, arguments); try { cfEstRef(); } catch (e) { /* ignora */ } return v; }; })();
function cfJan(i){ cfCss(); const d = cfData().find(x => x.i === i); if (!d) return; const h = cfItem(d, d.op).replace('class="cf-it"', 'class="cf-it op"').replace(/ id="cfi\d+"/, '').replace(/ onclick="cfJan\(\d+\)"/, '').replace(/<div class="cf-ih".*?<\/div><\/div><div class="cf-bdy"/, '<div class="cf-bdy"').replace(/ title="Clique para ver[^"]*"/, '');
  modal('<div class="cf6"><h3 style="margin:0 0 8px">Item ' + String(i + 1).padStart(2, '0') + ' · detalhes</h3>' + h + '<div class="mf" style="margin-top:12px"><button type="button" class="mx" aria-label="Fechar" title="Fechar" onclick="' + (W.step === 4 ? 'cfConf()' : 'closeModal()') + '">✕</button></div></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(760px,100%)'; }
function cfTog(i){ const c = cfSt(); c.open[i] = !c.open[i]; const e = document.getElementById('cfi' + i); if (e) e.classList.toggle('op', !!c.open[i]); }
function cfAll(){ const c = cfSt(); c.all = !c.all; itens().forEach((x, i) => { c.open[i] = c.all; }); cfDraw(); }
function cfPg(d){ cfSt().pg += d; cfDraw(); }
function cfQ(v){ const c = cfSt(); c.q = v; c.pg = 1; cfDraw(); }
function cfF(v){ const c = cfSt(); c.flt = v; c.pg = 1; cfDraw(); }
function cfPrint(){ const c = cfSt(); c.printing = true; cfDraw(); itens().forEach((x, i) => { const e = document.getElementById('cfi' + i); if (e) e.classList.add('op'); }); try { window.print(); } catch (e) { toast('Impressão indisponível neste ambiente.', 'err'); } setTimeout(() => { c.printing = false; cfDraw(); }, 400); }
function stFinal(){
  cfCss(); const c = cfSt(), f = curForn(), d = cfData(), ck = cfChecks(), okN = ck.filter(x => x[1]).length, tudo = okN === ck.length;
  const gr = d.filter(x => x.g && x.kg), kg = gr.reduce((a, x) => a + x.kg, 0), res = gr.reduce((a, x) => a + x.res, 0);
  const cred = itens().reduce((a, it) => a + impEntrada(it).credito, 0), dif = itens().reduce((a, it) => a + (itemOp(it).difal ? impEntrada(it).difal : 0), 0), parc = W.parc || [], sp = r2(parc.reduce((a, p) => a + p.valor, 0));
  const kpi = (l, v, m) => '<div class="' + (m ? 'm' : '') + '"><div class="l">' + l + '</div><b>' + v + '</b></div>';
  return '<div class="cf6"><div class="cf-h"><div class="cf-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 14l2 2 4-4"/></svg></div><div style="flex:1"><h3>Itens da Nota</h3><div class="cf-sub">Entrada de NF-e / Etapa 5 de 5</div></div><button class="btn noprint" onclick="cfPrint()">🖨 Imprimir</button></div>' +
    '<div class="cf-card"><div class="cf-info"><div style="flex:1;min-width:200px"><div class="l">Fornecedor</div><b>' + esc(f.razao) + '</b></div><div><div class="l">NF-e / Série</div><b>' + esc(W.nota.num) + ' / ' + esc(W.nota.serie) + '</b></div><div><div class="l">Emissão</div><b>' + fdate(W.nota.emissao) + '</b></div><span class="cf-bd">' + (tudo ? 'Em conferência' : 'Pendências') + '</span></div>' +
    '<div class="cf-k">' + kpi('Total da nota', brl(totNota()), 1) + kpi('Peso recebido', kgf(kg)) + kpi('Sacas de 60 kg', nf(kg / 60, 0) + ' sc') + kpi('Peso reservado', kgf(res)) + kpi('Peso disponível', kgf(kg - res)) + '</div></div>' +
    '<div class="cf-cols"><div class="cf-card" style="overflow:hidden"><div class="cf-top"><h4>Itens da nota fiscal<span class="cf-n">' + d.length + '</span></h4>' + (d.length > 3 ? '<input class="noprint" placeholder="Produto, lote ou silo" value="' + esc(c.q) + '" oninput="cfQ(this.value)"><select class="noprint" onchange="cfF(this.value)"><option value="all"' + (c.flt === 'all' ? ' selected' : '') + '>Todas as reservas</option><option value="res"' + (c.flt === 'res' ? ' selected' : '') + '>Com reserva</option><option value="sem"' + (c.flt === 'sem' ? ' selected' : '') + '>Sem reserva</option></select>' : '') + '</div><div id="cf_list">' + cfList() + '</div></div>' +
    '</div>' +
    '<div class="cf-bar"><div class="t"><b>' + (tudo ? 'Tudo conferido' : 'Há pendências') + '</b><span>' + (tudo ? 'A finalização inclui todos os itens da nota.' : 'Pendente: ' + ck.filter(x => !x[1]).map(x => x[0]).join('; ') + '.') + '</span></div><div class="row" style="gap:8px"><button class="btn" onclick="cfEst()">Estoque</button><button class="btn pri" onclick="cfAsk()"' + (tudo ? '' : ' disabled') + '>Finalizar nota ✓</button></div></div></div>';
}
/* Distribuição automática prévia: antes de validar/finalizar a NF-e o sistema confere a disponibilidade dos silos
   (capacidade de cada silo = 100%, nunca excedida), distribui o que estiver pendente e mostra o resultado para confirmação. */
function distribuicaoPrevia(){
  const its = itens().filter(it => itemOp(it).estoque === 'ENTRA' && itemProd(it).grao);
  its.forEach(it => { if (!it.alloc || !it.alloc.length || it.alloc.some(a => a.local === 'ALM') || errAlloc(it).length) { it.kg = itemKg(it); autoDistribute(it); } });
  const uso = {}; DB.silos.filter(x => x.tipo === 'SILO').forEach(x => { uso[x.id] = DB.est.filter(e => e.local === x.id).reduce((a, e) => a + e.kg, 0); });
  const blocos = its.map(it => { const p = itemProd(it), i = itens().indexOf(it), er = errAlloc(it), tot = (it.alloc || []).reduce((a, r) => a + r.kg, 0), auto = JSON.stringify(it.alloc) === it.autoSig;
    const rows = (it.alloc || []).map(a => { const sl = DB.silos.find(x => x.id === a.local), cap = (sl && sl.capKg) || 1, ant = uso[a.local] || 0, dep = ant + a.kg; uso[a.local] = dep;
      return '<tr><td>' + esc(sl ? sl.nome : a.local) + '</td><td class="n">' + kgf(a.kg) + '</td><td class="n">' + nf(ant / cap * 100, 1) + '%</td><td class="n"><b>' + nf(dep / cap * 100, 1) + '%</b></td><td class="n">' + kgf(Math.max(0, cap - dep)) + '</td></tr>'; }).join('');
    return { er, html: '<div style="margin-bottom:14px"><div class="row sp" style="margin-bottom:4px"><b>Item ' + String(i + 1).padStart(2, '0') + ' · ' + esc(p.nome) + '</b><span class="tag ' + (er.length ? 'e' : '') + '">' + (er.length ? 'Com pendência' : (auto ? 'Distribuição automática' : 'Ajustada na tela de Estoque')) + '</span></div>' +
      '<div class="sm mut" style="margin-bottom:6px">Recebido: ' + kgf(it.kg) + ' · ' + scf(it.kg) + ' · distribuído: ' + kgf(tot) + '</div>' +
      '<div class="tw"><table class="erpt"><thead><tr><th>Silo</th><th class="n">Quantidade</th><th class="n">Ocupação antes</th><th class="n">Ocupação depois</th><th class="n">Espaço livre depois</th></tr></thead><tbody>' + (rows || '<tr><td colspan="5">Sem distribuição.</td></tr>') + '</tbody></table></div>' +
      (er.length ? '<div class="box e" style="margin-top:6px"><b>Pendências:</b><br>' + [...new Set(er)].map(esc).join('<br>') + '</div>' : '') + '</div>' }; });
  return { ok: !blocos.some(b => b.er.length), html: blocos.map(b => b.html).join(''), n: blocos.length };
}
function cfAsk(){
  const dp = distribuicaoPrevia();
  if (dp.n) {
    const cap = (DB.silos.find(x => x.tipo === 'SILO') || {}).capKg || 0;
    modal('<h3 style="margin:0 0 4px">Distribuição do estoque nos silos</h3><div class="sm mut" style="margin-bottom:12px">Antes de validar a NF-e ' + esc(W.nota.num) + '/' + esc(W.nota.serie) + ', o sistema verificou a disponibilidade dos silos e distribuiu os itens abaixo. Cada silo tem capacidade de ' + kgf(cap) + ' (100%) e nunca é excedido.</div>' +
      '<div style="max-height:56vh;overflow:auto;padding-right:4px">' + dp.html + '</div>' +
      (dp.ok ? '<div class="sm mut" style="margin-top:6px">Ao confirmar, a NF-e será validada e finalizada com esta distribuição.</div>' : '<div class="box e" style="margin-top:6px">Não há espaço disponível nos silos para todos os itens. Ajuste a distribuição na tela de Estoque.</div>') +
      '<div class="mf"><button class="btn" onclick="closeModal()">Voltar</button>' + (dp.ok ? '<button class="btn pri" style="min-width:120px" onclick="closeModal();finalizarEntrada()">Confirmar</button>' : '<button class="btn pri" onclick="closeModal();cfEst()">Abrir Estoque</button>') + '</div>');
    const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(760px,100%)'; render(); return;
  }
  cfAskBase();
}
function cfAskBase(){
  const e = [0, 1, 2, 3, 4, 5].map(validaStep).find(x => x); if (e) { toast(e, 'err'); return; }
  modal('<h3 style="margin:0 0 8px">Finalizar entrada?</h3><div class="sm mut">NF-e ' + esc(W.nota.num) + '/' + esc(W.nota.serie) + ' · ' + itens().length + ' item(ns) · ' + brl(totNota()) + '. A nota ficará disponível para consulta, sem edição, e o estoque, o financeiro e o fiscal serão atualizados.</div><div class="mf"><button class="btn" onclick="closeModal()">Voltar à revisão</button><button class="btn pri" onclick="closeModal();finalizarEntrada()">Confirmar finalização</button></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(440px,100%)';
}
function irConferente(){ const e = document.getElementById('conf_in'); if (!e) return; e.scrollIntoView({ behavior: 'smooth', block: 'center' }); e.focus(); e.style.outline = '3px solid var(--warn)'; setTimeout(() => { e.style.outline = ''; }, 2000); }
const PROG_ALVO_FINAL = 100;
function finalizarEntrada(){
  const e = [0, 1, 2, 3, 4, 5].map(validaStep).find(x => x); if (e) { toast(e, 'err'); return; }
  progressoCircular('Processando...', finalizarEntradaReal, PROG_ALVO_FINAL, 'Lançamento finalizado com sucesso.');
}
const fornKey = f => f ? [f.uf, f.cnpj, f.ie, f.tipo].join('|') : '';
// Fornecedor removido ou alterado depois de calculada a operação: invalida e recalcula as informações fiscais dependentes.
function fornMudou(){
  const f = curForn();
  if (!f) { if (W.fornId) { W.fornId = null; itens().forEach(i => { i.opId = ''; }); } return 'O fornecedor foi removido do cadastro: as informações fiscais dependentes foram invalidadas. Selecione/cadastre o fornecedor novamente.'; }
  if (W.fornSnap && W.fornSnap !== fornKey(f)) { prepOps(true); W.fornSnap = fornKey(f); W.parc = null; return 'O cadastro do fornecedor foi alterado: UF, CFOP, CST e tributos foram recalculados. Revise a Operação fiscal e confirme novamente.'; }
  return '';
}
function finalizarEntradaReal(){
  if (!W || W.finalizando) return;
  const e = [0, 1, 2, 3, 4, 5].map(validaStep).find(x => x); if (e) { toast(e, 'err'); return; }
  const fm = fornMudou(); if (fm) { toast(fm, 'err'); render(); return; }
  W.finalizando = true;
  const f = curForn(), id = uid('N'), nfLabel = W.nota.num + '/' + W.nota.serie, v = nfeValores(W.nota);
  const r = transacao('entrada ' + nfLabel, () => {
    const its = itens(), adic = ratear(v.custoAdic, its);
    const nItens = its.map((it, k) => { const op = itemOp(it), p = itemProd(it), imp = impEntrada(it); return { prodId: it.prodId, desc: p.nome, ncm: it.ncm, un: it.un, qtd: it.qtd, vUn: it.vUn, vProd: it.vProd, vAdic: adic[k], opId: op.id, cfop: op.cfop, cfopOrig: it.cfopOrig, imp, kg: it.kg, alloc: it.alloc, lote: it.lote,
      doc: { cProd: it.cProd || '', descXml: it.desc || '', cstOrig: it.cstOrig || '', vBCorig: it.vBC || 0, vICMSorig: it.vICMS || 0, umid: (it.umid === undefined || it.umid === '') ? '' : numIn(it.umid), safra: it.safra || '', grupo: (it.grupoSel && typeof grNome === 'function' && grNome(it.grupoSel)) || '', assoc: !!it.assoc, opCodigo: op.codigo, opNome: op.nome, estoque: op.estoque, grao: !!p.grao, prodCod: p.cod || '', prodNome: p.nome, xml0: it.xml0 || null, custoKg: p.grao && it.kg ? rN((it.vProd + adic[k]) / it.kg, 6) : (it.qtd ? rN((it.vProd + adic[k]) / it.qtd, 6) : 0) } }; });
    its.forEach((it, k) => { const op = itemOp(it); if (op.estoque !== 'ENTRA') return; const p = itemProd(it);
      it.alloc.forEach(a => { let pos = DB.est.find(x => x.lote === it.lote && x.local === a.local && x.prodId === it.prodId);
        const custo = p.grao ? rN((it.vProd + adic[k]) / it.kg, 6) : rN((it.vProd + adic[k]) / it.qtd, 6); // custo de aquisição = produtos + frete/seguro/outros/impostos não recuperáveis − desconto
        if (pos) { pos.kg = r2(pos.kg + a.kg); pos.resKg = r2(pos.resKg + a.res); if (a.preco) pos.precoAlvo = a.preco; } else { pos = { id: uid('E'), lote: it.lote, prodId: it.prodId, local: a.local, kg: a.kg, resKg: a.res, precoAlvo: a.preco || 0, data: today(), safra: it.safra || '', umid: it.umid, nfId: id, fimEsp: !!op.fimEsp, custoKg: custo }; DB.est.push(pos); }
        addMov('ENTRADA', pos, a.kg, nfLabel, { origem: f.razao, conf: W.conferente }); if (a.res > 0) addMov('RESERVA', pos, a.res, nfLabel, { origem: f.razao, conf: W.conferente }); }); });
    if (its.some(i => itemOp(i).fin === 'P')) W.parc.forEach((p, j) => DB.titulos.push({ id: uid('T'), tipo: 'P', nfId: id, nf: nfLabel, parc: (j + 1) + '/' + W.parc.length, venc: p.venc, valor: p.valor, status: 'Aberto', parceiro: f.razao }));
    DB.notas.push({ id, dir: 'E', num: W.nota.num, serie: W.nota.serie, chave: W.nota.chave, emissao: W.nota.emissao, parceiro: f.razao, parceiroId: f.id, uf: f.uf, emit: W.nota.emit, itens: nItens, vNF: v.vNF, totais: Object.assign({ produtos: v.produtos, fiscal: v.fiscal, financeiro: v.financeiro, custoAquisicao: v.custoAquisicao, vNFcalculado: v.vNFcalc }, v.t), tot: W.nota.tot || null, regime: regime(), ufEstab: HOME, conferente: W.conferente || '', fornDoc: { razao: f.razao, cnpj: f.cnpj, ie: f.ie || '', uf: f.uf, cidade: f.cidade || '', end: f.end || '' }, totEditado: !!(W.nota.tot && W.nota.tot.editado), status: 'Finalizada', natOp: W.nota.natOp || '', hora: new Date().toTimeString().slice(0, 8), prot: W.nota.prot || '', infAdic: '' });
    DB.silos.filter(x => x.tipo === 'SILO').forEach(x => { const t = DB.est.filter(e => e.local === x.id).reduce((a, e) => a + e.kg, 0); if (t > x.capKg + 0.01) throw new Error(x.nome + ' excederia a capacidade de ' + kgf(x.capKg) + ' (ficaria com ' + kgf(t) + ').'); });
    if (!save()) throw new Error('não foi possível gravar os dados no navegador (armazenamento cheio).');
    return id;
  });
  if (!r.ok) { if (W) W.finalizando = false; toast('Nota não finalizada; nenhum efeito foi gravado: ' + r.erro, 'err'); render(); return; }
  W = null; location.hash = 'entrada'; render(); toast('Nota ' + nfLabel + ' finalizada: estoque, financeiro e fiscal atualizados.');
  perguntaPDF(id);
}
function perguntaPDF(id){
  modal('<div style="text-align:center"><h3 style="margin-bottom:10px">Deseja gerar PDF da nota?</h3><div class="sm mut">A nota foi lançada. Escolha se quer gerar o PDF (DANFE de simulação) agora.</div><div class="mf" style="justify-content:center;margin-top:16px"><button class="btn" style="min-width:110px" onclick="closeModal()">Não</button><button class="btn pri" style="min-width:110px" onclick="pdfNota(\'' + id + '\')">Sim</button></div></div>');
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(440px,100%)';
}
function pdfNota(id){ const n = DB.notas.find(x => x.id === id); closeModal(); if (!n) return; if (n.dir === 'E') { docNotaModal(n); return; } window._danfeCur = n; danfeModal(n, '<div style="margin-bottom:8px"><h3 style="margin:0">PDF da nota ' + esc(n.num) + '/' + esc(n.serie) + '</h3><div class="sm mut">Confira o documento e use "Baixar PDF" para salvar o arquivo.</div></div>'); }

/* ===================== SAÍDA ===================== */
function novaSaida(){ S = { clienteId: '', rows: [], modo: 'FE', exp: { embUF: 'SP', embLocal: 'Porto de Santos', inco: 'FOB' }, nParc: 1, dias: 30, f: { prodId: (DB.produtos.find(x => x.grao) || {}).id || '', qtd: '', un: 'SC', preco: '', orig: 'AUTO', useRes: false } }; }
const cliS = () => DB.clientes.find(c => c.id === S.clienteId);
const cliKey = c => c ? [c.uf, c.pais, c.tipo, c.habDif, c.cnpj, c.ie].join('|') : '';
// Cliente removido ou alterado: invalida e recalcula as informações fiscais dependentes (UF, finalidade, CFOP, CST, tributos).
function revalidaCliente(){
  if (!S || !S.clienteId) return;
  const c = cliS();
  if (!c) { S.clienteId = ''; S.cliSnap = ''; S.rows.forEach(r => { r.opId = ''; }); S.avisoCli = 'O cliente foi removido do cadastro: as informações fiscais foram invalidadas. Selecione o destinatário novamente.'; return; }
  if (S.cliSnap && S.cliSnap !== cliKey(c)) { S.cliSnap = cliKey(c); S.rows.forEach(r => { r.opId = sugRow(r).pref; }); S.avisoCli = 'Os dados do cliente foram alterados: operação, CFOP, CST e tributos foram recalculados. Confira a prévia antes de emitir.'; }
}
const isExt = c => c && c.pais && c.pais !== 'BR';
function sugRow(r){ const c = cliS(); const s = sugerirSaida(DB.ops, c, { fimEsp: r.fimEsp }); if (c.tipo === 'TRADING' && S.modo === 'LOTE') { const o = s.opcoes.find(x => x.grupo === 'LOTE'); if (o) return { opcoes: s.opcoes, pref: o.id }; } return s; }
function sf(k, v){ S.f[k] = v; if (k === 'prodId') render(); }
function setCli(v){ S.clienteId = v; S.cliSnap = cliKey(cliS()); S.avisoCli = ''; S.rows.forEach(r => { r.opId = sugRow(r).pref; }); render(); }
function pickPos(prodId, kg, useRes, ext, orig){
  let pos = DB.est.filter(e => e.prodId === prodId && e.kg > 0 && e.local !== 'ALM').sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  if (!ext) pos = pos.filter(e => !e.fimEsp); else if (orig === 'FE') pos = pos.filter(e => e.fimEsp); else if (orig === 'OUT') pos = pos.filter(e => !e.fimEsp);
  const used = {}; S.rows.forEach(r => r.picks.forEach(p => used[p.posId] = (used[p.posId] || 0) + p.kg));
  let need = kg; const picks = [];
  const take = lim => { for (const e of pos) { if (need <= 0.0001) break; const a = used[e.id] || 0, t = Math.min(lim(e, a), need); if (t > 0) { picks.push({ posId: e.id, kg: r2(t) }); need -= t; used[e.id] = a + t; } } };
  take((e, a) => Math.max(0, e.kg - e.resKg - a)); const n0 = picks.length; if (useRes && need > 0.0001) { take((e, a) => Math.max(0, e.kg - a)); picks.slice(n0).forEach(p => { p.res = true; }); }
  return { picks, falta: need };
}
function addItemS(){
  const c = cliS(); if (!c) { toast('Selecione o cliente primeiro.', 'err'); return; }
  const f = S.f, q = numIn(f.qtd), pr = numIn(f.preco); if (q <= 0 || pr <= 0) { toast('Informe quantidade e preço por saca.', 'err'); return; }
  const kg = toKg(q, f.un), r = pickPos(f.prodId, kg, f.useRes, isExt(c), f.orig);
  if (r.falta > 0.5) { toast('Estoque insuficiente: faltam ' + kgf(r.falta) + (f.useRes ? '.' : ' (o reservado não entra; marque "usar reserva" se quiser).'), 'err'); return; }
  const g = { false: [], true: [] }; r.picks.forEach(p => g[!!DB.est.find(e => e.id === p.posId).fimEsp].push(p));
  [false, true].forEach(fe => { if (!g[fe].length) return; const row = { id: uid('R'), prodId: f.prodId, picks: g[fe], kg: r2(g[fe].reduce((a, p) => a + p.kg, 0)), preco: pr, fimEsp: fe, opId: '' }; row.opId = sugRow(row).pref; S.rows.push(row); });
  f.qtd = ''; render();
}
function delRowS(i){ S.rows.splice(i, 1); render(); }
function setOpS(i, v){ S.rows[i].opId = v; render(); }
const rowV = r => r2(r.kg / 60 * r.preco);
function impSaida(r){ const c = cliS(); return calcular(opById(r.opId), rowV(r), ctxBase(HOME, isExt(c) ? 'EX' : c.uf)); }
function vSaida(){
  if (!S) novaSaida();
  revalidaCliente();
  if (!DB.clientes.length || !DB.produtos.some(x => x.grao)) return '<div class="box w">Cadastre ao menos um cliente e um produto (grão) em Cadastros para emitir uma saída.</div>';
  if (!prodById(S.f.prodId)) S.f.prodId = DB.produtos.find(x => x.grao).id;
  const c = cliS(), ext = isExt(c), p = prodById(S.f.prodId), st = stockProd(S.f.prodId);
  const cliOpts = '<option value="">— selecione —</option>' + [['SP', 'São Paulo'], ['TO', 'Tocantins'], ['BA', 'Bahia'], ['DF', 'Distrito Federal'], ['EX', 'Exterior']].map(g => '<optgroup label="' + g[1] + '">' + DB.clientes.filter(x => x.uf === g[0]).map(x => '<option value="' + x.id + '" ' + (x.id === S.clienteId ? 'selected' : '') + '>' + esc(x.razao) + (x.tipo === 'TRADING' ? ' (trading)' : '') + '</option>').join('') + '</optgroup>').join('');
  let h = '<div class="card"><h3>Nova NF-e de saída</h3><div class="row"><label>Cliente <select onchange="setCli(this.value)" style="min-width:300px">' + cliOpts + '</select></label>' +
    (c ? '<span class="tag i">' + esc(c.cidade) + '/' + esc(c.uf) + (ext ? ' · ' + esc(c.paisNome) : '') + '</span>' + (c.tipo === 'TRADING' ? '<span class="tag w">Trading — fim específico de exportação</span>' : '') + (c.habDif ? '<span class="tag">Habilitado ao diferimento</span>' : '') : '') + '</div>' +
    (c && c.tipo === 'TRADING' ? '<div class="row" style="margin-top:8px"><label class="sm">Finalidade <select onchange="S.modo=this.value;S.rows.forEach(r=>r.opId=sugRow(r).pref);render()"><option value="FE" ' + (S.modo === 'FE' ? 'selected' : '') + '>Venda com fim específico de exportação (' + (c.uf === HOME ? '5.502' : '6.502') + ')</option><option value="LOTE" ' + (S.modo === 'LOTE' ? 'selected' : '') + '>Remessa p/ formação de lote de exportação (' + (c.uf === HOME ? '5.505' : '6.505') + ')</option></select></label></div>' : '') +
    (c ? '<div class="box i">Operação fiscal definida automaticamente: ' + (ext ? 'cliente no exterior → exportação (CFOP 7.xxx).' : c.uf === HOME ? 'cliente dentro da BA → CFOP 5.xxx.' : 'cliente fora da BA → CFOP 6.xxx.') + ' Você só informa produto, quantidade e preço.</div>' : '') + '</div>';
  h += '<div class="card"><h3>Itens</h3><div class="row"><label class="sm">Produto <select onchange="sf(\'prodId\',this.value)">' + DB.produtos.filter(x => x.grao).map(x => '<option value="' + x.id + '" ' + (x.id === S.f.prodId ? 'selected' : '') + '>' + esc(x.nome) + '</option>').join('') + '</select></label>' +
    '<label class="sm">Quantidade <input style="width:90px" value="' + esc(S.f.qtd) + '" onchange="sf(\'qtd\',this.value)"></label><label class="sm">Unidade <select onchange="sf(\'un\',this.value)">' + [['SC', 'sacas 60 kg'], ['KG', 'kg'], ['TN', 'toneladas']].map(u => '<option value="' + u[0] + '" ' + (S.f.un === u[0] ? 'selected' : '') + '>' + u[1] + '</option>').join('') + '</select></label>' +
    '<label class="sm">Preço R$/sc <input style="width:90px" value="' + esc(S.f.preco) + '" onchange="sf(\'preco\',this.value)"></label>' + (ext ? '<label class="sm">Lotes <select onchange="sf(\'orig\',this.value)"><option value="AUTO">Automático (mais antigo)</option><option value="FE" ' + (S.f.orig === 'FE' ? 'selected' : '') + '>Só com fim específico</option><option value="OUT" ' + (S.f.orig === 'OUT' ? 'selected' : '') + '>Só demais lotes</option></select></label>' : '') +
    '<label class="sm row"><input type="checkbox" ' + (S.f.useRes ? 'checked' : '') + ' onchange="S.f.useRes=this.checked;render()"> usar estoque reservado</label><button class="btn pri" onclick="addItemS()">Adicionar</button></div>' +
    '<div class="sm mut" style="margin-top:6px">' + esc(p.nome) + ' — em estoque ' + kgf(st.kg) + ' · livre ' + kgf(st.lib) + ' · reservado ' + kgf(st.res) + (ext ? '' : '. Lotes com fim específico de exportação não entram em venda ao mercado interno.') + '</div>';
  if (S.rows.length && c) {
    h += '<div class="tw" style="margin-top:10px"><table><tr><th>Produto</th><th>Lote / silo (baixa)</th><th class="n">Kg</th><th class="n">R$/sc</th><th class="n">Total</th><th>Operação fiscal</th><th>CFOP</th><th>ICMS ' + (regime() === 'SN' ? '(CSOSN)' : '(CST)') + '</th><th class="n">Base</th><th class="n">Alíq.</th><th class="n">ICMS</th><th>PIS/COF.</th><th></th></tr>' +
      S.rows.map((r, i) => { const im = impSaida(r), s = sugRow(r), pp = prodById(r.prodId); return '<tr><td>' + esc(pp.nome) + (r.fimEsp ? '<br><span class="tag w">lote c/ fim específico</span>' : '') + '</td><td class="wr sm">' + r.picks.map(k => { const e = DB.est.find(x => x.id === k.posId); return esc(e.lote) + ' · ' + esc(localNome(e.local)) + ' · ' + nf(k.kg, 0) + ' kg'; }).join('<br>') + '</td><td class="n">' + nf(r.kg, 0) + '</td><td class="n">' + nf(r.preco, 2) + '</td><td class="n">' + brl(rowV(r)) + '</td><td><select onchange="setOpS(' + i + ',this.value)">' + s.opcoes.map(o => '<option value="' + o.id + '" ' + (o.id === r.opId ? 'selected' : '') + '>' + (o.id === s.pref ? '★ ' : '') + esc(o.codigo + ' · ' + o.nome) + '</option>').join('') + '</select></td><td><b>' + im.cfop + '</b></td><td>' + esc(im.icmsCst) + '</td><td class="n">' + nf(im.vBC) + '</td><td class="n">' + (im.sn ? '—' : nf(im.aliq, 1) + '%') + '</td><td class="n">' + nf(im.vICMS) + '</td><td>' + esc(im.pisCst) + '</td><td><button class="btn sm dg" onclick="delRowS(' + i + ')">✕</button></td></tr>'; }).join('') + '</table></div>';
  }
  h += '</div>';
  if (ext) h += '<div class="card"><h3>Dados de exportação</h3><div class="fgrid"><label>País de destino<input readonly value="' + esc(c.paisNome) + '"></label><label>UF de embarque<select onchange="S.exp.embUF=this.value">' + UFS.map(u => '<option ' + (u === S.exp.embUF ? 'selected' : '') + '>' + u + '</option>').join('') + '</select></label><label>Local de embarque<input value="' + esc(S.exp.embLocal) + '" onchange="S.exp.embLocal=this.value"></label><label>Incoterm<select onchange="S.exp.inco=this.value">' + ['FOB', 'CFR', 'CIF'].map(u => '<option ' + (u === S.exp.inco ? 'selected' : '') + '>' + u + '</option>').join('') + '</select></label></div><div class="sm mut" style="margin-top:6px">Ex.: carga segue ao Porto de Santos (SP) e de lá para a China. Estes dados vão para as informações complementares do DANFE.</div></div>';
  const tot = r2(S.rows.reduce((a, r) => a + rowV(r), 0)), icms = S.rows.reduce((a, r) => a + (c ? impSaida(r).vICMS : 0), 0);
  h += '<div class="card"><div class="row sp"><div class="row"><label class="sm">Parcelas <input style="width:50px" value="' + S.nParc + '" onchange="S.nParc=numIn(this.value);render()"></label><label class="sm">Intervalo (dias) <input style="width:60px" value="' + S.dias + '" onchange="S.dias=numIn(this.value);render()"></label></div><div><span class="mut">Total da nota</span> <b style="font-size:20px">' + brl(tot) + '</b>' + (icms ? ' <span class="sm mut">· ICMS ' + brl(icms) + '</span>' : '') + '</div></div>' +
    (c && regime() === 'SN' ? '<div class="box w">Regime Simples Nacional: a NF sai sem destaque de ICMS/PIS/COFINS (recolhidos no DAS). Troque o regime no topo para ver o cálculo do regime normal.</div>' : '') + '<div class="mf"><button class="btn" onclick="previaS()" ' + (S.rows.length && c ? '' : 'disabled') + '>Pré-visualizar DANFE</button><button class="btn pri" onclick="emitirSaida()" ' + (S.rows.length && c ? '' : 'disabled') + '>Emitir NF-e de saída</button></div></div>';
  const l = DB.notas.filter(n => n.dir === 'S');
  h += '<div class="card"><h3>NF-e de saída emitidas</h3><div class="tw"><table><tr><th>Emissão</th><th>Nº</th><th>Cliente</th><th>CFOPs</th><th class="n">Valor</th><th></th></tr>' + (l.map(n => '<tr><td>' + fdate(n.emissao) + '</td><td>' + esc(n.num) + '/' + esc(n.serie) + '</td><td>' + esc(n.parceiro) + '</td><td>' + [...new Set(n.itens.map(i => i.cfop))].join(', ') + '</td><td class="n">' + brl(n.vNF) + '</td><td><button class="btn sm" onclick="verNota(\'' + n.id + '\')">DANFE</button></td></tr>').join('') || '<tr><td colspan="6" class="mut">Nenhuma saída emitida.</td></tr>') + '</table></div></div>';
  return h;
}
function errSaida(){
  revalidaCliente(); if (S.avisoCli) return S.avisoCli;
  const c = cliS(); if (!c) return 'Selecione o cliente.'; if (!S.rows.length) return 'Adicione ao menos um item.';
  if (!isExt(c) && !(digits(c.cnpj).length >= 11)) return 'Cliente sem CNPJ/CPF: complete o cadastro antes de emitir.';
  if (S.rows.some(r => !r.opId || !opById(r.opId))) return 'Defina a operação fiscal de todos os itens.';
  const pe = errParcSaida(); if (pe) return pe;
  if (!isExt(c) && S.rows.some(r => r.fimEsp)) return 'Lote com fim específico de exportação só pode sair para exportação.';
  if (isExt(c) && (!S.exp.embLocal.trim())) return 'Informe o local de embarque.';
  const tomado = {}, tomadoLivre = {};
  for (const r of S.rows) for (const k of r.picks) { const e = DB.est.find(x => x.id === k.posId); if (!e || e.kg + 0.001 < k.kg) return 'Estoque do lote ' + (e ? e.lote : '') + ' mudou; refaça o item.'; tomado[e.id] = (tomado[e.id] || 0) + k.kg; if (!k.res) tomadoLivre[e.id] = (tomadoLivre[e.id] || 0) + k.kg; if (!isExt(c) && e.fimEsp) return 'O lote ' + e.lote + ' tem fim específico de exportação e não pode sair para o mercado interno.'; }
  for (const id in tomado) { const e = DB.est.find(x => x.id === id); if (tomado[id] > e.kg + 0.001) return 'A soma dos itens excede o saldo do lote ' + e.lote + '.'; if ((tomadoLivre[id] || 0) > e.kg - e.resKg + 0.001) return 'Parte do lote ' + e.lote + ' está reservada; o saldo livre mudou. Refaça o item.'; }
  return '';
}
function montaNotaS(num){
  const c = cliS(), emp = DB.empresa;
  const its = S.rows.map(r => { const op = opById(r.opId), im = impSaida(r), pp = prodById(r.prodId); return { prodId: r.prodId, desc: pp.nome, ncm: pp.ncm, un: 'SC', qtd: rN(r.kg / 60, 4), vUn: r.preco, vProd: rowV(r), uTrib: 'KG', qTrib: r.kg, vUnTrib: precoPorKg(rowV(r), r.kg), opId: op.id, cfop: op.cfop, imp: im, kg: r.kg, picks: r.picks, preco: r.preco, lote: [...new Set(r.picks.map(k => DB.est.find(x => x.id === k.posId).lote))].join('/') }; });
  const n = { id: uid('N'), dir: 'S', num: String(num), serie: '1', emissao: today(), parceiro: c.razao, parceiroId: c.id, uf: c.uf, emit: { nome: emp.razao, cnpj: emp.cnpj, ie: emp.ie, end: emp.end, cidade: emp.cidade, uf: emp.uf, cep: emp.cep }, dest: c, itens: its, vNF: r2(its.reduce((a, i) => a + i.vProd, 0)), status: 'Emitida', exp: isExt(c) ? Object.assign({ pais: c.paisNome }, S.exp) : null, regime: regime() };
  n.natOp = [...new Set(its.map(i => opById(i.opId).nome))].join(' / '); n.infAdic = infAdic(n); return n;
}
function infAdic(n){
  const t = [];
  if (n.regime === 'SN') t.push('DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL. NÃO GERA DIREITO A CRÉDITO FISCAL DE IPI.');
  const ops = n.itens.map(i => opById(i.opId));
  if (n.regime !== 'SN' && ops.some(o => o.pisCst === '09')) t.push('Venda efetuada com suspensão da exigência da Contribuição para o PIS/Pasep e da Cofins (indicar o dispositivo legal aplicável).');
  if (ops.some(o => o.cst === '51')) t.push('ICMS diferido — RICMS-BA, art. 286.');
  if (ops.some(o => o.grupo === 'FE' || o.grupo === 'LOTE' || o.grupo === 'EXT')) t.push('ICMS: operação sem incidência (exportação / remessa com fim específico de exportação) — LC 87/96, art. 3º, II e parágrafo único.');
  if (n.exp) t.push('Exportação — País de destino: ' + n.exp.pais + '. Local de embarque: ' + n.exp.embLocal + '/' + n.exp.embUF + '. Incoterm: ' + n.exp.inco + '.');
  return t.join(' ');
}
function parcelasS(total, hj){ const r = parcelar(total, S.nParc, S.dias, hj, addDays); return r.parcelas || []; }
function errParcSaida(){ const tr = r2(S.rows.filter(r => opById(r.opId) && opById(r.opId).fin === 'R').reduce((a, r) => a + rowV(r), 0)); if (!(tr > 0)) return ''; const p = parcelar(tr, S.nParc, S.dias, today(), addDays); return p.erro || ''; }
function previaS(){ const e = errSaida(); S.avisoCli = ''; const n = montaNotaS('—'); n.chave = ''; n.prot = ''; const tr = n.itens.filter(i => opById(i.opId).fin === 'R').reduce((a, i) => a + i.vProd, 0); n.parcPrev = tr > 0 ? parcelasS(r2(tr), today()) : []; danfeModal(n, e ? '<div class="box e">' + esc(e) + '</div>' : '<div class="box i">Pré-visualização — a nota ainda não foi emitida.</div>'); }
function emitirSaida(){
  if (!S || S.emitindo) return;
  const e = errSaida(); if (e) { toast(e, 'err'); render(); return; }
  S.emitindo = true;
  const r = transacao('NF-e de saída', () => {
    const num = DB.seq.nfe++, hj = today(), n = montaNotaS(num); n.chave = chaveSim(hj.slice(2, 4) + hj.slice(5, 7), DB.empresa.cnpj, 1, num, DB.empresa.uf); n.hora = new Date().toTimeString().slice(0, 8); n.prot = String(Math.floor(1e14 + Math.random() * 9e14)) + ' ' + fdate(hj) + ' ' + n.hora + ' (simulado)';
    n.ufEstab = HOME; n.totais = { produtos: n.vNF, fiscal: n.vNF, financeiro: r2(n.itens.filter(i => opById(i.opId).fin === 'R').reduce((a, i) => a + i.vProd, 0)) };
    n.itens.forEach(it => it.picks.forEach(k => { const pos = DB.est.find(x => x.id === k.posId); if (!pos || pos.kg + 0.001 < k.kg) throw new Error('saldo insuficiente no lote ' + (pos ? pos.lote : '?')); pos.kg = r2(pos.kg - k.kg); if (k.res) pos.resKg = Math.max(0, r2(pos.resKg - k.kg)); if (pos.resKg > pos.kg) pos.resKg = pos.kg; addMov('SAÍDA', pos, k.kg, num + '/1', { origem: localNome(pos.local) }); }));
    const total = n.totais.financeiro;
    if (total > 0) { const pp = parcelasS(total, hj); if (!pp.length) throw new Error('parcelas inválidas'); pp.forEach((p, k) => DB.titulos.push({ id: uid('T'), tipo: 'R', nfId: n.id, nf: num + '/1', parc: (k + 1) + '/' + pp.length, venc: p.venc, valor: p.valor, status: 'Aberto', parceiro: n.parceiro })); }
    DB.notas.push(n); if (!save()) throw new Error('não foi possível gravar os dados no navegador (armazenamento cheio).');
    return n;
  });
  if (!r.ok) { if (S) S.emitindo = false; toast('NF-e não emitida; nenhum efeito foi gravado: ' + r.erro, 'err'); render(); return; }
  const n = r.r; S = null; render(); toast('NF-e ' + n.num + ' emitida (simulação): estoque baixado e título gerado.'); verNota(n.id);
}

/* trava da janela "Cadastrar produtos pendentes": nenhuma outra janela a substitui e clicar fora não a fecha */
(function(){ if (window._cpLockInit) return; window._cpLockInit = true;
  const m0 = window.modal, a0 = window.abrirCadProd;
  window.modal = function(){ if (document.querySelector('.ov[data-cplock]')) return; return m0.apply(this, arguments); };
  window.abrirCadProd = function(){ closeModal(); const r = a0.apply(this, arguments); const o = document.querySelector('.ov'); if (o && o.querySelector('.cpsel')) o.setAttribute('data-cplock', '1'); return r; };
  document.addEventListener('mousedown', e => { if (e.target && e.target.getAttribute && e.target.getAttribute('data-cplock')) e.stopPropagation(); }, true);
})();

/* ---------- Autoverificação da ordem do fluxo (rode fluxoSelfTest() no console) ---------- */
function fluxoSelfTest(){
  const esperado = 'Importar XML|Fornecedor|Operação fiscal|Produtos|Estoque|Finalizar', erros = [];
  if (STEPS.join('|') !== esperado) erros.push('ordem das etapas alterada: ' + STEPS.join('|'));
  const W0 = W, ov0 = document.querySelectorAll('.ov').length;
  try {
    W = { conferente: '', step: 1, nota: sampleNota('SP5'), fornId: null, atualizar: false, parc: null, sel: {}, loteCode: '', safra: '2025/26', umid: '' };
    W.fornId = (findForn(W.nota.emit.cnpj) || DB.fornecedores[0]).id;
    itens().forEach(it => { it.prodId = null; });
    document.querySelectorAll('.ov').forEach(x => x.remove());
    nextStep();
    if (W.step !== 2) erros.push('após Fornecedor a etapa deveria ser 2 (Operação fiscal), mas é ' + W.step);
    if (document.querySelector('.ov')) erros.push('abriu janela entre Fornecedor e Operação fiscal');
    if (!itens().every(i => i.opId)) erros.push('itens sem operação fiscal na etapa 2 com produto não cadastrado');
  } catch (e) { erros.push('exceção: ' + e.message); }
  document.querySelectorAll('.ov').forEach(x => x.remove());
  W = W0; render();
  return erros.length ? { ok: false, erros } : { ok: true };
}
if (STEPS.join('|') !== 'Importar XML|Fornecedor|Operação fiscal|Produtos|Estoque|Finalizar') console.error('[fluxo] ordem das etapas fora do padrão: rode fluxoSelfTest()');
