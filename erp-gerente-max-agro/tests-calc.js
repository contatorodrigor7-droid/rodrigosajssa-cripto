// node tests-calc.js — cenários de exemplo (parâmetros variáveis) + propriedades
const assert = require('assert'); const C = require('./calc-preco.js');
const { parseBR, fmtNum, fmtBRL, paridade, liquido, sugestaoFundo, precoVenda, fretePorViagem } = C;
let ok = 0; const t = (n, f) => { try { f(); ok++; console.log('ok  -', n); } catch (e) { console.log('FALHA -', n, '\n   ', e.message); process.exitCode = 1; } };
const eqS = (a, b) => assert.strictEqual(a, b);

t('parse/format pt-BR', () => {
  eqS(fmtNum(parseBR('1.192,25')), '1.192,25'); eqS(fmtNum(parseBR('6,5')), '6,50'); eqS(fmtNum(parseBR('-20')), '-20,00');
  eqS(fmtNum(parseBR('1.192')), '1.192,00'); eqS(parseBR('abc'), null); eqS(parseBR(''), null);
  eqS(fmtBRL(parseBR('-43,43')), '-R$ 43,43'); eqS(fmtNum(parseBR('5,7906'), 4), '5,7906');
});
t('1. milho: porto = praça', () => {
  const r = paridade({ produto: 'Milho', cbot: '442,25', dolar: '5,7906', premio: 0, frete: 0, taxa: 0 });
  eqS(fmtBRL(r.pracaSc), 'R$ 60,49'); eqS(fmtBRL(r.portoSc), 'R$ 60,49'); eqS(fmtBRL(r.portoTon), 'R$ 1.008,18');
});
t('2. milho com ajustes e praça negativa', () => {
  const b = { produto: 'Milho', cbot: '443,00', dolar: '5,7819', premio: '-20,00', frete: '6,50', taxa: '1,20' };
  let r = paridade(b); eqS(fmtBRL(r.portoTon), 'R$ 962,85'); eqS(fmtBRL(r.portoSc), 'R$ 57,77'); eqS(fmtBRL(r.pracaSc), 'R$ 50,07');
  eqS(fmtBRL(paridade({ ...b, frete: '100,00' }).pracaSc.sub(0)), fmtBRL(paridade({ ...b, frete: '100,00' }).pracaSc)); eqS(fmtBRL(paridade({ ...b, frete: '100,00' }).pracaSc), '-R$ 43,43');
});
t('3. soja', () => {
  const r = paridade({ produto: 'Soja', cbot: '1.239,50', dolar: '5,7819' });
  eqS(fmtBRL(r.portoTon), 'R$ 2.633,30'); eqS(fmtBRL(r.portoSc), 'R$ 158,00');
});
t('paridade sem CBOT é inválida', () => { eqS(paridade({ produto: 'Milho', cbot: '', dolar: '5,7' }).valido, false); eqS(paridade({ produto: 'Milho', cbot: '0', dolar: '5,7' }).valido, false); });
t('4. bruto → líquido (MS, soja)', () => {
  const f = sugestaoFundo('MS', 'Soja'); eqS(fmtNum(f.porSaca), '1,73'); eqS(fmtNum(f.porTon), '28,86');
  eqS(fmtNum(sugestaoFundo('MS', 'Milho').porSaca), '0,87'); eqS(fmtNum(sugestaoFundo('MS', 'Milho').porTon), '14,43');
  const r = liquido({ bruto: '120,00', perfil: 'pf-venda', classificacao: '10', admin: '2', fundo: f.porSaca.roundTo(2) });
  const v = id => fmtNum(r.linhas.find(l => l.id === id).v);
  eqS(v('classificacao'), '-12,00'); eqS(v('contribuicao'), '-1,76'); eqS(v('fundo'), '-1,73'); eqS(v('comissao'), '-0,27'); eqS(v('admin'), '-2,40'); eqS(fmtBRL(r.liquido), 'R$ 101,84');
});
t('4b. classificação/admin nulos ocultos; PJ', () => {
  const r = liquido({ bruto: '100', perfil: 'pj-venda' }); assert(!r.linhas.some(l => l.id === 'classificacao' || l.id === 'admin')); assert(r.linhas.find(l => l.id === 'contribuicao').juridica);
  eqS(liquido({ bruto: '' }).valido, false);
});
t('5. margem interna e ICMS', () => {
  eqS(fmtNum(precoVenda({ compra: '100', margem: { modo: 'dentro', valor: '10' } }).venda), '111,12');
  eqS(fmtNum(precoVenda({ compra: '100', margem: { modo: 'dentro', valor: '10' }, impostos: [{ id: 'icms', nome: 'ICMS', aliq: '12', modo: 'dentro' }] }).venda), '128,21');
});
t('6. composto', () => {
  const base = { compra: '100', frete: '10', outros: '5', comissao: { modo: 'sobreCusto', valor: '4' }, margem: { modo: 'dentro', valor: '10' },
    impostos: [{ id: 'icms', nome: 'ICMS', aliq: '12', modo: 'dentro' }, { id: 'pis', nome: 'PIS/COFINS', aliq: '3', modo: 'dentro' }, { id: 'cbs', nome: 'CBS', aliq: '5', modo: 'fora' }] };
  let r = precoVenda(base); const L = (r, id) => fmtNum(r.linhas.find(l => l.id === id).v);
  eqS(L(r, 'comissao'), '4,60'); eqS(L(r, 'margem'), '15,95'); eqS(L(r, 'icms'), '19,14'); eqS(L(r, 'pis'), '4,78'); eqS(fmtNum(r.precoInterno), '159,47');
  eqS(fmtNum(r.externos[0].v), '6,78'); eqS(fmtNum(r.venda), '166,25'); eqS(fmtNum(r.arredondamento), '0,00');
  r = precoVenda({ ...base, externosSobreIcms: true });
  eqS(fmtNum(r.externos[0].v), '7,97'); eqS(fmtNum(r.arredondamento), '0,01'); eqS(fmtNum(r.venda), '167,45');
});
t('venda: estados especiais', () => {
  eqS(precoVenda({}).estado, 'sem-custo');
  eqS(precoVenda({ compra: '100', margem: { modo: 'dentro', valor: '60' }, comissao: { modo: 'dentro', valor: '40' } }).estado, 'invalido');
});
t('7. frete: carreta 32 t × R$ 15/t', () => {
  const r = fretePorViagem({ cobranca: 'ton', valorTon: '15', cargaModo: 'tabela', caminhao: 'carreta' });
  eqS(fmtBRL(r.viagem), 'R$ 480,00'); eqS(fmtBRL(r.freteSc), 'R$ 0,90'); eqS(fmtBRL(r.saldo), 'R$ 480,00'); eqS(fmtBRL(r.freteTon), 'R$ 15,00');
});
t('frete: km, pedágio, adiantamento, tara', () => {
  let r = fretePorViagem({ cobranca: 'km', distKm: '1000', valorKm: '8', pedagio: '200', pedagioModo: 'somado', cargaModo: 'digitar', cargaT: '40', adiantTipo: 'pct', adiantValor: '30' });
  eqS(fmtBRL(r.viagem), 'R$ 8.200,00'); eqS(fmtBRL(r.adiant), 'R$ 2.460,00'); eqS(fmtBRL(r.saldo), 'R$ 5.740,00');
  r = fretePorViagem({ cobranca: 'viagem', valorViagem: '5000', pedagio: '300', pedagioModo: 'parte', cargaModo: 'bruto', pesoBruto: '50', tara: '15' });
  eqS(fmtBRL(r.viagem), 'R$ 5.000,00'); eqS(fmtNum(r.carga), '35,00'); eqS(fmtBRL(r.freteTon), 'R$ 142,86'); 
  r = fretePorViagem({ cobranca: 'viagem', valorViagem: '1000', cargaModo: 'digitar', cargaT: '10', adiantTipo: 'rs', adiantValor: '1500' }); eqS(r.ok, false);
  eqS(fretePorViagem({ cobranca: 'ton', valorTon: '15', cargaModo: 'bruto', pesoBruto: '10', tara: '12' }).ok, false);
});
t('propriedades (parâmetros aleatórios, não fixos)', () => {
  let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 300; i++) {
    const cbot = 300 + rnd() * 1000, dol = 4 + rnd() * 3, prem = -50 + rnd() * 150, p = rnd() < .5 ? 'Milho' : 'Soja';
    const r = paridade({ produto: p, cbot: String(cbot.toFixed(2)), dolar: dol.toFixed(4), premio: prem.toFixed(2) });
    const esp = (+cbot.toFixed(2) + +prem.toFixed(2)) / 100 * +dol.toFixed(4) * (p === 'Milho' ? 39.3683 : 36.7437);
    assert(Math.abs(r.portoTon.toNumber() - esp) < 1e-6); assert(Math.abs(r.portoSc.toNumber() - esp * .06) < 1e-6);
    const compra = (50 + rnd() * 200).toFixed(2), m = (rnd() * 20).toFixed(1), ic = (rnd() * 18).toFixed(1), ext = (rnd() * 9).toFixed(1);
    const pv = precoVenda({ compra, margem: { modo: 'dentro', valor: m }, impostos: [{ id: 'icms', nome: 'ICMS', aliq: ic, modo: 'dentro' }, { id: 'cbs', nome: 'CBS', aliq: ext, modo: 'fora' }], externosSobreIcms: rnd() < .5 });
    assert(pv.venda.gte(pv.precoInterno) && pv.precoInterno.gte(C.parseBR(compra)));
    const centavos = pv.venda.mul(100); assert(centavos.d === 1n); // múltiplo exato de centavo
    const somaLinhas = pv.linhas.concat(pv.externos).reduce((a, l) => a.add(l.v), C.ZERO).add(pv.arredondamento);
    assert(somaLinhas.eq(pv.venda), 'soma das parcelas + arredondamento = venda');
  }
});
console.log(ok + ' grupos de testes passaram' + (process.exitCode ? ' (HÁ FALHAS)' : ''));
