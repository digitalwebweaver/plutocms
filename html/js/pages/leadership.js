/* Leadership page */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, $$ = A.$$, esc = A.esc, ph = A.ph;
  function pcard(m, gold) {
    return '<button class="pcard" type="button" data-open="' + m.id + '" data-list="leaders"><span class="pcard__avatar">' + ph(m) + '</span>' +
      '<span class="badge pcard__role' + (gold ? '' : ' badge--blue') + '">' + I(gold ? 'star' : 'award') + esc(m.role) + '</span>' +
      '<span class="pcard__name">' + esc(m.name) + '</span><span class="pcard__biz">' + esc(m.business) + '</span>' +
      '<span class="mcard__cta">View profile ' + I('arrow') + '</span></button>';
  }
  $('#orgDirectors').innerHTML = D.directors.map(function (m) { return pcard(m, false); }).join('');
  $('#orgLT').innerHTML = A.LT.map(function (m) { return pcard(m, true); }).join('');

  $('#lprofiles').innerHTML = A.LEADERS.map(function (m, i) {
    return '<article class="lprof reveal" style="--d:' + (i % 2 * .1) + 's"><div class="lprof__img">' + ph(m) + '</div><div class="lprof__body">' +
      '<span class="badge' + (m.category === 'Leadership' ? ' badge--blue' : '') + '">' + I('award') + esc(m.role) + '</span>' +
      '<h3 class="lprof__name">' + esc(m.name) + '</h3><span class="lprof__biz">' + esc(m.business) + ' · ' + esc(m.specialty) + '</span>' +
      '<p class="lprof__about">' + esc(m.about) + '</p><div class="lprof__actions">' +
      '<a class="btn btn--primary btn--sm" href="' + A.profileUrl(m) + '">View profile <span class="btn__ic">' + I('arrow') + '</span></a>' +
      '<button class="btn btn--secondary btn--sm" type="button" data-intro="' + m.id + '">Request intro</button></div></div></article>';
  }).join('');
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-intro]'); if (b) A.requestIntro(A.byId(b.dataset.intro)); });

  var tabs = $('#msgTabs'), card = $('#msgCard');
  tabs.innerHTML = D.messages.map(function (m, i) {
    return '<button class="mtab' + (i === 0 ? ' is-active' : '') + '" type="button" role="tab" data-i="' + i + '"><span class="stack">' +
      m.people.map(function (id) { return ph(A.byId(id)); }).join('') + '</span>' + esc(m.tab) + '</button>';
  }).join('');
  function show(i) {
    var m = D.messages[i];
    $$('.mtab', tabs).forEach(function (t, j) { t.classList.toggle('is-active', j === i); t.setAttribute('aria-selected', j === i); });
    card.innerHTML = '<div class="msg__card"><div class="msg__people"><p class="label label--light">' + esc(m.title) + '</p>' +
      m.people.map(function (id) { var p = A.byId(id); return '<button class="msg__person" type="button" data-open="' + p.id + '" data-list="leaders">' + ph(p) + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '</small></span></button>'; }).join('') +
      '</div><div class="msg__body"><span class="msg__quote">' + I('quote') + '</span><h3>' + esc(m.title) + '</h3>' +
      m.paragraphs.map(function (p) { return p.charAt(0) === '!' ? '<p class="msg__hl">\u201C' + esc(p.slice(1)) + '\u201D</p>' : '<p>' + esc(p) + '</p>'; }).join('') +
      '<div class="msg__sign"><span class="stack">' + m.people.map(function (id) { return ph(A.byId(id)); }).join('') + '</span><span class="msg__sign__txt"><b>' + esc(m.sign) + '</b><small>' + esc(m.signRole) + '</small></span></div></div></div>';
  }
  tabs.addEventListener('click', function (e) { var t = e.target.closest('.mtab'); if (t) show(+t.dataset.i); });
  show(0);
})();
