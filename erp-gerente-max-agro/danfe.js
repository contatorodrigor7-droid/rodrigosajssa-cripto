'use strict';
/* ===== DANFE: modelo único usado na tela (HTML) e no PDF ===== */
window._danfeCur = null;
window._dl = null;
try { if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { window._dl = d; }, () => {}); } catch (e) {}

function parcDe(n){
  if (n.parcPrev) return n.parcPrev;
  return DB.titulos.filter(t => t.nfId === n.id).map(t => ({ venc: t.venc, valor: t.valor }));
}
function danfeModel(n){
  const e = n.emit || {}, ent = n.dir === 'E', emp = DB.empresa;
  const d = ent ? { razao: emp.razao, cnpj: emp.cnpj, ie: emp.ie, end: emp.end, cidade: emp.cidade, uf: emp.uf, cep: emp.cep } : (n.dest || {});
  const ex = !ent && d.pais && d.pais !== 'BR';
  const sn = n.regime ? n.regime === 'SN' : regime() === 'SN';
  const sum = f => n.itens.reduce((a, i) => a + f(i), 0);
  const bc = sum(i => i.imp.vBC), ic = sum(i => i.imp.vICMS), tp = sum(i => i.vProd), kg = sum(i => (i.kg && i.un !== 'UN' ? i.kg : 0));
  const pc = parcDe(n);
  const tt = n.totais || {};
  const money = v => nf(v);
  const ender = (x) => [x.end, x.nro].filter(Boolean).join(', ');
  const hora = n.hora || '—';
  const sections = [
    { rows: [[{ l: 'NATUREZA DA OPERAÇÃO', v: n.natOp || '', w: 3.4 }, { l: 'PROTOCOLO DE AUTORIZAÇÃO DE USO', v: n.prot || '—', w: 2 }]] },
    { rows: [[{ l: 'INSCRIÇÃO ESTADUAL', v: e.ie || '', w: 2 }, { l: 'INSC. EST. DO SUBST. TRIBUTÁRIO', v: '', w: 2 }, { l: 'CNPJ', v: fmtCnpj(e.cnpj), w: 2 }]] },
    { title: 'DESTINATÁRIO/REMETENTE', rows: [
      [{ l: 'NOME/RAZÃO SOCIAL', v: d.razao || d.nome || '', w: 5 }, { l: 'CNPJ/CPF', v: ex ? 'EXTERIOR — ' + (d.paisNome || '') : fmtCnpj(d.cnpj), w: 2.2 }, { l: 'DATA DA EMISSÃO', v: fdate(n.emissao), w: 1.4 }],
      [{ l: 'ENDEREÇO', v: ender(d), w: 4 }, { l: 'BAIRRO/DISTRITO', v: d.bairro || '', w: 2 }, { l: 'CEP', v: d.cep || '', w: 1.2 }, { l: 'DATA DA ENTRADA/SAÍDA', v: fdate(n.emissao), w: 1.4 }],
      [{ l: 'MUNICÍPIO', v: d.cidade || '', w: 3 }, { l: 'UF', v: d.uf || '', w: .6 }, { l: 'FONE/FAX', v: '', w: 1.6 }, { l: 'INSCRIÇÃO ESTADUAL', v: d.ie || '', w: 2 }, { l: 'HORA DA ENTRADA/SAÍDA', v: hora, w: 1.4 }]] },
    { title: 'FATURA', rows: [[{ l: '', v: pc.length ? pc.map((p, i) => (i + 1) + '/' + pc.length + ' — venc. ' + fdate(p.venc) + ' — R$ ' + money(p.valor)).join('     ') : 'Sem duplicatas', w: 1 }]] },
    { title: 'CÁLCULO DO IMPOSTO', rows: [
      [{ l: 'BASE DE CÁLCULO DO ICMS', v: money(bc), a: 'r' }, { l: 'VALOR DO ICMS', v: money(ic), a: 'r' }, { l: 'BASE DE CÁLC. ICMS SUBST.', v: '0,00', a: 'r' }, { l: 'VALOR DO ICMS SUBST.', v: money(tt.vST || 0), a: 'r' }, { l: 'VALOR TOTAL DOS PRODUTOS', v: money(tp), a: 'r' }],
      [{ l: 'VALOR DO FRETE', v: money(tt.vFrete || 0), a: 'r' }, { l: 'VALOR DO SEGURO', v: money(tt.vSeg || 0), a: 'r' }, { l: 'DESCONTO', v: money(tt.vDesc || 0), a: 'r' }, { l: 'OUTRAS DESP. ACESSÓRIAS', v: money(tt.vOutro || 0), a: 'r' }, { l: 'VALOR DO IPI', v: money(tt.vIPI || 0), a: 'r' }, { l: 'VALOR TOTAL DA NOTA', v: money(n.vNF), a: 'r', b: 1 }]] },
    { title: 'TRANSPORTADOR/VOLUMES TRANSPORTADOS', rows: [[{ l: 'FRETE POR CONTA', v: '9 - Sem ocorrência de transporte', w: 3 }, { l: 'QUANTIDADE', v: String(n.itens.length), w: 1, a: 'r' }, { l: 'PESO BRUTO (KG)', v: nf(kg), w: 1.4, a: 'r' }, { l: 'PESO LÍQUIDO (KG)', v: nf(kg), w: 1.4, a: 'r' }]] }
  ];
  const head = ['CÓDIGO', 'DESCRIÇÃO DO PRODUTO/SERVIÇO', 'NCM/SH', sn ? 'CSOSN' : 'CST', 'CFOP', 'UN', 'QTD', 'V. UNIT.', 'V. TOTAL', 'BC ICMS', 'V. ICMS', 'ALÍQ.'];
  const body = n.itens.map(i => { const p = prodById(i.prodId); return [p ? p.cod : '', i.desc, i.ncm, i.imp.icmsCst, i.cfop, i.un, nq(i.qtd), nf(i.vUn, 4), nf(i.vProd), nf(i.imp.vBC), nf(i.imp.vICMS), nf(i.imp.aliq, 1)]; });
  const lotes = [...new Set(n.itens.map(i => i.lote).filter(Boolean))];
  const adic = ((n.infAdic || '') + (lotes.length ? ' Lote(s): ' + lotes.join(', ') + '.' : '')).trim();
  return { n, e, ent, sections, head, body, adic, emitLines: [e.nome || e.razao || '', [ender(e), e.bairro].filter(Boolean).join(' - '), [e.cep, e.cidade && (e.cidade + '/' + (e.uf || ''))].filter(Boolean).join(' - '), 'CNPJ ' + fmtCnpj(e.cnpj) + (e.ie ? ' · IE ' + e.ie : '')].filter(x => x && x !== 'CNPJ '), chave: (n.chave || '').replace(/(\d{4})(?=\d)/g, '$1 ').trim(), numTxt: 'Nº ' + (n.num || '—') + '\nSÉRIE ' + (n.serie || '—') };
}

