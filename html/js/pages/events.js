/* Events page */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, $$ = A.$$, esc = A.esc;
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var events = D.events.map(function (e) {
    var d = new Date(e.day + ' ' + e.mon);
    return Object.assign({}, e, { date: d, upcoming: d >= today });
  }).sort(function (a, b) { return b.date - a.date; });
  $('#sEvents').textContent = events.length;

  var f = events.filter(function (e) { return e.upcoming; }).pop() || events[0];
  $('#featured').innerHTML = '<a class="efeat reveal" href="' + f.href + '" target="_blank" rel="noopener">' +
    '<div class="efeat__img"><img src="' + f.img + '" alt="' + esc(f.title) + '" onerror="this.remove()"></div>' +
    '<div class="efeat__body"><span class="estatus' + (f.upcoming ? ' estatus--up' : '') + '">' + I(f.upcoming ? 'clock' : 'check') + (f.upcoming ? 'Upcoming' : 'Latest event') + '</span>' +
    '<h2>' + esc(f.title) + '</h2><div class="emeta"><div><span class="tile">' + I('calendar') + '</span>' + esc(f.day + ' ' + f.mon) + '</div>' +
    '<div><span class="tile">' + I('pin') + '</span>' + esc(f.loc) + '</div></div><p>' + esc(f.desc) + '</p>' +
    '<span class="link">Event details ' + I('external') + '</span></div></a>';

  var tab = 'all';
  var tabsDef = [
    { k: 'all', l: 'All', n: events.length },
    { k: 'up', l: 'Upcoming', n: events.filter(function (e) { return e.upcoming; }).length },
    { k: 'past', l: 'Past', n: events.filter(function (e) { return !e.upcoming; }).length }
  ];
  function render() {
    $('#evTabs').innerHTML = tabsDef.map(function (t) { return '<button type="button" role="tab" data-tab="' + t.k + '"' + (t.k === tab ? ' class="is-active"' : '') + '>' + t.l + '<small>' + t.n + '</small></button>'; }).join('');
    var list = events.filter(function (e) { return tab === 'all' || (tab === 'up' ? e.upcoming : !e.upcoming); });
    $('#evGrid').innerHTML = list.map(function (e, i) {
      return '<a class="ecard" style="animation:cardIn .5s ' + (i * .08) + 's both" href="' + e.href + '" target="_blank" rel="noopener"><div class="ecard__img"><img src="' + e.img + '" alt="' + esc(e.title) + '" loading="lazy" onerror="this.remove()">' +
        '<span class="ecard__date"><b>' + e.day + '</b><small>' + esc(e.mon) + '</small></span><span class="ecard__view">' + I('arrow') + '</span></div>' +
        '<div class="ecard__body"><span class="estatus' + (e.upcoming ? ' estatus--up' : '') + '">' + (e.upcoming ? 'Upcoming' : 'Past event') + '</span><h3 class="ecard__title">' + esc(e.title) + '</h3><span class="ecard__loc">' + I('pin') + esc(e.loc) + '</span>' +
        '<p class="ecard__desc">' + esc(e.desc) + '</p><span class="ecard__more">Read more ' + I('arrow') + '</span></div></a>';
    }).join('');
    $('#evEmpty').hidden = list.length > 0;
  }
  $('#evTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; render(); } });
  render();
})();
