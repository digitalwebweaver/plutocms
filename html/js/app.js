/* =========================================================
   LVB Pluto — shared app shell (all pages)
   Renders: top bar, header, mobile drawer, tab bar, footer,
   profile sheet, search palette, toast. Handles reveal,
   count-up, header state, icons.
   Each page: <body data-page="home|about|leadership|members|member|events|gallery|contact">
   Load order: icons.js → data.js → app.js → page script
   ========================================================= */
(function () {
  'use strict';
  var D = window.LVB, I = window.LVBIcon;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var isDesktop = function () { return window.matchMedia('(min-width: 900px)').matches; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var ALL = D.members.concat(D.directors);
  var byId = function (id) { return ALL.filter(function (m) { return m.id === +id; })[0]; };
  var catIcon = function (c) { return D.categoryIcons[c] || 'briefcase'; };
  var LT = D.members.filter(function (m) { return m.lt; });
  var LEADERS = D.directors.concat(LT);
  var page = document.body.dataset.page || 'home';

  function ph(m, cls) {
    return '<span class="ph ' + (cls || '') + '" style="--bg:' + m.bg + '"><span>' + m.initials + '</span>' +
      (m.photo ? '<img src="' + m.photo + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span>';
  }
  var profileUrl = function (m) { return 'member.html?id=' + m.id; };
  /* Business logo: image if provided, otherwise a monogram of the business name */
  function bizLogo(m, cls) {
    var w = m.business.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(function (x) { return x && !/^(pvt|ltd|and|the|of|llp)$/i.test(x); });
    var mono = ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase();
    return '<span class="blogo ' + (cls || '') + (m.logo ? ' has-img' : '') + '" title="' + esc(m.business) + '">' +
      (m.logo ? '<img src="' + esc(m.logo) + '" alt="' + esc(m.business) + ' logo" loading="lazy" onerror="this.parentNode.classList.remove(\'has-img\');this.remove()">' : '') +
      '<b>' + mono + '</b></span>';
  }

  /* Contact links — one source for cards, sheet and profile page.
     contactLinks(m) → { primary: [whatsapp, call], social: [email, web, ig, li, fb] } */
  var CONTACT_DEF = [
    { k: 'whatsapp', icon: 'whatsapp', label: 'WhatsApp', primary: true, href: function (v, m) { return 'https://wa.me/' + v + '?text=' + encodeURIComponent('Hi ' + m.name + ', I found you on the LVB Pluto member directory.'); } },
    { k: 'phone', icon: 'phone', label: 'Call', primary: true, href: function (v) { return 'tel:+' + v; } },
    { k: 'email', icon: 'mail', label: 'Email', href: function (v) { return 'mailto:' + v; } },
    { k: 'website', icon: 'globe', label: 'Website' },
    { k: 'instagram', icon: 'instagram', label: 'Instagram' },
    { k: 'linkedin', icon: 'linkedin', label: 'LinkedIn' },
    { k: 'facebook', icon: 'facebook', label: 'Facebook' }
  ];
  function contactLinks(m) {
    var c = m.contact || {}, out = { primary: '', social: '' };
    CONTACT_DEF.forEach(function (d) {
      var v = c[d.k]; if (!v) return;
      var href = d.href ? d.href(v, m) : v, ext = /^https?:/.test(href);
      var attrs = ' href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + ' aria-label="' + d.label + ' ' + esc(m.name) + '" title="' + d.label + '"';
      if (d.primary) out.primary += '<a class="cbtn cbtn--' + d.k + '"' + attrs + '><span>' + I(d.icon) + '</span>' + d.label + '</a>';
      else out.social += '<a class="sbtn sbtn--' + d.k + '"' + attrs + '>' + I(d.icon) + '</a>';
    });
    return out;
  }

  /* ---------- Navigation model ---------- */
  var NAV = [
    { key: 'home', label: 'Home', href: 'index.html', icon: 'home' },
    { key: 'about', label: 'About', href: 'about.html', icon: 'info' },
    { key: 'leadership', label: 'Leadership', href: 'leadership.html', icon: 'award' },
    { key: 'members', label: 'Members', href: 'members.html', icon: 'users' },
    { key: 'events', label: 'Events', href: 'events.html', icon: 'calendar' },
    { key: 'gallery', label: 'Gallery', href: 'gallery.html', icon: 'image' },
    { key: 'contact', label: 'Contact', href: 'contact.html', icon: 'mail' }
  ];
  var activeKey = page === 'member' ? 'members' : page;

  /* ---------- Layout ---------- */
  function topbar() {
    return '<div class="topbar"><div class="container topbar__inner"><span class="topbar__hindi">मिलेंगे सबके हाथ, तब ही तो होंगे कामयाब</span>' +
      '<div class="topbar__right"><span class="topbar__item">' + I('clock') + 'Chapter meets every 15 days</span>' +
      '<a class="topbar__item" href="https://www.lvb-india.com/" target="_blank" rel="noopener">' + I('globe') + 'Part of LVB India</a>' +
      '<div class="topbar__social">' + social() + '</div></div></div></div>';
  }
  function social() {
    return '<a href="https://www.instagram.com/lvbpluto" target="_blank" rel="noopener" aria-label="Instagram">' + I('instagram') + '</a>' +
      '<a href="https://facebook.com/lvbpluto" target="_blank" rel="noopener" aria-label="Facebook">' + I('facebook') + '</a>' +
      '<a href="https://www.youtube.com/@lvbpluto" target="_blank" rel="noopener" aria-label="YouTube">' + I('youtube') + '</a>';
  }
  function header() {
    return '<header class="hdr" id="hdr"><div class="container hdr__inner">' +
      '<a href="index.html" class="hdr__logo" aria-label="LVB Pluto home"><img src="assets/logo.png" alt="LVB Vadodara | Pluto"></a>' +
      '<nav class="hdr__nav" id="nav" aria-label="Main">' + NAV.map(function (n) {
        return '<a href="' + n.href + '" data-nav="' + n.key + '"' + (n.key === activeKey ? ' class="is-active" aria-current="page"' : '') + '>' + n.label + '</a>';
      }).join('') + '</nav>' +
      '<div class="hdr__actions"><button class="icon-btn" id="openSearch" type="button" aria-label="Find a member">' + I('search') + '</button>' +
      '<a href="contact.html#visit-form" class="btn btn--primary btn--sm">Plan a visit <span class="btn__ic">' + I('arrow') + '</span></a></div>' +
      '</div></header>';
  }
  function tabbar() {
    var tabs = [
      { key: 'home', label: 'Home', href: 'index.html', icon: 'home' },
      { key: 'about', label: 'About', href: 'about.html', icon: 'info' },
      { key: 'members', label: 'Members', href: 'members.html', icon: 'users', main: true },
      { key: 'events', label: 'Events', href: 'events.html', icon: 'calendar' },
      { key: 'more', label: 'More', href: '#', icon: 'grid' }
    ];
    var inMore = ['leadership', 'gallery', 'contact'].indexOf(activeKey) > -1;
    return '<nav class="tabbar" id="tabbar" aria-label="App">' + tabs.map(function (t) {
      var on = t.key === activeKey || (t.key === 'more' && inMore);
      if (t.main) return '<a href="' + t.href + '" class="tabbar__main' + (on ? ' is-active' : '') + '"><span class="tabbar__fab">' + I(t.icon) + '</span><span>' + t.label + '</span></a>';
      return '<a href="' + t.href + '"' + (t.key === 'more' ? ' id="openDrawer" role="button"' : '') + (on ? ' class="is-active"' : '') + '><span>' + I(t.icon) + '</span><span>' + t.label + '</span></a>';
    }).join('') + '</nav>';
  }
  function drawer() {
    return '<div class="drawer" id="drawer" aria-hidden="true"><div class="drawer__scrim" data-close-drawer></div>' +
      '<div class="drawer__panel" role="dialog" aria-modal="true" aria-label="Menu"><div class="drawer__handle"><span></span></div>' +
      '<div class="drawer__head"><img src="assets/logo.png" alt="LVB Pluto"><button class="icon-btn" type="button" data-close-drawer aria-label="Close">' + I('close') + '</button></div>' +
      '<div class="drawer__grid">' + NAV.map(function (n) {
        return '<a href="' + n.href + '" class="drawer__item' + (n.key === activeKey ? ' is-active' : '') + '"><span class="tile tile--sm">' + I(n.icon) + '</span>' + n.label + '</a>';
      }).join('') + '</div>' +
      '<a href="contact.html#visit-form" class="btn btn--primary btn--block">Plan a visit <span class="btn__ic">' + I('arrow') + '</span></a>' +
      '<div class="drawer__social social">' + social() + '</div></div></div>';
  }
  function footer() {
    return '<footer class="ftr"><div class="container">' +
      '<div class="ftr__cta"><div><h2>Grow your business with LVB Pluto</h2><p>Visit a chapter meeting and connect with local business leaders.</p></div>' +
      '<a href="contact.html#visit-form" class="btn btn--light">Plan a visit <span class="btn__ic">' + I('arrow') + '</span></a></div>' +
      '<div class="ftr__cols"><div class="ftr__brand"><span class="ftr__logo"><img src="assets/logo.png" alt="LVB Pluto"></span>' +
      '<p>LVB empowers entrepreneurs through collaboration, growth and employment generation, supporting startups and transforming local enterprises into globally competitive businesses.</p>' +
      '<div class="social">' + social() + '</div></div>' +
      '<div><p class="ftr__h">Explore</p>' + NAV.slice(1).map(function (n) { return '<a href="' + n.href + '">' + n.label + '</a>'; }).join('') + '</div>' +
      '<div><p class="ftr__h">Chapter</p><span class="ftr__line">' + I('pin') + 'LVB Pluto, Vadodara, Gujarat</span><span class="ftr__line">' + I('clock') + 'Meets every 15 days</span>' +
      '<a class="ftr__line" href="contact.html#visit-form">' + I('calendar') + 'Plan a visit</a></div>' +
      '<div><p class="ftr__h">LVB India</p><a href="https://www.lvb-india.com/" target="_blank" rel="noopener">lvb-india.com</a>' +
      '<a href="https://www.lvb-india.com/privilege-membership" target="_blank" rel="noopener">Membership</a>' +
      '<a href="https://www.lvb-india.com/events" target="_blank" rel="noopener">National events</a>' +
      '<a href="https://www.lvb-india.com/faq" target="_blank" rel="noopener">FAQ</a></div></div>' +
      '<div class="ftr__bottom"><span>© ' + new Date().getFullYear() + ' LVB-Pluto. All rights reserved.</span><span class="ftr__hindi">मिलेंगे सबके हाथ, तब ही तो होंगे कामयाब</span></div>' +
      '</div></footer><button class="totop" id="toTop" type="button" aria-label="Back to top">' + I('chevU') + '</button>';
  }
  function overlays() {
    return '<div class="sheet" id="sheet" aria-hidden="true"><div class="sheet__scrim" data-close></div>' +
      '<div class="sheet__panel" role="dialog" aria-modal="true" aria-labelledby="sheetName"><div class="sheet__handle"><span></span></div>' +
      '<div class="sheet__cover"><div class="sheet__nav">' +
      '<button class="round-btn round-btn--sm" id="sheetPrev" type="button" aria-label="Previous member">' + I('chevL') + '</button>' +
      '<button class="round-btn round-btn--sm" id="sheetNext" type="button" aria-label="Next member">' + I('chevR') + '</button>' +
      '<button class="round-btn round-btn--sm" data-close type="button" aria-label="Close">' + I('close') + '</button></div><span class="sheet__pos" id="sheetPos"></span></div>' +
      '<div class="sheet__body"><div class="sheet__head"><div class="sheet__avatar" id="sheetMedia"></div><div><span class="badge" id="sheetRole"></span>' +
      '<h2 class="sheet__name" id="sheetName"></h2><p class="sheet__biz" id="sheetBiz"></p></div></div>' +
      '<div class="sheet__facts"><div><span class="tile tile--sm">' + I('briefcase') + '</span><div><dt>Category</dt><dd id="sheetCat"></dd></div></div>' +
      '<div><span class="tile tile--sm">' + I('award') + '</span><div><dt>Chapter role</dt><dd id="sheetRoleText"></dd></div></div></div>' +
      '<div class="sheet__contact" id="sheetContact"></div>' +
      '<div class="sheet__block"><p class="label">About</p><p id="sheetAbout"></p></div>' +
      '<div class="sheet__block"><p class="label">A good referral is</p><p id="sheetRefer"></p></div>' +
      '<div class="sheet__actions"><button class="btn btn--primary btn--block" id="sheetIntro" type="button">Request an introduction <span class="btn__ic">' + I('arrow') + '</span></button>' +
      '<a class="btn btn--secondary" id="sheetFull" href="#">Full profile</a></div></div></div></div>' +
      '<div class="search" id="search" aria-hidden="true"><div class="search__scrim" data-close-search></div>' +
      '<div class="search__panel" role="dialog" aria-modal="true" aria-label="Find a member"><div class="search__bar"><span>' + I('search') + '</span>' +
      '<input type="search" id="searchInput" placeholder="Search members, businesses, categories" autocomplete="off">' +
      '<button class="search__esc" data-close-search type="button">Esc</button></div><div class="search__results" id="searchResults"></div></div></div>' +
      '<div class="toast" id="toast" role="status" aria-live="polite"></div>';
  }

  document.body.insertAdjacentHTML('afterbegin', topbar() + header());
  var main = $('main');
  main.insertAdjacentHTML('afterend', footer() + tabbar() + drawer() + overlays());

  /* ---------- Toast ---------- */
  var tt;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }
  function lock(on) { document.documentElement.classList.toggle('is-locked', on); }
  function scrollToEl(el) {
    var h = $('#hdr').offsetHeight;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - h - 8, behavior: 'smooth' });
  }

  /* ---------- Drawer ---------- */
  var drawerEl = $('#drawer');
  function openDrawer(e) { if (e) e.preventDefault(); drawerEl.classList.add('is-open'); drawerEl.setAttribute('aria-hidden', 'false'); lock(true); }
  function closeDrawer() { if (!drawerEl.classList.contains('is-open')) return; drawerEl.classList.remove('is-open'); drawerEl.setAttribute('aria-hidden', 'true'); lock(false); }
  $('#openDrawer').addEventListener('click', openDrawer);
  $$('[data-close-drawer]').forEach(function (b) { b.addEventListener('click', closeDrawer); });

  /* ---------- Profile sheet ---------- */
  var App = window.LVBApp = {
    D: D, I: I, $: $, $$: $$, esc: esc, pad: pad, ph: ph, byId: byId, catIcon: catIcon, isDesktop: isDesktop,
    ALL: ALL, LT: LT, LEADERS: LEADERS, contactLinks: contactLinks, bizLogo: bizLogo, toast: toast, lock: lock, scrollToEl: scrollToEl, profileUrl: profileUrl,
    visibleIds: null
  };
  var sheet = $('#sheet'), panel = $('.sheet__panel', sheet), cur = { id: null, ids: [] }, lastFocus = null;
  function fillSheet() {
    var m = byId(cur.id), i = cur.ids.indexOf(cur.id);
    $('#sheetMedia').innerHTML = ph(m);
    $('#sheetPos').textContent = pad(i + 1) + ' / ' + pad(cur.ids.length);
    var role = $('#sheetRole'); role.hidden = !m.lt; role.innerHTML = I('star') + esc(m.role);
    $('#sheetName').textContent = m.name;
    $('#sheetBiz').textContent = m.business;
    $('#sheetCat').textContent = m.specialty;
    $('#sheetRoleText').textContent = m.role;
    $('#sheetAbout').textContent = m.about;
    $('#sheetRefer').textContent = m.refer;
    $('#sheetFull').href = profileUrl(m);
    var cl = contactLinks(m);
    $('#sheetContact').innerHTML = cl.primary || cl.social ? '<div class="cbtns">' + cl.primary + '</div><div class="sbtns">' + cl.social + '</div>' : '';
    panel.scrollTop = 0;
  }
  App.openSheet = function (id, ids) {
    cur.id = +id; cur.ids = ids && ids.indexOf(+id) > -1 ? ids : [+id];
    fillSheet(); lastFocus = document.activeElement;
    sheet.classList.add('is-open'); sheet.setAttribute('aria-hidden', 'false'); lock(true);
  };
  function closeSheet() {
    if (!sheet.classList.contains('is-open')) return;
    sheet.classList.remove('is-open'); sheet.setAttribute('aria-hidden', 'true'); lock(false);
    panel.style.transform = '';
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  function stepSheet(d) { var i = cur.ids.indexOf(cur.id); cur.id = cur.ids[(i + d + cur.ids.length) % cur.ids.length]; fillSheet(); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open]'); if (!t) return;
    e.preventDefault();
    var id = +t.dataset.open, list = t.dataset.list;
    var ids = list === 'leaders' ? LEADERS.map(function (m) { return m.id; }) :
      list === 'members' ? ((App.visibleIds && App.visibleIds.indexOf(id) > -1) ? App.visibleIds : D.members.map(function (m) { return m.id; })) :
      ALL.map(function (m) { return m.id; });
    closeSearch(); App.openSheet(id, ids);
  });
  $$('[data-close]', sheet).forEach(function (b) { b.addEventListener('click', closeSheet); });
  $('#sheetPrev').addEventListener('click', function () { stepSheet(-1); });
  $('#sheetNext').addEventListener('click', function () { stepSheet(1); });
  App.requestIntro = function (m) {
    var meet = $('#fMeet');
    if (!meet) { location.href = 'contact.html?meet=' + encodeURIComponent(m.name + ' (' + m.business + ')') + '#visit-form'; return; }
    meet.value = m.name + ' (' + m.business + ')';
    var form = $('#visitForm'), done = $('#formDone');
    if (form) form.hidden = false; if (done) done.hidden = true;
    closeSheet();
    setTimeout(function () { scrollToEl(form || meet); }, 80);
    toast('Introduction to ' + m.name + ' added to your request');
  };
  $('#sheetIntro').addEventListener('click', function () { App.requestIntro(byId(cur.id)); });
  App.share = function (m) {
    var url = new URL(profileUrl(m), location.href).href;
    if (navigator.share && !isDesktop()) { navigator.share({ title: m.name + ' · LVB Pluto', text: m.business, url: url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Profile link copied'); }, function () { toast(url); });
    else toast(url);
  };
  (function swipe() {
    var y0 = null, dy = 0;
    panel.addEventListener('touchstart', function (e) {
      if (isDesktop() || panel.scrollTop > 0) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0; panel.classList.add('is-dragging');
    }, { passive: true });
    panel.addEventListener('touchmove', function (e) {
      if (y0 === null) return; dy = e.touches[0].clientY - y0;
      if (dy > 0) panel.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    panel.addEventListener('touchend', function () {
      if (y0 === null) return; panel.classList.remove('is-dragging');
      if (dy > 100) closeSheet(); else panel.style.transform = '';
      y0 = null;
    });
  })();

  /* ---------- Search ---------- */
  var search = $('#search'), sInput = $('#searchInput'), sRes = $('#searchResults'), sActive = 0;
  function renderSearch() {
    var q = sInput.value.trim().toLowerCase();
    var list = ALL.filter(function (m) { return !q || (m.name + ' ' + m.business + ' ' + m.specialty + ' ' + m.category + ' ' + m.role).toLowerCase().indexOf(q) > -1; });
    sActive = Math.min(sActive, Math.max(0, list.length - 1));
    sRes.innerHTML = list.length ? list.map(function (m, i) {
      return '<button class="sres' + (i === sActive ? ' is-active' : '') + '" type="button" data-open="' + m.id + '" data-list="all">' + ph(m) +
        '<span><b>' + esc(m.name) + '</b><small>' + esc(m.business) + '</small></span><i>' + esc(m.specialty) + '</i></button>';
    }).join('') : '<p class="search__empty">No member found</p>';
  }
  function openSearch() {
    closeDrawer();
    search.classList.add('is-open'); search.setAttribute('aria-hidden', 'false'); lock(true);
    sInput.value = ''; sActive = 0; renderSearch(); setTimeout(function () { sInput.focus(); }, 50);
  }
  function closeSearch() {
    if (!search.classList.contains('is-open')) return;
    search.classList.remove('is-open'); search.setAttribute('aria-hidden', 'true'); lock(false);
  }
  App.openSearch = openSearch;
  $('#openSearch').addEventListener('click', openSearch);
  $$('[data-close-search]').forEach(function (b) { b.addEventListener('click', closeSearch); });
  sInput.addEventListener('input', function () { sActive = 0; renderSearch(); });
  sInput.addEventListener('keydown', function (e) {
    var items = $$('.sres', sRes);
    if (e.key === 'ArrowDown') { sActive = Math.min(items.length - 1, sActive + 1); renderSearch(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sActive = Math.max(0, sActive - 1); renderSearch(); e.preventDefault(); }
    if (e.key === 'Enter' && items[sActive]) items[sActive].click();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.classList.contains('is-open') ? closeSearch() : openSearch(); return; }
    if (e.key === 'Escape') { closeSearch(); closeSheet(); closeDrawer(); }
    if (sheet.classList.contains('is-open')) {
      if (e.key === 'ArrowRight') stepSheet(1);
      if (e.key === 'ArrowLeft') stepSheet(-1);
    }
  });

  /* ---------- Shared visit form (any page with #visitForm) ---------- */
  App.bindVisitForm = function () {
    var form = $('#visitForm'); if (!form) return;
    var done = $('#formDone');
    var q = new URLSearchParams(location.search).get('meet');
    if (q && $('#fMeet')) $('#fMeet').value = q;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      $$('[required]', form).forEach(function (f) {
        var bad = !f.value.trim(); f.closest('.field').classList.toggle('is-error', bad); if (bad) ok = false;
      });
      if (!ok) { toast('Please fill in the required fields'); return; }
      var name = ($('#fName') || {}).value || '';
      if ($('#doneTitle')) $('#doneTitle').textContent = 'Thank you' + (name ? ', ' + name.trim().split(' ')[0] : '') + '.';
      form.hidden = true; if (done) done.hidden = false;
    });
    var reset = $('#formReset');
    if (reset) reset.addEventListener('click', function () { form.reset(); form.hidden = false; done.hidden = true; });
  };

  /* ---------- Header + back-to-top ---------- */
  var hdr = $('#hdr'), toTop = $('#toTop');
  toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  function onScroll() {
    var y = window.scrollY;
    hdr.classList.toggle('is-scrolled', y > 50);
    toTop.classList.toggle('is-on', y > 900);
    var tb = $('#toolbar');
    if (tb) tb.classList.toggle('is-stuck', tb.getBoundingClientRect().top <= hdr.offsetHeight + 2 && tb.parentElement.getBoundingClientRect().top < 0);
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Reveal + count-up (runs after page scripts) ---------- */
  function countUp(el) {
    var target = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now();
    (function run(t) {
      var k = Math.min(1, (t - t0) / 1600), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * e).toLocaleString('en-IN') + suf;
      if (k < 1) requestAnimationFrame(run);
    })(t0);
  }
  var rio = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in'); rio.unobserve(e.target);
      $$('[data-count]', e.target).forEach(countUp);
    });
  }, { threshold: .12, rootMargin: '0px 0px -30px 0px' });
  App.refresh = function (root) {
    LVBIconFill(root);
    $$('.reveal:not([data-rv])', root).forEach(function (el) { el.setAttribute('data-rv', '1'); rio.observe(el); });
  };
  document.addEventListener('DOMContentLoaded', function () {
    App.refresh(); App.bindVisitForm(); onScroll();
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (h) setTimeout(function () { scrollToEl(h); }, 150);
  });
})();
