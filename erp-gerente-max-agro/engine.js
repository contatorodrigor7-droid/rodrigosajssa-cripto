'use strict';
/* ===== Motor fiscal + dados iniciais (Gerente Max AgroBusiness) ===== */
let HOME = 'BA'; // UF do estabelecimento: atualizada a partir de DB.empresa.uf (app.js)
const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const SUL_SUDESTE = ['SP','RJ','MG','PR','SC','RS']; // Sul e Sudeste, exceto ES (Res. Senado 22/89)
const UN_KG = { KG:1, TN:1000, T:1000, TON:1000, SC:60, SACA:60, SC60:60 };

function digits(s){ return String(s == null ? '' : s).replace(/\D/g, ''); }
function norm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
function isGrainNcm(n){ return /^(1005|1201|1007)/.test(digits(n)); }
function aliqInter(o, d){ if (!o || !d || o === d || d === 'EX') return null; return (SUL_SUDESTE.includes(o) && !SUL_SUDESTE.includes(d)) ? 7 : 12; }
function toKg(q, un, fator){ const f = UN_KG[String(un || '').toUpperCase()] || fator || null; return f ? q * f : null; }
function r2(v){ return Math.round((+v + Number.EPSILON) * 100) / 100; }

function mkCnpj(b8, filial){
  const b = String(b8).padStart(8, '0') + (filial || '0001');
  const calc = (s, w) => { let t = 0; for (let i = 0; i < w.length; i++) t += (+s[i]) * w[i]; const r = t % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = calc(b, [5,4,3,2,9,8,7,6,5,4,3,2]);
  const d2 = calc(b + d1, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return b + d1 + d2;
}
function fmtCnpj(s){ const d = digits(s); return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : (s || ''); }
function chaveSim(aamm, cnpj, serie, num, uf){
  const cuf = { RO:11,AC:12,AM:13,RR:14,PA:15,AP:16,TO:17,MA:21,PI:22,CE:23,RN:24,PB:25,PE:26,AL:27,SE:28,BA:29,MG:31,ES:32,RJ:33,SP:35,PR:41,SC:42,RS:43,MS:50,MT:51,GO:52,DF:53 }[uf || HOME] || 29;
  const b = String(cuf) + aamm + digits(cnpj).padStart(14, '0') + '55' + String(serie).padStart(3, '0') + String(num).padStart(9, '0') + '1' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  let p = 2, t = 0; for (let i = b.length - 1; i >= 0; i--) { t += (+b[i]) * p; p = p === 9 ? 2 : p + 1; }
  const r = t % 11; return b + (r < 2 ? 0 : 11 - r);
}

/* ---------- Tabela de operações fiscais (padrão) ---------- */
function O(code, dir, esc, grupo, cfop, nome, p){
  return Object.assign({
    id: code, codigo: code, dir, escopo: esc, grupo, cfop, nome,
    cst: '', csosn: '', redBC: 0, aliqMode: 'zero', aliqFixa: 0, difer: 0,
    credito: false, difal: false, pisCst: '49', pisCstSN: dir === 'E' ? '99' : '49', pisAliq: 0, cofAliq: 0,
    estoque: dir === 'E' ? 'ENTRA' : 'SAI', fin: dir === 'E' ? 'P' : 'R',
    grao: true, fimEsp: false, ativo: true, obs: ''
  }, p);
}
const PIS_SUSP = 'PIS/COFINS: suspensão (CST 09) na venda de milho, sorgo e soja por pessoa jurídica (Lei 12.350/10 art. 54; Lei 12.865/13 art. 29). Confirmar enquadramento com o contador.';
function OPS_DEFAULT(){
  return [
    O('E01','E','INT','REV','1102','Compra de grãos p/ revenda — dentro da UF — COM crédito de ICMS',{cst:'00',aliqMode:'interna',credito:true,pisCst:'72',obs:'Crédito = ICMS destacado na NF do fornecedor (só regime normal). PIS/COFINS: aquisição com suspensão (CST 72).'}),
    O('E02','E','INT','REV','1102','Compra de grãos p/ revenda — dentro da UF — diferimento / sem destaque',{cst:'51',difer:100,pisCst:'72',obs:'NF do fornecedor sem destaque de ICMS (diferimento, RICMS-BA art. 286). Sem crédito.'}),
    O('E03','E','INTER','REV','2102','Compra de grãos p/ revenda — fora da UF — COM crédito de ICMS',{cst:'00',aliqMode:'inter',credito:true,pisCst:'72',obs:'Crédito = ICMS destacado pelo fornecedor (alíquota interestadual da origem).'}),
    O('E04','E','INTER','REV','2102','Compra de grãos p/ revenda — fora da UF — SEM crédito de ICMS',{cst:'90',aliqMode:'inter',pisCst:'72',obs:'Use quando o fornecedor não destacou ICMS ou o crédito não é aproveitado.'}),
    O('E05','E','INT','EXP','1501','Compra c/ fim específico de exportação — dentro da UF',{cst:'41',pisCst:'70',fimEsp:true,obs:'Entrada de mercadoria recebida com fim específico de exportação (espelho de 5.501/5.502). Saída posterior: CFOP 7.501.'}),
    O('E06','E','INTER','EXP','2501','Compra c/ fim específico de exportação — fora da UF',{cst:'41',pisCst:'70',fimEsp:true,obs:'Espelho de 6.501/6.502. Saída posterior: CFOP 7.501.'}),
    O('E07','E','INT','CONS','1556','Compra p/ uso e consumo — dentro da UF',{cst:'90',pisCst:'70',grao:false,estoque:'ENTRA',obs:'Sem crédito de ICMS. Destino: Almoxarifado.'}),
    O('E08','E','INTER','CONS','2556','Compra p/ uso e consumo — fora da UF (DIFAL)',{cst:'90',aliqMode:'inter',difal:true,pisCst:'70',grao:false,obs:'Sem crédito. DIFAL devido à Bahia (estimativa na tela). Destino: Almoxarifado.'}),
    O('E09','E','INT','DEV','1202','Devolução de venda de mercadoria — dentro da UF',{cst:'00',aliqMode:'interna',credito:true,pisCst:'98',obs:'Entrada por devolução de cliente. Referenciar a NF de venda original.'}),
    O('E10','E','INTER','DEV','2202','Devolução de venda de mercadoria — fora da UF',{cst:'00',aliqMode:'inter',credito:true,pisCst:'98',obs:'Entrada por devolução de cliente. Referenciar a NF de venda original.'}),

    O('S01','S','INT','REV','5102','Venda de grãos (mercado interno) — dentro da UF — tributada',{cst:'00',csosn:'102',aliqMode:'interna',pisCst:'09',obs:PIS_SUSP}),
    O('S02','S','INT','REV','5102','Venda de grãos (mercado interno) — dentro da UF — ICMS diferido',{cst:'51',csosn:'102',difer:100,pisCst:'09',obs:'Sem destaque de ICMS (RICMS-BA art. 286); exige destinatário habilitado. '+PIS_SUSP}),
    O('S03','S','INTER','REV','6102','Venda de grãos (mercado interno) — fora da UF',{cst:'00',csosn:'102',aliqMode:'inter',pisCst:'09',obs:'Alíquota interestadual de saída da BA = 12%. Benefícios (ex.: crédito presumido do art. 270 do RICMS-BA) são apurados fora da NF. '+PIS_SUSP}),
    O('S04','S','INT','FE','5502','Venda a trading c/ fim específico de exportação — dentro da UF',{cst:'41',csosn:'400',pisCst:'08',fimEsp:true,obs:'ICMS: não incidência (LC 87/96 art. 3º, II e parágrafo único). PIS/COFINS: sem incidência (CST 08).'}),
    O('S05','S','INTER','FE','6502','Venda a trading c/ fim específico de exportação — fora da UF',{cst:'41',csosn:'400',pisCst:'08',fimEsp:true,obs:'Ex.: trading em Santos/SP. ICMS: não incidência (LC 87/96 art. 3º). PIS/COFINS: sem incidência (CST 08).'}),
    O('S06','S','INT','LOTE','5505','Remessa p/ formação de lote de exportação — dentro da UF',{cst:'41',csosn:'400',pisCst:'49',fin:null,obs:'Remessa a recinto alfandegado/armazém (não é venda). Exige retorno simbólico (1.506/2.506).'}),
    O('S07','S','INTER','LOTE','6505','Remessa p/ formação de lote de exportação — fora da UF',{cst:'41',csosn:'400',pisCst:'49',fin:null,obs:'Mercadoria vai ao porto/recinto em outra UF antes do embarque. Exportação posterior: 7.504.'}),
    O('S08','S','EXT','EXT','7102','Exportação direta — venda de mercadoria adquirida de terceiros',{cst:'41',csosn:'400',pisCst:'08',obs:'ICMS: não incidência na exportação (CF art. 155 §2º X "a"; LC 87/96 art. 3º, II). PIS/COFINS: sem incidência (CST 08).'}),
    O('S09','S','EXT','EXT','7501','Exportação de mercadoria recebida c/ fim específico de exportação',{cst:'41',csosn:'400',pisCst:'08',fimEsp:true,obs:'Para lotes recebidos com CFOP 1.501/2.501.'}),
    O('S10','S','EXT','EXT','7504','Exportação de mercadoria que foi objeto de formação de lote',{cst:'41',csosn:'400',pisCst:'08',obs:'Após remessa 5.505/6.505.'}),
    O('S11','S','INT','DEV','5202','Devolução de compra p/ comercialização — dentro da UF',{cst:'00',csosn:'102',aliqMode:'interna',pisCst:'98',obs:'Saída por devolução ao fornecedor.'}),
    O('S12','S','INTER','DEV','6202','Devolução de compra p/ comercialização — fora da UF',{cst:'00',csosn:'102',aliqMode:'inter',pisCst:'98',obs:'Saída por devolução ao fornecedor.'})
  ];
}

/* ---------- Cálculo de tributos ---------- */
function aliqDe(op, ctx){
  switch (op.aliqMode) {
    case 'interna': return +ctx.aliqInt || 0;
    case 'inter': return aliqInter(ctx.ufOrig, ctx.ufDest) || 0;
    case 'fixa': return +op.aliqFixa || 0;
    default: return 0;
  }
}
function calcular(op, vOp, ctx){
  const sn = ctx.regime === 'SN';
  const ri = (typeof regInfo === 'function') ? regInfo(ctx.regime) : null;
  const r = { regimeNome: ri ? ri.nome : '', pisCofinsModo: ri ? ri.pisCofins : '', creditaPisCofins: ri ? ri.creditaPisCofins : false, cfop: op.cfop, icmsCst: sn ? (op.csosn || '—') : op.cst, pisCst: sn ? op.pisCstSN : op.pisCst,
    vOp, redBC: +op.redBC || 0, aliq: 0, vBC: 0, vICMS: 0, credito: 0, difal: 0, vPIS: 0, vCOFINS: 0, difer: +op.difer || 0, sn };
  if (sn) return r; // Simples Nacional: ICMS, PIS e COFINS recolhidos no DAS; sem destaque na NF
  r.aliq = aliqDe(op, ctx);
  if (op.dir === 'E') {
    r.vBC = ctx.vBCorig != null ? ctx.vBCorig : (['00','20','10','70'].includes(op.cst) ? vOp : 0);
    r.vICMS = ctx.vICMSorig != null ? ctx.vICMSorig : r.vBC * (aliqInter(ctx.ufOrig, ctx.ufDest) || r.aliq) / 100;
    if (!(r.vICMS > 0)) r.vICMS = 0;
    r.credito = (op.credito && (!ri || ri.creditaIcms)) ? r.vICMS : 0;
    if (op.difal) {
      const ai = aliqInter(ctx.ufOrig, ctx.ufDest);
      if (ai != null) {
        const vo = ctx.vICMSorig != null ? ctx.vICMSorig : vOp * ai / 100;
        const ad = +ctx.aliqInt || 0;
        const bd = (vOp - vo) / (1 - ad / 100);
        r.difal = Math.max(0, bd * ad / 100 - vo);
      }
    }
  } else if (['00','20','10','70'].includes(op.cst)) {
    r.vBC = vOp * (1 - r.redBC / 100);
    r.vICMS = r.vBC * r.aliq / 100;
  }
  if (+op.pisAliq > 0) r.vPIS = vOp * op.pisAliq / 100;
  if (+op.cofAliq > 0) r.vCOFINS = vOp * op.cofAliq / 100;
  return r;
}

/* ---------- Sugestão automática da operação fiscal ---------- */
function opsAtivas(ops, f){ return ops.filter(o => o.ativo && f(o)); }
function sugerirEntrada(ops, p){
  const esc = p.ufForn === HOME ? 'INT' : 'INTER';
  const opcoes = opsAtivas(ops, o => o.dir === 'E' && o.escopo === esc && o.grupo !== 'DEV' && (p.grao ? (o.grupo === 'REV' || o.grupo === 'EXP') : o.grupo === 'CONS'));
  const fe = /^[56]50[12]$/.test(String(p.cfopForn || ''));
  let pref;
  if (!p.grao) pref = opcoes[0] && opcoes[0].id;
  else if (fe) pref = esc === 'INT' ? 'E05' : 'E06';
  else if (esc === 'INT') pref = (p.cstForn === '51' || !(p.vICMS > 0)) ? 'E02' : 'E01';
  else pref = (p.regime !== 'SN' && p.vICMS > 0) ? 'E03' : 'E04';
  if (!opcoes.find(o => o.id === pref)) pref = opcoes[0] && opcoes[0].id;
  return { opcoes, pref };
}
function sugerirSaida(ops, cli, p){
  const ext = cli.pais && cli.pais !== 'BR';
  const esc = ext ? 'EXT' : (cli.uf === HOME ? 'INT' : 'INTER');
  let grupos, pref;
  if (ext) { grupos = ['EXT']; pref = p.fimEsp ? 'S09' : 'S08'; }
  else if (cli.tipo === 'TRADING') { grupos = ['FE', 'LOTE']; pref = esc === 'INT' ? 'S04' : 'S05'; }
  else { grupos = ['REV']; pref = (esc === 'INT' && cli.habDif) ? 'S02' : (esc === 'INT' ? 'S01' : 'S03'); }
  const opcoes = opsAtivas(ops, o => o.dir === 'S' && o.escopo === esc && grupos.includes(o.grupo));
  if (!opcoes.find(o => o.id === pref)) pref = opcoes[0] && opcoes[0].id;
  return { opcoes, pref };
}

/* ---------- Dados iniciais (fictícios) ---------- */
function seedDB(){
  let n = 0;
  const forn = (razao, cidade, uf, tipo) => { n++; return { id: 'F' + n, razao, cnpj: mkCnpj(String(20100000 + n * 731)), ie: String(100000000 + n * 7919).slice(0, 9), tipo: tipo || 'PJ', end: 'Rodovia Municipal, km ' + (10 + n), nro: 'S/N', bairro: 'Zona Rural', cidade, uf, cep: '' }; };
  const fornecedores = [
    forn('Fazenda Boa Esperança Agrícola Ltda', 'Barreiras', 'BA'),
    forn('Cooperativa Agro Oeste Baiano', 'São Desidério', 'BA'),
    forn('Armazéns Paulista de Grãos Ltda', 'Ribeirão Preto', 'SP'),
    forn('Agroverde Comércio de Cereais S.A.', 'Campinas', 'SP'),
    forn('Santa Clara Insumos e Embalagens Ltda', 'Sorocaba', 'SP'),
    forn('Grãos do Cerrado Tocantins Ltda', 'Palmas', 'TO')
  ];
  let m = 0;
  const cli = (razao, cidade, uf, extra) => { m++; return Object.assign({ id: 'C' + m, razao, cnpj: mkCnpj(String(30200000 + m * 613)), ie: String(200000000 + m * 6151).slice(0, 9), tipo: 'IND', habDif: false, pais: 'BR', paisNome: 'Brasil', end: 'Av. Principal, ' + (100 + m * 7), cidade, uf }, extra || {}); };
  const clientes = [
    cli('Nutrimax Rações Ltda', 'Bastos', 'SP'), cli('Avícola Vale Verde Ltda', 'Tietê', 'SP'), cli('Granja Três Marias S.A.', 'Bragança Paulista', 'SP'),
    cli('Pecuária Santa Rita Ltda', 'Araçatuba', 'SP'), cli('Suinocultura Planalto Ltda', 'Rio Claro', 'SP'), cli('Cooperativa Agropecuária Paulista', 'Ribeirão Preto', 'SP'),
    cli('Moinho Bela Vista Ltda', 'Campinas', 'SP'), cli('Rações do Interior Ltda', 'Marília', 'SP'),
    cli('Porto Sul Trading Exportadora Ltda', 'Santos', 'SP', { tipo: 'TRADING' }), cli('Atlântica Comercial Exportadora S.A.', 'Santos', 'SP', { tipo: 'TRADING' }),
    cli('Agropecuária Araguaia Ltda', 'Araguaína', 'TO'), cli('Cerrado Rações Ltda', 'Palmas', 'TO'), cli('Granja Gurupi Ltda', 'Gurupi', 'TO'),
    cli('Fazenda Planalto Tocantins Ltda', 'Porto Nacional', 'TO'), cli('Laticínios Jalapão Ltda', 'Paraíso do Tocantins', 'TO'),
    cli('Agroindústria Oeste Baiano Ltda', 'Luís Eduardo Magalhães', 'BA', { habDif: true }), cli('Avícola Barreiras Ltda', 'Barreiras', 'BA'), cli('Rações Recôncavo Ltda', 'Feira de Santana', 'BA'),
    cli('Distribuidora Planalto Central Ltda', 'Brasília', 'DF'), cli('Agropecuária Capital Ltda', 'Brasília', 'DF'),
    { id: 'C21', razao: 'Dragon Pacific Grain Trading Co., Ltd.', cnpj: '', ie: '', tipo: 'IND', habDif: false, pais: 'CN', paisNome: 'China', end: 'Qingdao', cidade: 'Qingdao', uf: 'EX' },
    { id: 'C22', razao: 'Heartland Feed Imports LLC', cnpj: '', ie: '', tipo: 'IND', habDif: false, pais: 'US', paisNome: 'Estados Unidos', end: 'Houston, TX', cidade: 'Houston', uf: 'EX' }
  ];
  const silos = [1,2,3,4,5,6,7].map(i => ({ id: 'S' + i, nome: 'Silo 0' + i + (i === 7 ? ' · Soja Transgênica' : ''), capKg: 80000, tipo: 'SILO' }));
  silos.push({ id: 'ALM', nome: 'Almoxarifado (uso e consumo)', capKg: 0, tipo: 'ALM' });
  const est = [
    { id: 'E1', lote: 'L2026-0001', prodId: 'P1', local: 'S1', kg: 52000, resKg: 0, precoAlvo: 0, data: '2026-11-10', safra: '2025/26', umid: 13.5, nfId: null, fimEsp: false, custoKg: 1.02 },
    { id: 'E2', lote: 'L2026-0002', prodId: 'P2', local: 'S2', kg: 60000, resKg: 20000, precoAlvo: 140, data: '2026-11-12', safra: '2025/26', umid: 13, nfId: null, fimEsp: false, custoKg: 2.12 },
    { id: 'E3', lote: 'L2026-0003', prodId: 'P3', local: 'S3', kg: 30000, resKg: 0, precoAlvo: 0, data: '2026-11-15', safra: '2025/26', umid: 13.2, nfId: null, fimEsp: false, custoKg: 0.85 },
    { id: 'E4', lote: 'L2026-0004', prodId: 'P1', local: 'S4', kg: 18000, resKg: 0, precoAlvo: 0, data: '2026-11-20', safra: '2025/26', umid: 13.4, nfId: null, fimEsp: true, custoKg: 1.0 }
  ];
  const movs = est.map(e => ({ id: 'M' + e.id, data: e.data, tipo: 'SALDO INICIAL', prodId: e.prodId, local: e.local, lote: e.lote, kg: e.kg, nf: '—' }));
  return {
    v: 1,
    empresa: { razao: 'Gerente Max AgroBusiness Ltda', cnpj: '', ie: '', end: 'Fazenda Boa Vista', cidade: 'Luís Eduardo Magalhães', uf: 'BA', cep: '47850-000', regime: 'SN', aliqInt: 20.5 },
    grupos: [{ id: 'G1', nome: 'Cereais (milho e sorgo)' }, { id: 'G2', nome: 'Oleaginosas (soja)' }, { id: 'G3', nome: 'Embalagens e insumos' }, { id: 'G4', nome: 'Material de escritório e consumo' }],
    produtos: [
      { id: 'P1', cod: '0001', nome: 'Milho em grão (sc 60 kg)', ncm: '10059010', grupoId: 'G1', grao: true, un: 'SC', kgUn: 60, alias: [] },
      { id: 'P2', cod: '0002', nome: 'Soja em grão (sc 60 kg)', ncm: '12019000', grupoId: 'G2', grao: true, un: 'SC', kgUn: 60, alias: [] },
      { id: 'P3', cod: '0003', nome: 'Sorgo em grão (sc 60 kg)', ncm: '10079000', grupoId: 'G1', grao: true, un: 'SC', kgUn: 60, alias: [] }
    ],
    fornecedores, clientes, silos, ops: OPS_DEFAULT(), notas: [], est, movs, titulos: [],
    seq: { nfe: 1, lote: 5, prod: 4, ent: 1 }
  };
}
if (typeof module !== 'undefined') module.exports = { HOME, UFS, aliqInter, isGrainNcm, toKg, mkCnpj, fmtCnpj, chaveSim, OPS_DEFAULT, calcular, sugerirEntrada, sugerirSaida, seedDB, digits, norm, r2 };
