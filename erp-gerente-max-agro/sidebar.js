/* Sidebar GerenteMAX: expansão por hover (overlay), indicador deslizante e acordeão. Só mexe em classes de #sb. */
(function () {
  'use strict';
  const sb = document.getElementById('sb'); if (!sb) return;
  const mqD = window.matchMedia('(min-width:901px)');
  let tOpen = null, tClose = null;
  const clr = () => { clearTimeout(tOpen); clearTimeout(tClose); tOpen = tClose = null; };
  const expandNow = () => { clr(); if (mqD.matches) { sb.classList.add('ex'); track(); } };
  const expand = () => { clearTimeout(tClose); tClose = null; if (!mqD.matches || sb.classList.contains('ex')) return; clearTimeout(tOpen); tOpen = setTimeout(expandNow, 80); };
  const collapseNow = () => { clr(); sb.classList.remove('ex'); track(); };
  const collapse = () => { clearTimeout(tOpen); tOpen = null; clearTimeout(tClose); tClose = setTimeout(collapseNow, 250); };

  sb.addEventListener('mouseenter', expand);
  sb.addEventListener('mouseleave', collapse);
  sb.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) expandNow(); });
  sb.addEventListener('focusout', e => { if (!sb.contains(e.relatedTarget)) collapse(); });
  sb.addEventListener('keydown', e => {
    if (e.key === 'Escape') { collapseNow(); if (sb.contains(document.activeElement)) document.activeElement.blur(); sb.classList.remove('open'); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && (e.target.classList.contains('it') || e.target.classList.contains('sub'))) { e.preventDefault(); e.target.click(); }
  });

  /* mobile/tablet: toque fora fecha */
  const bd = document.createElement('div'); bd.id = 'sbbd'; document.body.appendChild(bd);
  bd.addEventListener('click', () => sb.classList.remove('open'));

  /* acordeão: estado preservado entre renderizações */
  window.SB_OPEN = window.SB_OPEN || {};
  window.sbTog = function (a) {
    const g = a.parentElement, k = a.dataset.r, on = !g.classList.contains('open');
    g.classList.toggle('open', on); a.setAttribute('aria-expanded', on); window.SB_OPEN[k] = on; track();
  };

  /* indicador vertical: único elemento que desliza até o botão ativo */
  const ind = document.createElement('i'); ind.id = 'sbind'; document.body.appendChild(ind);
  let raf = null, first = true;
  function place() {
    const a = sb.querySelector('a.on:not(.sub)') || sb.querySelector('a.sub.on');
    const vis = a && (mqD.matches || sb.classList.contains('open'));
    if (!vis) { ind.classList.remove('on'); return; }
    const r = a.getBoundingClientRect(), s = sb.getBoundingClientRect();
    const y = Math.max(s.top, Math.min(s.bottom - 24, r.top + (r.height - 24) / 2));
    ind.style.transform = 'translateY(' + y + 'px)';
    ind.classList.add('on');
    if (first) { first = false; requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.add('rdy'))); }
  }
  /* acompanha a posição real do botão durante transições (abertura de submenus, expansão) */
  function track() { const t0 = performance.now(); cancelAnimationFrame(raf); (function f(t) { place(); if (t - t0 < 480) raf = requestAnimationFrame(f); })(t0); }
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(track); }).observe(sb, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  sb.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);
  mqD.addEventListener && mqD.addEventListener('change', () => { collapseNow(); sb.classList.remove('open'); place(); });
  const syncBd = () => bd.classList.toggle('on', sb.classList.contains('open'));
  new MutationObserver(syncBd).observe(sb, { attributes: true, attributeFilter: ['class'] });
  track();
  window.SidebarHover = { expand: expandNow, collapse: collapseNow, place };
})();
