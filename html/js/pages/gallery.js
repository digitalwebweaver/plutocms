/* Gallery page — masonry + lightbox */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, $$ = A.$$, esc = A.esc;
  var albums = ['All'];
  D.gallery.forEach(function (g) { if (albums.indexOf(g.album) < 0) albums.push(g.album); });
  var album = 'All', list = [], cur = 0;

  function render() {
    $('#gFilters').innerHTML = albums.map(function (a) {
      var n = a === 'All' ? D.gallery.length : D.gallery.filter(function (g) { return g.album === a; }).length;
      return '<button type="button" class="chipf' + (a === album ? ' is-active' : '') + '" data-album="' + esc(a) + '"><span>' + I(a === 'All' ? 'grid' : 'image') + '</span>' + esc(a) + ' <small>' + n + '</small></button>';
    }).join('');
    list = D.gallery.filter(function (g) { return album === 'All' || g.album === album; });
    $('#gGrid').innerHTML = list.map(function (g, i) {
      return '<button class="gitem" type="button" data-i="' + i + '" style="animation-delay:' + (i * 60) + 'ms"><img src="' + g.img + '" alt="' + esc(g.caption) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'">' +
        '<span class="gitem__cap"><span><b>' + esc(g.caption) + '</b><small>' + esc(g.album) + '</small></span><span>' + I('zoom') + '</span></span></button>';
    }).join('');
  }
  var lb = $('#lightbox');
  function show(i) {
    cur = (i + list.length) % list.length; var g = list[cur];
    $('#lbImg').src = g.img; $('#lbImg').alt = g.caption;
    $('#lbCap').textContent = g.caption; $('#lbAlbum').textContent = g.album;
    $('#lbPos').textContent = (cur + 1) + ' / ' + list.length;
  }
  function open(i) { show(i); lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false'); A.lock(true); }
  function close() { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); A.lock(false); }

  $('#gFilters').addEventListener('click', function (e) { var b = e.target.closest('[data-album]'); if (b) { album = b.dataset.album; render(); } });
  $('#gGrid').addEventListener('click', function (e) { var b = e.target.closest('.gitem'); if (b) open(+b.dataset.i); });
  lb.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lb]');
    if (b) { var a = b.dataset.lb; if (a === 'close') close(); if (a === 'prev') show(cur - 1); if (a === 'next') show(cur + 1); return; }
    if (e.target === lb) close();
  });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
  var x0 = null;
  lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  });
  render();
})();
