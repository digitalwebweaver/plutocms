/* About page */
(function () {
  var A = window.LVBApp, D = A.D, I = A.I, $ = A.$, esc = A.esc;
  $('#story').innerHTML = D.journey.map(function (j, i) {
    return '<div class="story__item reveal" style="--d:' + (i * .1) + 's"><span class="story__dot">' + (i + 1) + '</span>' +
      '<span class="story__year">' + esc(j.year) + '</span><h3>' + esc(j.title) + '</h3><p>' + esc(j.text) + '</p></div>';
  }).join('');
  $('#values').innerHTML = D.values.map(function (v, i) {
    return '<div class="vcard reveal" style="--d:' + (i * .08) + 's"><span>' + I(v.icon) + '</span>' + esc(v.label) + '</div>';
  }).join('');
  $('#benefits').innerHTML = D.benefits.map(function (b, i) {
    return '<article class="bcard reveal" style="--d:' + (i % 3 * .08) + 's"><span class="tile">' + I(b.icon) + '</span><div><h3>' + esc(b.title) + '</h3><p>' + esc(b.text) + '</p></div></article>';
  }).join('');
  $('#plans').innerHTML = D.memberships.map(function (p, i) {
    return '<article class="plan reveal' + (p.featured ? ' plan--featured' : '') + '" style="--d:' + (i * .1) + 's">' +
      (p.featured ? '<span class="badge plan__flag">' + I('star') + 'LVB Pluto members</span>' : '') +
      '<span class="plan__tag">' + esc(p.tag) + '</span><h3>' + esc(p.name) + '</h3><span class="plan__price">' + esc(p.price) + '</span>' +
      '<span class="plan__note">' + esc(p.note) + '</span><ul>' + p.features.map(function (f) { return '<li><span>' + I('check') + '</span>' + esc(f) + '</li>'; }).join('') + '</ul>' +
      '<a class="btn ' + (p.featured ? 'btn--light' : 'btn--primary') + ' btn--block" href="' + p.href + '" target="_blank" rel="noopener">View ' + esc(p.name) + ' details <span class="btn__ic">' + I('external') + '</span></a></article>';
  }).join('');
})();
