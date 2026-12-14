// Renders one play from plays/<slug>/{play,articles,data}.json and re-reads data.json every 30 minutes.
(function () {
  const slug = (new URLSearchParams(location.search).get('play') || 'bakken').replace(/[^a-z0-9-]/g, '');
  const base = 'plays/' + slug + '/';
  const $$ = k => document.querySelectorAll('[data-k="' + k + '"]');
  const set = (k, v) => $$(k).forEach(e => e.textContent = v);
  const put = (k, v) => $$(k).forEach(e => e.innerHTML = v);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n).toLocaleString('en-US');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = iso => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); };
  const month = p => { const [y, m] = p.split('-'); return MONTH[+m - 1] + ' ' + y; };
  const mon = p => { const [y, m] = p.split('-'); return MON[+m - 1] + ' ' + y; };
  const sign = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d);
  const getJSON = f => fetch(base + f, { cache: 'no-store' }).then(r => { if (!r.ok) throw r.status; return r.json(); });
  // NDIC lists legal entity names; trim them to the names readers know
  const op = n => n.replace(/,?\s+(L\.?L\.?C\.?|INC\.?|LP|CORPORATION|COMPANY|OPERATING|OIL & GAS|OPERATIONS|INVESTMENTS II|RESOURCES USA)\b\.?/gi, '')
    .replace(/,\s*$/, '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/^Eog/, 'EOG').replace(/^Xto/, 'XTO').trim();

  let play;

  function renderPlay(p, arts) {
    play = p;
    const r = document.documentElement.style, t = p.theme;
    r.setProperty('--accent', t.accent); r.setProperty('--accent-dark', t.accent_dark);
    r.setProperty('--accent-tint', t.accent_tint); r.setProperty('--paper', t.paper); r.setProperty('--paper-2', t.paper_2);
    const [w1, w2] = p.wordmark;
    document.title = w1 + ' ' + w2 + ': news, production and rig counts from ' + p.where;
    put('name', '<span>' + esc(w1) + '</span> <span><em>' + esc(w2) + '</em></span>');
    put('foot-name', esc(w1) + ' <em>' + esc(w2) + '</em>');
    set('line', p.basin + ' · ' + p.states.map(s => s.abbr).join(' · '));
    set('region', p.basin + ', ' + p.region);
    put('today', '<span class="long">' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + '</span><span class="short">' + new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + '</span>');
    put('nav', p.nav.map((n, i) => '<a href="' + ({ Counties: '#counties', Companies: '#companies', Jobs: '#jobs' }[n] || '#') + '"' + (i ? '' : ' aria-current="page"') + '>' + esc(n) + '</a>').join('') + '<a class="push" href="#">Search</a>');
    set('rig-lab', p.data.rigs.label);
    set('letter-h', 'The ' + p.short + ', weekly');
    set('letter-p', 'Rig counts, production and the week\'s stories from ' + p.where + ', with a link to every original. One email, Monday mornings.');
    set('counties-h', p.short + ' counties');
    set('geo-h', p.geology.title); set('geo-p', p.geology.intro);
    put('layers', p.geology.layers.map(l => '<div class="layer t-' + l.tone + (l.thick ? ' thick' : '') + '"><div class="wrap"><span class="lname">' + esc(l.name) + '</span><span class="fig">' + esc(l.fig) + '</span><p>' + esc(l.text) + '</p></div></div>').join(''));
    set('jobs-h', 'Who\'s hiring in the ' + p.short);
    set('jobs-price', p.jobs.price);
    put('operators', p.jobs.operators.map(o => '<li><a href="#">' + esc(o) + ' <span>Careers →</span></a></li>').join(''));
    set('about', 'Daily coverage of oil and gas in ' + p.where + ': production, drilling, pipelines, mineral rights and jobs, for owners, operators and the people who work the field.');
    if (p.companies) {
      const C = p.companies;
      set('cos-h', 'Companies in the ' + p.short);
      set('cos-p', 'Who operates, gathers, ships and services wells across ' + p.where + ', with the names that changed hands.');
      put('cos-ops', C.operators.map(o => '<li><b>' + esc(o.name) + (o.hq ? '<i>' + esc(o.hq) + '</i>' : '') + '</b><span>' + esc(o.note) + '</span></li>').join(''));
      put('cos-mid', C.midstream.map(o => '<li><b>' + esc(o.name) + '</b><span>' + esc(o.note) + '</span></li>').join(''));
      set('cos-svc', C.services.join(' · '));
      put('cos-renamed', C.renamed.map(([o, n, y]) => '<tr><td>' + esc(o) + '</td><td>' + esc(n) + (y ? '<small>' + esc(y) + '</small>' : '') + '</td></tr>').join(''));
      set('cos-asof', C.asof);
    }
    put('network', p.network.map(([n, u]) => '<li><a href="' + esc(u) + '">' + esc(n) + '</a></li>').join(''));
    put('sources', [['U.S. Energy Information Administration', 'https://www.eia.gov/'], [p.data.rigs.source_name, p.data.rigs.source_url], ['FRED, St. Louis Fed', 'https://fred.stlouisfed.org/']]
      .map(([n, u]) => '<li><a href="' + esc(u) + '">' + esc(n) + '</a></li>').join(''));
    set('copy', '© ' + new Date().getFullYear() + ' ' + p.domain);
    set('more', 'All ' + p.short + ' news →');

    // counties
    const cols = p.states.map(s => s.counties.length + 'fr').join(' ');
    $$('states').forEach(e => e.style.setProperty('--cols', cols));
    put('states', p.states.map(s => {
      const n = p.states.length === 1 ? 4 : s.counties.length > 12 ? 3 : 2;
      return '<div class="state" style="--n:' + n + '"><h3>' + esc(s.name) + ' <span>' + s.counties.length + ' counties</span></h3><ul>' +
        s.counties.map(([c, seat]) => '<li data-county="' + esc(c) + '"><a href="#"><span><b>' + esc(c) + '</b><i>' + esc(seat) + '</i></span><em></em></a></li>').join('') + '</ul></div>';
    }).join(''));

    // stories
    const items = arts.items;
    const src = a => '<div class="src"><span>' + esc(a.source) + '</span><span>' + day(a.date) + '</span><a href="' + esc(a.url) + '" rel="noopener">Read the original ↗</a></div>';
    const story = (a, h, cls) => '<article class="story ' + cls + '"><span class="kicker">' + esc(a.type) + '</span><' + h + '><a class="h" href="' + esc(a.url) + '">' + esc(a.headline) + '</a></' + h + '><p>' + esc(a.summary) + '</p>' + src(a) + '</article>';
    put('lead', story(items[0], 'h1', 'lead'));
    put('seconds', items.slice(1, 3).map(a => story(a, 'h2', '')).join(''));
    put('thirds', items.slice(3, 6).map(a => story(a, 'h3', '')).join(''));
    put('jobs-news', items.filter(a => /job/i.test(a.type)).map(a => '<li><a href="' + esc(a.url) + '">' + esc(a.headline) + ' <span>↗</span></a></li>').join('') + '<li><a href="#">All jobs news <span>→</span></a></li>');
    put('foot-news', ['News', 'Drilling', 'Pipeline & Midstream', 'Mineral Rights'].map(n => '<li><a href="#">' + esc(n) + '</a></li>').join(''));
    if (arts.placeholder) put('placeholder-note', '<p class="note">Mockup: the six stories are placeholders. The figures are real public data, each dated, refreshed twice a day by the data Worker.</p>');
    fitPlate();
  }

  function renderData(d) {
    const stale = x => x && x.stale ? ' <span class="stale">(' + (x.cadence === 'weekly' ? 'not yet updated this week' : 'source not responding, last good value') + ')</span>' : '';
    const chg = (k, v) => $$(k).forEach(e => { e.textContent = (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v).toFixed(2); e.className = v >= 0 ? 'up' : 'dn'; });
    if (d.wti) { set('wti', '$' + d.wti.value.toFixed(2)); chg('wti-chg', d.wti.change); }
    if (d.henry_hub) { set('hh', '$' + d.henry_hub.value.toFixed(2)); chg('hh-chg', d.henry_hub.change); }
    if (d.wti) put('price-asof', 'Close of ' + day(d.wti.asof) + ', ' + esc(d.wti.source) + stale(d.wti));

    const rg = d.rigs;
    if (rg && rg.cadence === 'weekly' && (Date.now() - new Date(rg.asof + 'T12:00:00')) / 864e5 > 10) rg.stale = true;
    if (rg) {
      set('rig-count', rg.count);
      put('rig-asof', (rg.cadence === 'weekly' ? 'Week of ' + day(rg.asof) : 'As of ' + day(rg.asof)) + ', ' + esc(play.data.rigs.source_short) + stale(rg));
    }

    const p = d.production, cfg = play.data.production;
    if (p && /STEO/.test(p.source)) {  // model estimates: nearest thousand
      const r = v => Math.round(v / 1000) * 1000;
      p.bbl_d = r(p.bbl_d); p.year_ago = r(p.year_ago); p.history = p.history.map(([k, v]) => [k, r(v)]);
      p.change = p.bbl_d - p.history[p.history.length - 2][1];
    }
    if (p) {
      set('prod', num(p.bbl_d));
      set('prod-unit', cfg.unit);
      put('prod-chg', esc(cfg.label) + ', ' + month(p.asof) + ' · ' + esc(p.source) + stale(p) + '<br>' +
        (p.change >= 0 ? '+' : '−') + num(Math.abs(p.change)) + ' from the month before · ' +
        (p.bbl_d - p.year_ago >= 0 ? '+' : '−') + num(Math.abs(p.bbl_d - p.year_ago)) + ' from a year earlier');
      const h = p.history, vals = h.map(x => x[1]), step = 100000;
      const lo = Math.floor(Math.min(...vals) * 0.8 / step) * step, hi = Math.ceil(Math.max(...vals) * 1.02 / step) * step;
      const W = 600, H = 150, bw = W / h.length, y = v => H - (v - lo) / (hi - lo) * H;
      const grid = [lo, hi].map(g => '<line x1="0" x2="' + W + '" y1="' + y(g).toFixed(1) + '" y2="' + y(g).toFixed(1) + '" stroke="#818286" stroke-width="1" vector-effect="non-scaling-stroke"/>').join('');
      put('chart', '<div class="gl"><span>' + num(hi) + '</span><span>' + num(lo) + '</span></div><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Monthly production, ' + mon(h[0][0]) + ' to ' + mon(h[h.length - 1][0]) + '">' + grid +
        h.map(([per, v], i) => '<rect x="' + (i * bw + 1.5).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + (bw - 3).toFixed(1) + '" height="' + (H - y(v)).toFixed(1) + '" fill="' + (i === h.length - 1 ? 'var(--accent)' : '#1E1F1C') + '"><title>' + mon(per) + ': ' + num(v) + ' bbl/d</title></rect>').join('') + '</svg>');
      set('chart-from', mon(h[0][0])); set('chart-to', mon(h[h.length - 1][0]));
    }

    const facts = [{ value: rg ? rg.count : '', label: play.data.rigs.label.charAt(0).toLowerCase() + play.data.rigs.label.slice(1) + (rg && rg.cadence === 'weekly' ? ', week of ' + day(rg.asof) : ' today'), note: rg ? play.data.rigs.source_name + (rg.stale && rg.cadence === 'weekly' ? ', not yet updated for the current week' : ', ' + day(rg.asof)) : '' }].concat(play.data.facts);
    put('facts', facts.map(f => '<div><b>' + esc(f.value) + '</b><span>' + esc(f.label) + '</span><span class="meta">' + esc(f.note) + '</span></div>').join(''));

    if (rg && rg.by_county) {
      const bc = Object.entries(rg.by_county).sort((a, b) => b[1] - a[1]), max = bc[0][1];
      put('rig-panels',
        '<div><h3>Where the rigs are</h3><ol class="bars">' + bc.map(([c, n]) => '<li><b>' + esc(c) + '</b><i style="width:' + (n / max * 100).toFixed(0) + '%"></i><span>' + n + '</span></li>').join('') + '</ol></div>' +
        '<div><h3>Who\'s drilling</h3><ol class="ops">' + rg.by_operator.slice(0, 7).map(([o, n]) => '<li>' + esc(op(o)) + '<span>' + n + ' rig' + (n > 1 ? 's' : '') + '</span></li>').join('') + '</ol></div>' +
        '<div><h3>Newest wells spudded</h3><ol class="spuds">' + rg.latest.slice(0, 4).map(r => '<li>' + esc(op(r.operator)) + '<span>' + esc(r.county) + ' County · ' + esc(r.rig) + ' · ' + day(r.spud) + '</span></li>').join('') + '</ol></div>');
      document.querySelectorAll('[data-county]').forEach(li => {
        const n = rg.by_county[li.dataset.county];
        li.querySelector('em').textContent = n ? n + ' rig' + (n > 1 ? 's' : '') : '';
      });
    } else if (rg) {
      put('rig-panels', '<div><h3>Rig count by week</h3><ol class="ops"><li>Week of ' + day(rg.asof) + '<span>' + rg.count + '</span></li><li>Week before<span>' + (rg.prior ?? '') + '</span></li><li>Same week a year earlier<span>' + (rg.year_ago ?? '') + '</span></li></ol></div><p class="about">' + esc(play.data.rigs.source_name) + ' publishes its count by basin every Friday, with no county or operator breakdown, so this panel shows weekly totals.</p>');
    }
    if (d.fetched) set('fetched', 'Checked ' + new Date(d.fetched).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: play.timezone, timeZoneName: 'short' }));
  }

  // Nameplate: one line, as large as the space between the ears allows. On phones each word gets its own line.
  function fitPlate() {
    $$('name').forEach(el => {
      el.style.fontSize = '';
      const box = el.parentElement, max = 104;
      let size = max;
      el.style.fontSize = size + 'px';
      const words = [...el.children];
      const widest = () => window.innerWidth <= 700 ? Math.max(...words.map(w => w.scrollWidth)) : el.scrollWidth;
      const cs = getComputedStyle(box.parentElement), inner = box.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const room = window.innerWidth <= 1000 ? inner * 0.94 : Math.min(inner * 0.56, 760);
      while (widest() > room && size > 28) { size -= 2; el.style.fontSize = size + 'px'; }
    });
  }
  addEventListener('resize', () => { clearTimeout(fitPlate.t); fitPlate.t = setTimeout(fitPlate, 120); });
  document.fonts && document.fonts.ready.then(fitPlate);

  Promise.all([getJSON('play.json'), getJSON('articles.json')]).then(([p, a]) => {
    renderPlay(p, a);
    const api = (document.querySelector('meta[name="basin-data"]') || {}).content;
    const fromWorker = () => fetch(api.replace(/\/$/, '') + '/data/' + slug + '.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw r.status; return r.json(); });
    const load = () => (api ? fromWorker().catch(() => getJSON('data.json')) : getJSON('data.json')).then(renderData).catch(() => {});
    load();
    setInterval(load, 30 * 60 * 1000);
  });
})();