function danfeHTML(n){
  const m = danfeModel(n);
  const cell = c => '<div style="flex:' + (c.w || 1) + ';text-align:' + (c.a === 'r' ? 'right' : 'left') + '"><small>' + esc(c.l) + '</small><span' + (c.b ? ' class="bd"' : '') + '>' + esc(c.v) + '</span></div>';
  const sec = s => (s.title ? '<div class="dt">' + esc(s.title) + '</div>' : '') + s.rows.map(r => '<div class="dz">' + r.map(cell).join('') + '</div>').join('');
  return '<div class="danfe2"><div class="wm2">SIMULAÇÃO — SEM VALOR FISCAL</div>' +
    '<div class="dz hd"><div style="flex:3.3"><small>IDENTIFICAÇÃO DO EMITENTE</small><b>' + esc(m.emitLines[0]) + '</b>' + m.emitLines.slice(1).map(l => '<div>' + esc(l) + '</div>').join('') + '</div>' +
    '<div style="flex:1.7;text-align:center"><b style="font-size:15px">DANFE</b><div style="font-size:8px">Documento Auxiliar da Nota Fiscal Eletrônica</div><div class="es"><span>0 - ENTRADA<br>1 - SAÍDA</span><i>' + (m.ent ? 0 : 1) + '</i></div><b>' + esc(m.numTxt).replace('\n', '<br>') + '</b><div style="font-size:8px">FL 1/1</div></div>' +
    '<div style="flex:3.3"><small>CHAVE DE ACESSO</small><b style="word-break:break-all;font-size:10px">' + esc(m.chave || '— (gerada na emissão)') + '</b><div style="font-size:8px;margin-top:6px">Consulta de autenticidade no portal nacional da NF-e: www.nfe.fazenda.gov.br/portal</div>' + (m.n.dir === 'S' && m.n.chave ? '<div style="font-size:8px"><i>chave simulada</i></div>' : '') + '</div></div>' +
    m.sections.map(sec).join('') +
    '<div class="dt">DADOS DO PRODUTO/SERVIÇOS</div><table class="dzt"><tr>' + m.head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr>' + m.body.map(r => '<tr>' + r.map((c, i) => '<td' + (i >= 6 ? ' class="r"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</table>' +
    '<div class="dt">DADOS ADICIONAIS</div><div class="dz" style="min-height:90px"><div style="flex:3"><small>INFORMAÇÕES COMPLEMENTARES</small><span>' + esc(m.adic) + '</span></div><div style="flex:1.3"><small>RESERVADO AO FISCO</small></div></div></div>';
}

