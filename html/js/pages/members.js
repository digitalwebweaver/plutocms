/* Members directory */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, $$ = A.$$, esc = A.esc, ph = A.ph;
  var params = new URLSearchParams(location.search);
  var state = { cat: params.get('cat') || 'All', q: params.get('q') || '', ltOnly: false, sort: 'role', view: 'cards' };
  var cats = ['All'];
  D.members.forEach(function (m) { if (cats.indexOf(m.category) < 0) cats.push(m.category); });
  var count = function (c) { return c === 'All' ? D.members.length : D.members.filter(function (m) { return m.category === c; }).length; };
  $('#sMembers').textContent = D.members.length;
  $('#sCats').textContent = cats.length - 1;
  $('#sLT').textContent = A.LT.length;
  $('#dirSearch').value = state.q;

  function renderCats() {
    $('#sideCats').innerHTML = cats.map(function (c) {
      return '<button type="button" class="fopt' + (state.cat === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '"><span>' + I(c === 'All' ? 'grid' : A.catIcon(c)) + '</span>' + esc(c) + '<small>' + count(c) + '</small></button>';
    }).join('');
    $('#mobileCats').innerHTML = cats.map(function (c) {
      return '<button type="button" class="chipf' + (state.cat === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '"><span>' + I(c === 'All' ? 'grid' : A.catIcon(c)) + '</span>' + esc(c) + ' <small>' + count(c) + '</small></button>';
    }).join('');
  }
  var roleRank = { 'President': 0, 'Vice-President': 1, 'Secretary Treasurer': 2 };
  function render() {
    var q = state.q.trim().toLowerCase();
    var list = D.members.filter(function (m) {
      return (state.cat === 'All' || m.category === state.cat) && (!state.ltOnly || m.lt) &&
        (!q || (m.name + ' ' + m.business + ' ' + m.specialty + ' ' + m.category + ' ' + m.about).toLowerCase().indexOf(q) > -1);
    });
    list.sort(function (a, b) {
      if (state.sort === 'az') return a.name.replace(/^Dr\.\s*/, '').localeCompare(b.name.replace(/^Dr\.\s*/, ''));
      if (state.sort === 'cat') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
      var ra = a.role in roleRank ? roleRank[a.role] : 9, rb = b.role in roleRank ? roleRank[b.role] : 9;
      return ra - rb;
    });
    A.visibleIds = list.map(function (m) { return m.id; });
    var grid = $('#dirGrid');
    grid.classList.toggle('is-compact', state.view === 'compact');
    grid.innerHTML = list.map(function (m, i) {
      var cl = A.contactLinks(m);
      return '<article class="dcard" style="animation-delay:' + Math.min(i * 50, 400) + 'ms">' +
        '<div class="dcard__head"><button class="dcard__av" type="button" data-open="' + m.id + '" data-list="members" aria-label="Quick view ' + esc(m.name) + '">' + ph(m) + '</button>' +
        '<div class="dcard__id">' + (m.lt ? '<span class="badge">' + I('star') + esc(m.role) + '</span>' : '<span class="dcard__member">' + I('users') + 'Member</span>') +
        '<a class="dcard__name" href="' + A.profileUrl(m) + '">' + esc(m.name) + '</a><span class="dcard__biz">' + A.bizLogo(m, 'blogo--xs') + '<span>' + esc(m.business) + '</span></span></div>' +
        '<button class="dcard__share" type="button" data-share="' + m.id + '" aria-label="Share ' + esc(m.name) + '">' + I('share') + '</button></div>' +
        '<div class="dcard__body"><div class="dcard__tags"><span class="dcard__tag">' + I(A.catIcon(m.category)) + esc(m.specialty) + '</span>' + (m.specialty !== m.category ? '<span class="dcard__tag dcard__tag--soft">' + esc(m.category) + '</span>' : '') + '</div>' +
        '<p class="dcard__about">' + esc(m.about) + '</p>' +
        '<p class="dcard__refer"><b>' + I('handshake') + 'Good referral</b>' + esc(m.refer) + '</p></div>' +
        (cl.primary || cl.social ? '<div class="dcard__contact"><div class="cbtns">' + cl.primary + '</div>' + (cl.social ? '<div class="sbtns">' + cl.social + '</div>' : '') + '</div>' : '') +
        '<div class="dcard__foot"><a class="dcard__link" href="' + A.profileUrl(m) + '">View full profile ' + I('arrow') + '</a>' +
        '<button class="dcard__link dcard__link--muted" type="button" data-intro="' + m.id + '">' + I('handshake') + 'Request intro</button></div></article>';
    }).join('');
    $('#dirCount').innerHTML = 'Showing <b>' + list.length + '</b> of ' + D.members.length + ' members' + (state.cat !== 'All' ? ' in <b>' + esc(state.cat) + '</b>' : '');
    $('#dirEmpty').hidden = list.length > 0;
  }
  renderCats(); render();

  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-cat]');
    if (c) { state.cat = c.dataset.cat; renderCats(); render(); return; }
    var i = e.target.closest('[data-intro]');
    if (i) { A.requestIntro(A.byId(i.dataset.intro)); return; }
    var s = e.target.closest('[data-share]');
    if (s) A.share(A.byId(s.dataset.share));
  });
  $('#dirSearch').addEventListener('input', function (e) { state.q = e.target.value; render(); });
  $('#dirSort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
  $('#ltOnly').addEventListener('change', function (e) { state.ltOnly = e.target.checked; render(); });
  $$('.seg__btn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.view = b.dataset.view;
      $$('.seg__btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      render();
    });
  });
  $('#dirClear').addEventListener('click', function () {
    state.cat = 'All'; state.q = ''; state.ltOnly = false;
    $('#dirSearch').value = ''; $('#ltOnly').checked = false; renderCats(); render();
  });
})();
