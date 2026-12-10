/* Contact page — form modes + FAQ */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, $$ = A.$$, esc = A.esc;
  var modes = {
    visit: { title: 'Request a seat at the next meeting', btn: 'Request a seat' },
    enquiry: { title: 'Send us a question', btn: 'Send message' }
  };
  function setMode(k) {
    $$('#formTabs button').forEach(function (b) { b.classList.toggle('is-active', b.dataset.mode === k); });
    $$('[data-mode-field]').forEach(function (f) {
      var on = f.dataset.modeField === k; f.hidden = !on;
      $$('textarea', f).forEach(function (t) { if (on) t.setAttribute('required', ''); else t.removeAttribute('required'); });
    });
    $('#formTitle').textContent = modes[k].title;
    $('#formBtn').textContent = modes[k].btn;
  }
  $('#formTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
  setMode('visit');

  $('#faq').innerHTML = D.faqs.map(function (f, i) {
    return '<div class="faq__item reveal' + (i === 0 ? ' is-open' : '') + '"><button class="faq__q" type="button" aria-expanded="' + (i === 0) + '"><span>' + esc(f.q) + '</span><span>' + I('plus') + '</span></button>' +
      '<div class="faq__a"><div><p>' + esc(f.a) + '</p></div></div></div>';
  }).join('');
  $('#faq').addEventListener('click', function (e) {
    var q = e.target.closest('.faq__q'); if (!q) return;
    var item = q.parentElement, open = !item.classList.contains('is-open');
    $$('.faq__item').forEach(function (x) { x.classList.remove('is-open'); x.firstElementChild.setAttribute('aria-expanded', 'false'); });
    if (open) { item.classList.add('is-open'); q.setAttribute('aria-expanded', 'true'); }
  });
})();
