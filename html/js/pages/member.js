/* Member profile page — member.html?id=ID */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, $$ = A.$$, esc = A.esc, ph = A.ph;
  var id = +new URLSearchParams(location.search).get('id');
  var m = A.byId(id) || D.members[0];
  var p = m.profile || {}, c = m.contact || {}, cl = A.contactLinks(m);
  var first = m.name.replace(/^Dr\.\s*/, '').split(' ')[0];
  document.title = m.name + ' — ' + m.business + ' · LVB Pluto';
  var list = m.category === 'Leadership' ? A.LEADERS : D.members;
  var idx = list.indexOf(m), prev = list[(idx - 1 + list.length) % list.length], next = list[(idx + 1) % list.length];
  var has = function (a) { return a && a.length; };
  var wa = c.whatsapp ? 'https://wa.me/' + c.whatsapp + '?text=' : '';
  var waHelp = wa ? wa + encodeURIComponent('Hi ' + first + ', I saw your ask on the LVB Pluto directory and may be able to help.') : '';
  var head = function (icon, title, sub) { return '<div class="mp-sec__head"><span class="tile">' + I(icon) + '</span><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></div>'; };

  /* ---------- Sections (only those with content) ---------- */
  var secs = [];
  secs.push({ id: 'overview', label: 'Overview', html: head('user', 'About ' + esc(first)) +
    '<p class="mp-about">' + esc(m.about) + '</p>' +
    '<div class="mp-refer"><span class="mp-refer__ic">' + I('handshake') + '</span><div><b>A good referral for ' + esc(first) + '</b><p>' + esc(m.refer) + '</p></div></div>' });

  if (has(p.services)) secs.push({ id: 'services', label: 'Services', html: head('briefcase', 'Services', 'What ' + esc(m.business) + ' offers') +
    '<div class="mp-services">' + p.services.map(function (s, i) {
      return '<article class="mp-svc reveal" style="--d:' + (i % 2 * .08) + 's"><span class="tile">' + I(s.icon || 'check') + '</span><div><h3>' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p></div></article>';
    }).join('') + '</div>' });

  if (has(p.gives) || has(p.asks)) secs.push({ id: 'give-ask', label: 'Give & Ask', html: head('refresh', 'Give & Ask', 'How ' + esc(first) + ' helps the network, and who ' + esc(first) + ' would like to meet') +
    '<div class="mp-ga">' +
    (has(p.gives) ? '<div class="mp-give"><p class="mp-ga__t"><span>' + I('gift') + '</span>Gives</p><ul>' + p.gives.map(function (g) { return '<li><span>' + I('check') + '</span>' + esc(g) + '</li>'; }).join('') + '</ul></div>' : '') +
    (has(p.asks) ? '<div class="mp-ask"><p class="mp-ga__t"><span>' + I('target') + '</span>Asks</p><ul>' + p.asks.map(function (g) { return '<li><span>' + I('arrow') + '</span>' + esc(g) + '</li>'; }).join('') + '</ul>' +
      (waHelp ? '<a class="cbtn cbtn--whatsapp" href="' + waHelp + '" target="_blank" rel="noopener"><span>' + I('whatsapp') + '</span>I can help with an ask</a>' : '') + '</div>' : '') +
    '</div>' });

  if (has(p.products)) secs.push({ id: 'products', label: 'Products & work', html: head('image', 'Products & work') +
    '<div class="mp-products">' + p.products.map(function (pr, i) {
      return '<button class="mp-prod reveal' + (pr.img ? '' : ' is-empty') + '" type="button" data-prod="' + i + '" style="--d:' + (i % 3 * .06) + 's">' +
        (pr.img ? '<img src="' + esc(pr.img) + '" alt="' + esc(pr.title) + '" loading="lazy">' : '<span class="mp-prod__ph">' + I(A.catIcon(m.category)) + '</span>') +
        '<span class="mp-prod__cap"><b>' + esc(pr.title) + '</b>' + (pr.img ? '<span>' + I('zoom') + '</span>' : '') + '</span></button>';
    }).join('') + '</div>' });

  if (has(p.videos)) secs.push({ id: 'videos', label: 'Videos', html: head('play', 'Videos') +
    '<div class="mp-videos">' + p.videos.map(function (v, i) {
      return '<div class="mp-video reveal" data-yt="' + esc(v.youtube || '') + '">' +
        (v.youtube ? '<img src="https://i.ytimg.com/vi/' + esc(v.youtube) + '/hqdefault.jpg" alt="" loading="lazy">' : '') +
        '<button class="mp-video__play" type="button" aria-label="Play ' + esc(v.title) + '">' + I('play') + '</button>' +
        '<span class="mp-video__t">' + esc(v.title) + (v.youtube ? '' : '<small>Video coming soon</small>') + '</span></div>';
    }).join('') + '</div>' });

  if (has(p.testimonials)) secs.push({ id: 'testimonials', label: 'Testimonials', html: head('quote', 'Testimonials', 'What members say about working with ' + esc(first)) +
    '<div class="mp-testis">' + p.testimonials.map(function (t, i) {
      var who = t.from ? A.byId(t.from) : null, name = who ? who.name : t.name, biz = who ? who.business : t.business;
      var av = who ? ph(who) : '<span class="ph"><span>' + esc((name || '?').charAt(0)) + '</span></span>';
      return '<figure class="mp-testi reveal" style="--d:' + (i % 2 * .08) + 's"><span class="mp-testi__q">' + I('quote') + '</span><blockquote>' + esc(t.text) + '</blockquote>' +
        '<figcaption>' + (who ? '<a href="' + A.profileUrl(who) + '">' : '<span>') + av + '<span><b>' + esc(name) + '</b><small>' + esc(biz || '') + '</small></span>' + (who ? '</a>' : '</span>') + '</figcaption></figure>';
    }).join('') + '</div>' });

  /* ---------- Contact rows (sidebar) ---------- */
  var rows = [
    c.phone && { icon: 'phone', l: 'Phone', v: '+' + c.phone.replace(/^(\d{2})(\d{5})(\d+)$/, '$1 $2 $3'), h: 'tel:+' + c.phone },
    c.email && { icon: 'mail', l: 'Email', v: c.email, h: 'mailto:' + c.email },
    c.website && { icon: 'globe', l: 'Website', v: c.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), h: c.website, ext: true }
  ].filter(Boolean);

  /* ---------- Render ---------- */
  $('#profile').innerHTML =
    '<section class="mp-hero"><div class="container">' +
    '<ol class="crumbs"><li><a href="index.html">Home</a></li><li><a href="members.html">Members</a></li><li>' + esc(m.name) + '</li></ol>' +
    '<div class="mp-hero__grid"><div class="mp-photo"><div class="mp-photo__frame">' + ph(m) + '</div>' +
    '<span class="mp-photo__chip">' + I('pin') + 'LVB Pluto · Vadodara</span></div>' +
    '<div class="mp-hero__id">' + (m.lt ? '<span class="badge">' + I('star') + esc(m.role) + '</span>' : '<span class="mp-member">' + I('users') + 'Member</span>') +
    '<h1>' + esc(m.name) + '</h1><p class="mp-biz">' + A.bizLogo(m, 'blogo--hero') + '<span>' + esc(m.business) + '</span></p>' +
    '<div class="mp-chips"><span>' + I(A.catIcon(m.category)) + esc(m.specialty) + '</span>' + (m.specialty !== m.category ? '<span>' + esc(m.category) + '</span>' : '') + '</div>' +
    '<p class="mp-lede">' + esc(m.about) + '</p>' +
    '<div class="mp-actions">' + (cl.primary ? '<div class="cbtns">' + cl.primary + '</div>' : '') + (cl.social ? '<div class="sbtns">' + cl.social + '</div>' : '') + '</div>' +
    '<div class="mp-actions2"><button class="btn btn--light" type="button" data-intro-self>Request an introduction <span class="btn__ic">' + I('arrow') + '</span></button>' +
    '<button class="mp-share" type="button" id="pShare" aria-label="Share profile">' + I('share') + '<span>Share</span></button></div>' +
    '</div></div></div></section>' +

    '<div class="container"><dl class="mp-facts reveal">' +
    '<div><span class="tile">' + I('briefcase') + '</span><span><dt>Category</dt><dd>' + esc(m.specialty) + '</dd></span></div>' +
    '<div><span class="tile">' + I('grid') + '</span><span><dt>Industry</dt><dd>' + esc(m.category) + '</dd></span></div>' +
    '<div><span class="tile">' + I('award') + '</span><span><dt>Chapter role</dt><dd>' + esc(m.role) + '</dd></span></div>' +
    '<div><span class="tile">' + I('pin') + '</span><span><dt>Chapter</dt><dd>LVB Pluto, Vadodara</dd></span></div></dl></div>' +

    '<nav class="mp-nav" id="mpNav" aria-label="Profile sections"><div class="container"><div class="mp-nav__in">' +
    secs.map(function (s, i) { return '<a href="#' + s.id + '"' + (i === 0 ? ' class="is-active"' : '') + '>' + s.label + '</a>'; }).join('') + '</div></div></nav>' +

    '<div class="container mp-main"><div class="mp-content">' +
    secs.map(function (s) { return '<section class="mp-sec reveal" id="' + s.id + '">' + s.html + '</section>'; }).join('') +
    '</div><aside class="mp-side">' +
    '<div class="mp-card"><div class="mp-card__brand">' + A.bizLogo(m, 'blogo--lg') + '<div><b>' + esc(m.business) + '</b><small>' + esc(m.specialty) + '</small></div></div>' +
    '<div class="mp-card__head">' + ph(m) + '<div><b>Contact ' + esc(first) + '</b><small>' + esc(m.role) + ' · LVB Pluto</small></div></div>' +
    (cl.primary ? '<div class="cbtns">' + cl.primary + '</div>' : '') +
    (rows.length ? '<ul class="mp-rows">' + rows.map(function (r) { return '<li><a href="' + esc(r.h) + '"' + (r.ext ? ' target="_blank" rel="noopener"' : '') + '><span class="tile tile--sm">' + I(r.icon) + '</span><span><small>' + r.l + '</small><b>' + esc(r.v) + '</b></span></a></li>'; }).join('') + '</ul>' : '') +
    (cl.social ? '<div class="sbtns">' + cl.social + '</div>' : '') + '</div>' +
    '<div class="side-cta"><h3>Prefer an introduction?</h3><p>The chapter will introduce you to ' + esc(first) + ' personally.</p>' +
    '<button class="btn btn--light btn--sm btn--block" type="button" data-intro-self>Request an introduction</button></div>' +
    '<nav class="pnav" aria-label="Other members"><a href="' + A.profileUrl(prev) + '">' + I('chevL') + '<span><small>Previous</small><b>' + esc(prev.name) + '</b></span></a>' +
    '<a href="' + A.profileUrl(next) + '"><span><small>Next</small><b>' + esc(next.name) + '</b></span>' + I('chevR') + '</a></nav>' +
    '</aside></div>' +

    '<div class="mp-bar">' + (c.whatsapp ? '<a class="mp-bar__wa" href="' + wa + encodeURIComponent('Hi ' + first + ', I found you on the LVB Pluto member directory.') + '" target="_blank" rel="noopener">' + I('whatsapp') + 'WhatsApp</a>' : '') +
    (c.phone ? '<a href="tel:+' + c.phone + '">' + I('phone') + 'Call</a>' : '') +
    '<button type="button" data-intro-self>' + I('handshake') + 'Intro</button></div>';
  document.body.classList.add('has-mpbar');

  /* ---------- Related ---------- */
  var related = D.members.filter(function (x) { return x.id !== m.id && x.category === m.category; });
  var title = 'More in ' + m.category;
  if (related.length < 2) { related = D.members.filter(function (x) { return x.id !== m.id; }).slice(0, 4); title = 'Other members'; }
  $('#related').innerHTML = '<div class="container"><div class="section-head section-head--row"><div class="reveal"><p class="label">Members</p><h2 class="h2">' + esc(title) + '</h2></div>' +
    '<a class="link reveal" href="members.html">Full directory ' + I('arrow') + '</a></div><div class="mgrid">' +
    related.slice(0, 4).map(function (r) {
      return '<a class="mcard" href="' + A.profileUrl(r) + '"><span class="mcard__cover">' + (r.lt ? '<span class="badge">' + I('star') + esc(r.role) + '</span>' : '') + '</span>' +
        '<span class="mcard__avatar">' + ph(r) + '</span><span class="mcard__name">' + esc(r.name) + '</span><span class="mcard__biz">' + esc(r.business) + '</span>' +
        '<span class="mcard__cat">' + I(A.catIcon(r.category)) + esc(r.specialty) + '</span><span class="mcard__cta">View profile ' + I('arrow') + '</span></a>';
    }).join('') + '</div></div>';

  /* ---------- Interactions ---------- */
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-intro-self]')) { A.requestIntro(m); return; }
    var v = e.target.closest('.mp-video');
    if (v) {
      var yt = v.dataset.yt;
      if (!yt) { A.toast('This video will be added soon'); return; }
      v.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + yt + '?autoplay=1&rel=0" title="Video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
      v.classList.add('is-playing'); return;
    }
    var pr = e.target.closest('[data-prod]');
    if (pr) { var item = p.products[+pr.dataset.prod]; if (item.img) openLb(+pr.dataset.prod); }
  });
  $('#pShare').addEventListener('click', function () { A.share(m); });

  /* Section nav: smooth scroll + scroll-spy */
  var nav = $('#mpNav');
  $$('a', nav).forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var t = document.getElementById(a.getAttribute('href').slice(1));
      window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - $('#hdr').offsetHeight - nav.offsetHeight - 12, behavior: 'smooth' });
    });
  });
  var spy = new IntersectionObserver(function (en) {
    en.forEach(function (x) {
      if (!x.isIntersecting) return;
      $$('a', nav).forEach(function (a) {
        var on = a.getAttribute('href') === '#' + x.target.id; a.classList.toggle('is-active', on);
        if (on) { var row = a.parentElement; row.scrollTo({ left: a.offsetLeft - row.offsetWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); }
      });
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  secs.forEach(function (s) { spy.observe(document.getElementById(s.id)); });

  /* Product lightbox */
  var imgs = (p.products || []).map(function (x, i) { return { i: i, x: x }; }).filter(function (o) { return o.x.img; });
  var lb = null, cur = 0;
  function openLb(i) {
    if (!lb) {
      document.body.insertAdjacentHTML('beforeend', '<div class="lightbox" id="mpLb" role="dialog" aria-modal="true" aria-label="Product photo">' +
        '<button class="round-btn lightbox__close" type="button" data-lb="close" aria-label="Close">' + I('close') + '</button>' +
        '<button class="round-btn lightbox__prev" type="button" data-lb="prev" aria-label="Previous">' + I('chevL') + '</button><img class="lightbox__img" alt="">' +
        '<button class="round-btn lightbox__next" type="button" data-lb="next" aria-label="Next">' + I('chevR') + '</button>' +
        '<div class="lightbox__bar"><div><b></b><small>' + esc(m.business) + '</small></div><small class="lb-pos"></small></div></div>');
      lb = $('#mpLb');
      lb.addEventListener('click', function (e) {
        var b = e.target.closest('[data-lb]');
        if (b) { var k = b.dataset.lb; if (k === 'close') closeLb(); else show(cur + (k === 'next' ? 1 : -1)); }
        else if (e.target === lb) closeLb();
      });
      document.addEventListener('keydown', function (e) {
        if (!lb.classList.contains('is-open')) return;
        if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1);
      });
    }
    show(imgs.map(function (o) { return o.i; }).indexOf(i));
    lb.classList.add('is-open'); A.lock(true);
  }
  function show(k) {
    cur = (k + imgs.length) % imgs.length; var x = imgs[cur].x;
    $('.lightbox__img', lb).src = x.img; $('.lightbox__bar b', lb).textContent = x.title; $('.lb-pos', lb).textContent = (cur + 1) + ' / ' + imgs.length;
  }
  function closeLb() { lb.classList.remove('is-open'); A.lock(false); }
})();
