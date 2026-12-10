/* =========================================================
   LVB Pluto — Home page
   ========================================================= */
(function () {
  'use strict';
  var D = window.LVB, I = window.LVBIcon;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var isDesktop = function () { return window.matchMedia('(min-width: 900px)').matches; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var ALL = D.members.concat(D.directors);
  var byId = function (id) { return ALL.filter(function (m) { return m.id === id; })[0]; };
  var catIcon = function (c) { return D.categoryIcons[c] || 'briefcase'; };

  function ph(m, cls) {
    return '<span class="ph ' + (cls || '') + '" style="--bg:' + m.bg + '"><span>' + m.initials + '</span>' +
      (m.photo ? '<img src="' + m.photo + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span>';
  }

  LVBIconFill();

  /* ---------- Hero slider ---------- */
  (function slider() {
    var root = $('#slider'), slides = D.slides, cur = 0, timer = null, DUR = 6500;
    root.style.setProperty('--slide-dur', DUR + 'ms');
    $('#slides').innerHTML = slides.map(function (s, i) {
      return '<div class="slide' + (i === 0 ? ' is-active' : '') + '"><img src="' + s.img + '" alt="" ' + (i ? 'loading="lazy"' : '') + ' onerror="this.remove()"></div>';
    }).join('');
    $('#slideBars').innerHTML = slides.map(function (s, i) {
      return '<button class="sbar" type="button" data-i="' + i + '" aria-label="Slide ' + (i + 1) + '"><span>' + esc(s.kicker) + '</span><i></i></button>';
    }).join('');
    $('#slideTotal').textContent = pad(slides.length);
    var copy = $('#slideCopy');
    function show(i) {
      cur = (i + slides.length) % slides.length;
      $$('.slide', root).forEach(function (el, j) { el.classList.toggle('is-active', j === cur); });
      $$('.sbar', root).forEach(function (el, j) {
        el.classList.remove('is-active'); el.classList.toggle('is-done', j < cur);
        if (j === cur) { void el.offsetWidth; el.classList.add('is-active'); }
      });
      var s = slides[cur];
      copy.classList.remove('is-in');
      copy.innerHTML = '<span class="slider__kicker">' + I('pin') + esc(s.kicker) + '</span><h1 class="slider__title">' + s.title + '</h1><p class="slider__text">' + esc(s.text) + '</p>';
      void copy.offsetWidth; copy.classList.add('is-in');
      $('#slideNum').textContent = pad(cur + 1);
      restart();
    }
    function restart() { clearTimeout(timer); if (!root.classList.contains('is-paused')) timer = setTimeout(function () { show(cur + 1); }, DUR); }
    $('#slidePrev').addEventListener('click', function () { show(cur - 1); });
    $('#slideNext').addEventListener('click', function () { show(cur + 1); });
    $('#slideBars').addEventListener('click', function (e) { var b = e.target.closest('.sbar'); if (b) show(+b.dataset.i); });
    root.addEventListener('mouseenter', function () { root.classList.add('is-paused'); clearTimeout(timer); });
    root.addEventListener('mouseleave', function () { root.classList.remove('is-paused'); restart(); });
    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) clearTimeout(timer); else restart(); });
    show(0);
  })();

  $('#features').innerHTML = D.features.map(function (f) {
    return '<div class="feature"><span class="tile">' + I(f.icon) + '</span><div><h3>' + esc(f.title) + '</h3><p>' + esc(f.text) + '</p></div></div>';
  }).join('');

  /* ---------- About: acronym accordion ---------- */
  (function acro() {
    var rows = $$('.acro__row');
    function open(r) {
      rows.forEach(function (x) { var on = x === r; x.classList.toggle('is-open', on); x.setAttribute('aria-expanded', on); });
    }
    rows.forEach(function (r) {
      r.addEventListener('click', function () { open(r); });
      r.addEventListener('mouseenter', function () { if (isDesktop()) open(r); });
    });
  })();
  $('#values').innerHTML = D.values.map(function (v, i) {
    return '<div class="vcard reveal" style="--d:' + (i * .08) + 's"><span>' + I(v.icon) + '</span>' + esc(v.label) + '</div>';
  }).join('');
  $('#stats').innerHTML = D.stats.map(function (s, i) {
    return '<div class="stat reveal" style="--d:' + (i * .1) + 's"><span class="tile">' + I(s.icon) + '</span><div><span class="stat__n" data-count="' + s.n + '" data-suffix="' + s.suf + '">0' + s.suf + '</span><span class="stat__l">' + esc(s.label) + '</span></div></div>';
  }).join('');

  /* ---------- How: step explorer (tabs) ---------- */
  (function cycle() {
    var root = $('#cycle'), tabs = $('#cycleTabs'), panel = $('#cyclePanel'), steps = D.steps, cur = 0, timer = null, DUR = 7000, inView = false;
    root.style.setProperty('--cycle-dur', DUR + 'ms');
    tabs.innerHTML = steps.map(function (s, i) {
      return '<button class="ctab" type="button" role="tab" data-i="' + i + '"><span class="ctab__n">' + I(s.icon) + '</span>' +
        '<span><span class="ctab__t">' + esc(s.title) + '</span><span class="ctab__s">' + esc(s.short) + '</span></span><span class="ctab__arrow">' + I('chevR') + '</span><span class="ctab__bar"></span></button>';
    }).join('');
    function show(i, user) {
      cur = (i + steps.length) % steps.length;
      var s = steps[cur];
      $$('.ctab', tabs).forEach(function (t, j) {
        t.classList.remove('is-active'); t.setAttribute('aria-selected', j === cur);
        if (j === cur) { void t.offsetWidth; t.classList.add('is-active'); }
      });
      var at = $$('.ctab', tabs)[cur];
      if (!isDesktop() && user) tabs.scrollTo({ left: at.offsetLeft - 16, behavior: 'smooth' });
      panel.setAttribute('data-n', pad(cur + 1));
      panel.innerHTML = '<div class="cpanel"><div class="cpanel__top"><span class="tile">' + I(s.icon) + '</span><span class="cpanel__step">Step ' + (cur + 1) + ' of ' + steps.length + '</span></div>' +
        '<h3>' + esc(s.title) + '</h3><p>' + esc(s.desc) + '</p><ul>' + s.points.map(function (p) { return '<li><span>' + I('check') + '</span>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        '<div class="cpanel__nav"><div class="cpanel__dots">' + steps.map(function (_, j) { return '<span' + (j === cur ? ' class="is-on"' : '') + '></span>'; }).join('') + '</div>' +
        '<div class="cpanel__btns"><button class="icon-btn" type="button" data-step="-1" aria-label="Previous step">' + I('chevL') + '</button><button class="icon-btn" type="button" data-step="1" aria-label="Next step">' + I('chevR') + '</button></div></div></div>';
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (inView && !root.classList.contains('is-paused')) timer = setTimeout(function () { show(cur + 1); }, DUR);
    }
    tabs.addEventListener('click', function (e) { var t = e.target.closest('.ctab'); if (t) show(+t.dataset.i, true); });
    panel.addEventListener('click', function (e) { var b = e.target.closest('[data-step]'); if (b) show(cur + +b.dataset.step, true); });
    root.addEventListener('mouseenter', function () { root.classList.add('is-paused'); clearTimeout(timer); });
    root.addEventListener('mouseleave', function () { root.classList.remove('is-paused'); schedule(); });
    new IntersectionObserver(function (en) {
      inView = en[0].isIntersecting;
      if (inView) show(cur); else clearTimeout(timer);
    }, { threshold: .35 }).observe(root);
    show(0);
  })();

  /* ---------- Members ---------- */
  var state = { cat: 'All', q: '', view: 'grid' }, visibleIds = [];
  var cats = ['All'];
  D.members.forEach(function (m) { if (cats.indexOf(m.category) < 0) cats.push(m.category); });
  $('#membersTotal').textContent = D.members.length;
  $('#catTotal').textContent = cats.length - 1;
  $('#glanceMembers').textContent = D.members.length;
  $('#glanceCats').textContent = cats.length - 1;

  function renderChips() {
    $('#chips').innerHTML = cats.map(function (c) {
      var n = c === 'All' ? D.members.length : D.members.filter(function (m) { return m.category === c; }).length;
      return '<button type="button" class="chipf' + (state.cat === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '"><span>' + I(c === 'All' ? 'grid' : catIcon(c)) + '</span>' + esc(c) + ' <small>' + n + '</small></button>';
    }).join('');
  }
  function renderMembers() {
    var q = state.q.trim().toLowerCase();
    var list = D.members.filter(function (m) {
      return (state.cat === 'All' || m.category === state.cat) &&
        (!q || (m.name + ' ' + m.business + ' ' + m.specialty + ' ' + m.category).toLowerCase().indexOf(q) > -1);
    });
    visibleIds = list.map(function (m) { return m.id; });
    LVBApp.visibleIds = visibleIds;
    var grid = $('#memberGrid');
    grid.classList.toggle('is-list', state.view === 'list');
    grid.innerHTML = list.map(function (m, i) {
      var delay = ' style="animation-delay:' + Math.min(i * 50, 400) + 'ms"';
      if (state.view === 'list') {
        return '<button class="mrow" type="button" data-open="' + m.id + '" data-list="members"' + delay + '>' + ph(m) +
          '<span class="mrow__name">' + esc(m.name) + '<small>' + esc(m.business) + '</small></span><span class="mrow__cat">' + I(catIcon(m.category)) + esc(m.specialty) + '</span><span class="mrow__go" data-icon="arrow">' + I('arrow') + '</span></button>';
      }
      return '<button class="mcard" type="button" data-open="' + m.id + '" data-list="members"' + delay + '>' +
        '<span class="mcard__cover">' + (m.lt ? '<span class="badge">' + I('star') + esc(m.role) + '</span>' : '') + '<span class="mcard__ic" data-icon="x">' + I(catIcon(m.category)) + '</span></span>' +
        '<span class="mcard__avatar">' + ph(m) + '</span>' +
        '<span class="mcard__name">' + esc(m.name) + '</span><span class="mcard__biz">' + esc(m.business) + '</span>' +
        '<span class="mcard__cat">' + I(catIcon(m.category)) + esc(m.specialty) + '</span>' +
        '<span class="mcard__cta">View profile ' + I('arrow') + '</span></button>';
    }).join('');
    $('#memberCount').textContent = 'Showing ' + list.length + ' of ' + D.members.length + ' members';
    $('#memberEmpty').hidden = list.length > 0;
  }
  $('#stories').innerHTML = D.members.map(function (m) {
    return '<button class="story" type="button" data-open="' + m.id + '" data-list="members"><span class="story__ring">' + ph(m) + '</span><span>' + esc(m.name.replace(/^Dr\.\s*/, '').split(' ')[0]) + '</span></button>';
  }).join('');
  renderChips(); renderMembers();

  $('#chips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]'); if (!b) return;
    state.cat = b.dataset.cat; renderChips(); renderMembers();
  });
  $('#memberSearch').addEventListener('input', function (e) { state.q = e.target.value; renderMembers(); });
  $$('.seg__btn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.view = b.dataset.view;
      $$('.seg__btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      renderMembers();
    });
  });
  $('#clearFilters').addEventListener('click', function () {
    state.cat = 'All'; state.q = ''; $('#memberSearch').value = ''; renderChips(); renderMembers();
  });

  /* ---------- Marquee ---------- */
  var mq = D.members.map(function (m) { return '<span class="marquee__item">' + I(catIcon(m.category)) + esc(m.specialty) + '</span>'; }).join('');
  $('#marquee').innerHTML = mq + mq;

  /* ---------- Leadership: org chart ---------- */
  var lt = D.members.filter(function (m) { return m.lt; });
  var leaders = D.directors.concat(lt);
  function pcard(m, gold) {
    return '<button class="pcard" type="button" data-open="' + m.id + '" data-list="leaders"><span class="pcard__avatar">' + ph(m) + '</span>' +
      '<span class="badge pcard__role' + (gold ? '' : ' badge--blue') + '">' + I(gold ? 'star' : 'award') + esc(m.role) + '</span>' +
      '<span class="pcard__name">' + esc(m.name) + '</span><span class="pcard__biz">' + esc(m.business) + '</span>' +
      '<span class="mcard__cta">View profile ' + I('arrow') + '</span></button>';
  }
  $('#orgDirectors').innerHTML = D.directors.map(function (m) { return pcard(m, false); }).join('');
  $('#orgLT').innerHTML = lt.map(function (m) { return pcard(m, true); }).join('');

  /* ---------- Directors' messages (tabs) ---------- */
  (function messages() {
    var tabs = $('#msgTabs'), card = $('#msgCard');
    tabs.innerHTML = D.messages.map(function (m, i) {
      return '<button class="mtab' + (i === 0 ? ' is-active' : '') + '" type="button" role="tab" data-i="' + i + '"><span class="stack">' +
        m.people.map(function (id) { return ph(byId(id)); }).join('') + '</span>' + esc(m.tab) + '</button>';
    }).join('');
    function show(i) {
      var m = D.messages[i];
      $$('.mtab', tabs).forEach(function (t, j) { t.classList.toggle('is-active', j === i); t.setAttribute('aria-selected', j === i); });
      card.innerHTML = '<div class="msg__card"><div class="msg__people"><p class="label label--light">' + esc(m.title) + '</p>' +
        m.people.map(function (id) { var p = byId(id); return '<button class="msg__person" type="button" data-open="' + p.id + '" data-list="leaders">' + ph(p) + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '</small></span></button>'; }).join('') +
        '</div><div class="msg__body"><span class="msg__quote" data-icon="x">' + I('quote') + '</span><h3>' + esc(m.title) + '</h3>' +
        m.paragraphs.map(function (p) { return p.charAt(0) === '!' ? '<p class="msg__hl">\u201C' + esc(p.slice(1)) + '\u201D</p>' : '<p>' + esc(p) + '</p>'; }).join('') +
        '<div class="msg__sign"><span class="stack">' + m.people.map(function (id) { return ph(byId(id)); }).join('') + '</span><span class="msg__sign__txt"><b>' + esc(m.sign) + '</b><small>' + esc(m.signRole) + '</small></span></div></div></div>';
    }
    tabs.addEventListener('click', function (e) { var t = e.target.closest('.mtab'); if (t) show(+t.dataset.i); });
    show(0);
  })();

  /* ---------- Events ---------- */
  $('#eventsTrack').innerHTML = D.events.map(function (e, i) {
    return '<a class="ecard reveal" style="--d:' + (i * .1) + 's" href="' + e.href + '" target="_blank" rel="noopener"><div class="ecard__img"><img src="' + e.img + '" alt="' + esc(e.title) + '" loading="lazy" onerror="this.remove()">' +
      '<span class="ecard__date"><b>' + e.day + '</b><small>' + esc(e.mon) + '</small></span><span class="ecard__view" data-icon="x">' + I('arrow') + '</span></div>' +
      '<div class="ecard__body"><h3 class="ecard__title">' + esc(e.title) + '</h3><span class="ecard__loc">' + I('pin') + esc(e.loc) + '</span>' +
      '<p class="ecard__desc">' + esc(e.desc) + '</p><span class="ecard__more">Read more ' + I('arrow') + '</span></div></a>';
  }).join('');

})();
