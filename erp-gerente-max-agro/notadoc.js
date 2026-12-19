'use strict';
/* ===== Lançamento da NF-e de entrada em formato de documento =====
   Um único modelo (notaDocModel) alimenta a tela (HTML) e o PDF. Mostra o que veio no XML,
   o que foi lançado no sistema e o que foi alterado em cada item. Simulação sem valor fiscal. */
function notaDocModel(n){
  const tt = n.totais || {}, fd = n.fornDoc || {}, e = n.emit || {};
  const vz = '—', mn = v => 'R$ ' + nf(v || 0), reg = { SN: 'Simples Nacional', LP: 'Lucro Presumido', LR: 'Lucro Real' }[n.regime] || vz;
  const label = n.num + '/' + n.serie, alts = [], blocos = [], forn = fd.razao || e.nome || n.parceiro || vz;
  const resumo = [['Nota fiscal', 'Nº ' + n.num + ' · Série ' + n.serie + ' · emissão ' + fdate(n.emissao) + (n.hora ? ' · lançada às ' + n.hora : '')],
    ['Fornecedor', forn + ' · CNPJ ' + (fmtCnpj(fd.cnpj || e.cnpj) || vz) + ' · ' + ([fd.cidade || e.cidade, fd.uf || e.uf || n.uf].filter(Boolean).join('/') || vz)],
    ['Natureza da operação', n.natOp || vz], ['Regime e conferente', reg + ' · conferente: ' + (n.conferente || vz)],
    ['Valor total da nota', mn(n.vNF)]];
  const ex = [['frete', tt.vFrete], ['seguro', tt.vSeg], ['outras despesas', tt.vOutro], ['IPI', tt.vIPI], ['ICMS ST', tt.vST]].filter(x => x[1]).map(x => x[0] + ' ' + mn(x[1]));
  if (tt.vDesc) ex.push('desconto − ' + mn(tt.vDesc));
  if (ex.length) resumo.push(['Composição', 'produtos ' + mn(tt.vProd != null ? tt.vProd : tt.produtos) + ' + ' + ex.join(' + ')]);
  resumo.push(['Custo de aquisição', mn(tt.custoAquisicao)]);
  blocos.push({ t: '1. Resumo do lançamento', k: 'kv', rows: resumo });
  if (n.totEditado) alts.push('Totais da nota recalculados após a edição de itens.');
  if (tt.vNFcalculado != null && Math.abs((tt.vNFcalculado || 0) - (n.vNF || 0)) > 0.005) alts.push('O vNF informado (' + mn(n.vNF) + ') difere do calculado (' + mn(tt.vNFcalculado) + '); o valor informado foi mantido.');
  const linhas = n.itens.map((i, k) => {
    const d = i.doc || {}, x0 = d.xml0, imp = i.imp || {}, p = prodById(i.prodId), grao = d.grao !== undefined ? d.grao : !!(p && p.grao), nome = d.prodNome || i.desc, no = String(k + 1).padStart(2, '0');
    const alt = [], inc = [];
    if (x0 && Math.abs(x0.qtd - i.qtd) > 1e-9) alt.push('quantidade de ' + nq(x0.qtd) + ' para ' + nq(i.qtd) + ' ' + i.un);
    if (x0 && Math.abs(x0.vUn - i.vUn) > 1e-9) alt.push('valor unitário de ' + nf(x0.vUn, 4) + ' para ' + nf(i.vUn, 4));
    if (x0 && Math.abs(x0.vProd - i.vProd) > 0.005) alt.push('total de ' + mn(x0.vProd) + ' para ' + mn(i.vProd));
    if (d.descXml && d.descXml.trim().toLowerCase() !== String(nome).trim().toLowerCase()) alt.push('descrição "' + d.descXml + '" vinculada ao cadastro');
    if (i.cfopOrig && i.cfopOrig !== i.cfop) alt.push('CFOP ' + i.cfopOrig + ' → ' + i.cfop);
    if (d.umid !== '' && d.umid != null) inc.push('umidade ' + nf(d.umid, 1) + '%');
    if (d.safra) inc.push('safra ' + d.safra);
    if (d.grupo) inc.push('grupo ' + d.grupo);
    if (i.lote) inc.push('lote ' + i.lote);
    if (i.vAdic) inc.push('rateio de despesas ' + mn(i.vAdic));
    if (d.assoc) inc.push('produto associado');
    const al = (i.alloc || []).map(a => localNome(a.local) + ' ' + kgf(a.kg) + (a.res ? ' (reservado ' + kgf(a.res) + ')' : '')).join('; ');
    if (alt.length) alts.push('Item ' + no + ' (' + nome + '): ' + alt.join('; ') + '.');
    if (inc.length) alts.push('Item ' + no + ' (' + nome + ') — informações incluídas: ' + inc.join(', ') + '.');
    return [no + ' · ' + nome, nq(i.qtd) + ' ' + i.un + (grao && i.kg && String(i.un).toUpperCase() !== 'KG' ? '\n' + kgf(i.kg) : ''), nf(i.vUn, 4) + '\n' + mn(i.vProd), (i.cfop || vz) + (d.opCodigo ? '\n' + d.opCodigo : ''), al || (grao ? 'Sem distribuição em silo' : 'Almoxarifado'), (alt.length ? 'Alterado: ' + alt.join('; ') : 'Sem alteração') + (inc.length ? '\nIncluído: ' + inc.join(', ') : '')];
  });
  blocos.push({ t: '2. Itens lançados', k: 'tab', head: ['Item', 'Quantidade', 'Valor (R$)', 'CFOP / operação', 'Destino em estoque', 'Alterações e inclusões'], rows: linhas, w: [20, 11, 13, 11, 20, 25] });
  const tit = DB.titulos.filter(t => t.nfId === n.id), somaT = tit.reduce((a, t) => a + (t.valor || 0), 0);
  blocos.push({ t: '3. Financeiro (contas a pagar)', k: 'tab', head: ['Parcela', 'Vencimento', 'Valor (R$)', 'Situação'],
    rows: tit.length ? tit.map(t => [t.parc, fdate(t.venc), nf(t.valor), t.status]).concat([['Total', '', nf(somaT), '']]) : [['Sem títulos', '', '', '']] });
  blocos.push({ t: '4. Alterações e informações incluídas', k: 'list', rows: alts.length ? alts : ['Nenhuma alteração em relação ao XML.'] });
  return { titulo: 'Relatório de lançamento de NF-e de entrada', sub: 'Nº ' + n.num + ' · Série ' + n.serie + ' · ' + forn, blocos };
}
function notaDocHTML(n){
  const m = notaDocModel(n), cor = s => s === 'Alterado' ? 'color:#b45309;font-weight:700' : (s === 'Convertido' || s === 'Cadastro') ? 'color:#1f5f8b' : s === 'Igual' ? 'color:var(--mut)' : '';
  const body = m.blocos.map(b => {
    let h = '<h4 style="margin:18px 0 6px;font-size:13px;color:var(--g);border-bottom:1px solid var(--bd);padding-bottom:4px">' + esc(b.t) + '</h4>';
    if (b.k === 'kv') h += '<table class="erpt nd-kv"><tbody>' + b.rows.map(r => '<tr><td style="width:34%;color:var(--mut)">' + esc(r[0]) + '</td><td style="word-break:break-word"><b>' + esc(r[1]) + '</b></td></tr>').join('') + '</tbody></table>';
    else if (b.k === 'cmp') h += '<table class="erpt"><thead><tr>' + b.head.map((x, i) => '<th' + (i === 3 ? ' class="c"' : '') + '>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + b.rows.map(r => '<tr><td style="color:var(--mut)">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td><b>' + esc(r[2]) + '</b></td><td class="c" style="' + cor(r[3]) + '">' + esc(r[3]) + '</td></tr>').join('') + '</tbody></table>';
    else if (b.k === 'tab') h += '<table class="erpt"><thead><tr>' + b.head.map((x, i) => '<th' + (b.w ? ' style="width:' + b.w[i] + '%"' : '') + '>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + b.rows.map(r => '<tr>' + r.map(c => '<td style="white-space:pre-line">' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    else h += '<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6">' + b.rows.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul>';
    return h; }).join('');
  return '<div class="notadoc" style="background:#fff;color:#1a1f1c;border:1px solid var(--bd);border-radius:6px;padding:28px 34px;max-height:64vh;overflow-y:auto;overflow-x:hidden"><style>.notadoc table{width:100%;min-width:0!important;table-layout:fixed}.notadoc td,.notadoc th{word-break:break-word;white-space:normal}</style><div style="text-align:center;border-bottom:2px solid var(--g);padding-bottom:10px"><div style="font-size:11px;letter-spacing:.08em;color:var(--mut)">SIMULAÇÃO — SEM VALOR FISCAL</div><h2 style="margin:4px 0 2px;font-size:20px">' + esc(m.titulo) + '</h2><div style="font-size:13px;color:var(--mut)">' + esc(m.sub) + '</div></div>' + body + '</div>';
}
function docNotaModal(n){
  window._docNota = n; window._danfeCur = n;
  modal('<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px"><div style="flex:1;min-width:0"><h3 style="margin:0">Lançamento da nota ' + esc(n.num) + '/' + esc(n.serie) + '</h3><div class="sm mut">Resumo do lançamento com as principais informações, alterações e inclusões. Use "Baixar PDF" para salvar.</div></div><button type="button" class="btn" aria-label="Fechar janela" title="Fechar" onclick="closeModal()" style="flex:none;width:32px;height:32px;padding:0;font-size:18px;line-height:1">✕</button></div>' +
    '<div style="margin-top:10px">' + notaDocHTML(n) + '</div><div class="mf" style="justify-content:flex-end;gap:10px"><button class="btn" onclick="danfeModal(window._docNota)">Ver DANFE</button><button class="btn" style="min-width:110px" onclick="closeModal()">Fechar</button><button class="btn pri" style="min-width:130px" onclick="baixarPDFDoc()">Baixar PDF</button></div>', true);
  const md = document.querySelector('.ov .md'); if (md) md.style.width = 'min(980px,100%)';
}
function notaDocPDF(n){
  const J = window.jspdf.jsPDF, doc = new J({ unit: 'mm', format: 'a4' }), m = notaDocModel(n), X = 14, W = 182; let y = 16;
  const ck = h => { if (y + h > 280) { doc.addPage(); y = 16; } };
  doc.setFontSize(7.5); doc.setTextColor(120); doc.setFont('helvetica', 'normal'); doc.text('SIMULAÇÃO — SEM VALOR FISCAL', 105, y, { align: 'center' }); y += 6;
  doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(m.titulo, 105, y, { align: 'center' }); y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(doc.splitTextToSize(m.sub, W)[0] || '', 105, y, { align: 'center' }); y += 3; doc.setLineWidth(0.5); doc.line(X, y, X + W, y); y += 6;
  m.blocos.forEach(b => {
    ck(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(31, 122, 61); doc.text(b.t, X, y); doc.setTextColor(0); y += 2;
    const base = { startY: y, margin: { left: X, right: X, bottom: 14 }, theme: 'grid', styles: { fontSize: 8, cellPadding: 1.4, lineColor: [200, 205, 202], lineWidth: 0.15, textColor: 0 }, headStyles: { fillColor: [238, 240, 238], textColor: 0, fontStyle: 'bold' } };
    if (b.k === 'list') { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); y += 4; b.rows.forEach(r => { const ls = doc.splitTextToSize('• ' + r, W - 2); ck(ls.length * 4 + 2); doc.text(ls, X + 1, y); y += ls.length * 4 + 1; }); y += 3; return; }
    if (typeof doc.autoTable !== 'function') { y += 4; return; }
    if (b.k === 'kv') doc.autoTable(Object.assign(base, { body: b.rows, columnStyles: { 0: { cellWidth: 62, textColor: [90, 96, 92] }, 1: { fontStyle: 'bold' } } }));
    else if (b.k === 'cmp') doc.autoTable(Object.assign(base, { head: [b.head], body: b.rows, columnStyles: { 0: { cellWidth: 52, textColor: [90, 96, 92] }, 2: { fontStyle: 'bold' }, 3: { cellWidth: 22, halign: 'center' } },
      didParseCell: d => { if (d.section === 'body' && d.column.index === 3 && d.cell.raw === 'Alterado') { d.cell.styles.textColor = [180, 83, 9]; d.cell.styles.fontStyle = 'bold'; } } }));
    else { const cs = {}; if (b.w) b.w.forEach((p, i) => { cs[i] = { cellWidth: W * p / 100 }; }); doc.autoTable(Object.assign(base, { head: [b.head], body: b.rows, columnStyles: cs })); }
    y = doc.lastAutoTable.finalY + 6;
  });
  const pg = doc.internal.getNumberOfPages(); for (let i = 1; i <= pg; i++) { doc.setPage(i); doc.setFontSize(7); doc.setTextColor(120); doc.text('Documento gerado pelo simulador ERP Gerente Max Agro — sem valor fiscal. Página ' + i + '/' + pg, X, 291); }
  return doc;
}
async function baixarPDFDoc(){
  const n = window._docNota; if (!n) return;
  if (!window.jspdf) { toast('A biblioteca de PDF não carregou. Verifique a conexão e tente de novo.', 'err'); return; }
  try {
    const doc = notaDocPDF(n), buf = doc.output('arraybuffer');
    const dl = window._dl || (window.claude && window.claude.use ? await window.claude.use('downloads') : null);
    if (!dl) { toast('Download indisponível nesta visualização. Abra o artefato no navegador.', 'err'); return; }
    await dl.save({ filename: 'Lancamento-NFe-entrada-' + String(n.num || 'previa').replace(/[^\w-]/g, '') + '.pdf', data: buf });
    toast('PDF do lançamento salvo.');
  } catch (e) { if (e && e.code === 'declined') return; toast('Não foi possível gerar o PDF' + (e && e.message ? ': ' + e.message : '.'), 'err'); }
}