function danfePDF(n){
  const J = window.jspdf.jsPDF, doc = new J({ unit: 'mm', format: 'a4' }), m = danfeModel(n);
  const X = 8, W = 194; let y = 8;
  doc.setTextColor(238, 210, 210); doc.setFontSize(30); doc.setFont('helvetica', 'bold'); doc.text('SIMULAÇÃO — SEM VALOR FISCAL', 105, 150, { angle: 32, align: 'center' }); doc.setTextColor(0);
  doc.setLineWidth(0.2);
  const box = (x, yy, w, h) => doc.rect(x, yy, w, h);
  const cell = (x, yy, w, h, l, v, a, bold) => { box(x, yy, w, h); doc.setFont('helvetica', 'normal'); doc.setFontSize(5.5); if (l) doc.text(l, x + 1, yy + 2.3); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(8);
    const lines = doc.splitTextToSize(String(v || ''), w - 2); const ty = yy + (l ? 5.6 : 4.2); if (a === 'r') doc.text(lines[0] || '', x + w - 1, ty, { align: 'right' }); else doc.text(lines.slice(0, Math.max(1, Math.floor((h - (l ? 3 : 1)) / 3.2))), x + 1, ty); };
  // cabeçalho
  const hh = 30, w1 = 82, w2 = 34, w3 = W - w1 - w2;
  box(X, y, w1, hh); doc.setFontSize(5.5); doc.setFont('helvetica', 'normal'); doc.text('IDENTIFICAÇÃO DO EMITENTE', X + 1, y + 2.3);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); const nm = doc.splitTextToSize(m.emitLines[0], w1 - 3); doc.text(nm.slice(0, 3), X + 1.5, y + 7); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
  let ly = y + 7 + Math.min(3, nm.length) * 4 + 1; m.emitLines.slice(1).forEach(t => { doc.splitTextToSize(t, w1 - 3).slice(0, 2).forEach(s => { doc.text(s, X + 1.5, ly); ly += 3.4; }); });
  box(X + w1, y, w2, hh); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('DANFE', X + w1 + w2 / 2, y + 7, { align: 'center' }); doc.setFontSize(5.5); doc.setFont('helvetica', 'normal');
  doc.text(doc.splitTextToSize('Documento Auxiliar da Nota Fiscal Eletrônica', w2 - 3), X + w1 + w2 / 2, y + 10.5, { align: 'center' });
  doc.setFontSize(6.5); doc.text('0 - ENTRADA', X + w1 + 2, y + 17); doc.text('1 - SAÍDA', X + w1 + 2, y + 20); box(X + w1 + w2 - 11, y + 14.5, 8, 7); doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.text(m.ent ? '0' : '1', X + w1 + w2 - 7, y + 19.7, { align: 'center' });
  doc.setFontSize(8); doc.text('Nº ' + (m.n.num || '—'), X + w1 + w2 / 2, y + 25, { align: 'center' }); doc.text('SÉRIE ' + (m.n.serie || '—') + ' · FL 1/1', X + w1 + w2 / 2, y + 28.5, { align: 'center' });
  box(X + w1 + w2, y, w3, hh); doc.setFontSize(5.5); doc.setFont('helvetica', 'normal'); doc.text('CHAVE DE ACESSO', X + w1 + w2 + 1, y + 2.3); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(doc.splitTextToSize(m.chave || '— (gerada na emissão)', w3 - 3), X + w1 + w2 + 1.5, y + 7);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.text(doc.splitTextToSize('Consulta de autenticidade no portal nacional da NF-e www.nfe.fazenda.gov.br/portal' + (m.n.dir === 'S' && m.n.chave ? ' (chave simulada)' : ''), w3 - 3), X + w1 + w2 + 1.5, y + 18);
  y += hh;
  m.sections.forEach(s => {
    if (s.title) { doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.text(s.title, X, y + 3); y += 3.6; }
    s.rows.forEach(r => { const tot = r.reduce((a, c) => a + (c.w || 1), 0); let x = X; const h = 8.2; r.forEach(c => { const w = W * (c.w || 1) / tot; cell(x, y, w, h, c.l, c.v, c.a, c.b); x += w; }); y += h; });
  });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.text('DADOS DO PRODUTO/SERVIÇOS', X, y + 3); y += 3.6;
  const cw = [12, 54, 16, 11, 10, 7, 15, 15, 17, 15, 14, 8];
  const colStyles = {}; cw.forEach((w, i) => { colStyles[i] = { cellWidth: w, halign: i >= 6 ? 'right' : 'left' }; });
  if (typeof doc.autoTable === 'function') doc.autoTable({ startY: y, head: [m.head], body: m.body, margin: { left: X, right: X, bottom: 12 }, theme: 'grid', tableWidth: W, styles: { fontSize: 6.5, cellPadding: 1, lineColor: 0, lineWidth: 0.15, textColor: 0 }, headStyles: { fillColor: [238, 238, 238], textColor: 0, fontStyle: 'bold', fontSize: 6 }, columnStyles: colStyles });
  y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 20) + 3;
  if (y + 45 > 287) { doc.addPage(); y = 10; }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.text('DADOS ADICIONAIS', X, y + 3); y += 3.6;
  const ah = 42, aw = W * 0.7; box(X, y, aw, ah); box(X + aw, y, W - aw, ah); doc.setFont('helvetica', 'normal'); doc.setFontSize(5.5); doc.text('INFORMAÇÕES COMPLEMENTARES', X + 1, y + 2.3); doc.text('RESERVADO AO FISCO', X + aw + 1, y + 2.3);
  doc.setFontSize(7); doc.text(doc.splitTextToSize(m.adic, aw - 3).slice(0, 12), X + 1.5, y + 6);
  doc.setFontSize(6); doc.setTextColor(120); doc.text('Documento gerado pelo simulador ERP Gerente Max Agro — sem valor fiscal.', X, 292); doc.setTextColor(0);
  return doc;
}
async function baixarPDF(){
  const n = window._danfeCur; if (!n) return;
  if (!window.jspdf) { toast('A biblioteca de PDF não carregou. Verifique a conexão e tente de novo.', 'err'); return; }
  try {
    const doc = danfePDF(n), buf = doc.output('arraybuffer');
    const dl = window._dl || (window.claude && window.claude.use ? await window.claude.use('downloads') : null);
    if (!dl) { toast('Download indisponível nesta visualização. Abra o artefato no navegador.', 'err'); return; }
    await dl.save({ filename: 'DANFE-' + (n.dir === 'E' ? 'entrada' : 'saida') + '-' + String(n.num || 'previa').replace(/[^\w-]/g, '') + '.pdf', data: buf });
    toast('PDF do DANFE salvo.');
  } catch (e) { if (e && e.code === 'declined') return; toast('Não foi possível gerar o PDF' + (e && e.message ? ': ' + e.message : '.'), 'err'); }
}
function danfeModal(n, extra){
  window._danfeCur = n;
  modal('<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px"><div style="flex:1;min-width:0">' + (extra || '') + '</div><button type="button" class="btn" aria-label="Fechar janela" title="Fechar" onclick="closeModal()" style="flex:none;width:32px;height:32px;padding:0;font-size:18px;line-height:1;border-radius:50%">&times;</button></div>' +
    '<div class="tw">' + danfeHTML(n) + '</div><div class="mf" style="justify-content:flex-end;gap:10px"><button class="btn" style="min-width:110px" onclick="closeModal()">Fechar</button><button class="btn pri" style="min-width:130px" onclick="baixarPDF()">Baixar PDF</button></div>', true);
}
function verNota(id){ const n = DB.notas.find(x => x.id === id); if (n && n.dir === 'E') docNotaModal(n); else danfeModal(n); }
