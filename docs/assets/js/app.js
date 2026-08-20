/* ==========================================================================
   TAYA-STEPS v6.0 interface
   Plain-English, progressive-disclosure front end over the calculation engine.
   ========================================================================== */
(function () {
  'use strict';

  var T = window.TAYA;

  /* ---------------- utilities ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct100(x) { return Math.round(x * 100); }
  function pct1(x) { return (x * 100).toFixed(1); }
  function money(x) {
    return Number(x).toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });
  }
  function money2(x) {
    return Number(x).toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 2 });
  }
  function num(x, d) {
    return Number(x).toLocaleString('en-AU', { maximumFractionDigits: d === undefined ? 0 : d });
  }
  function signed(x, d) {
    var v = Number(x);
    var s = v > 0 ? '+' : (v < 0 ? '\u2212' : '');
    return s + num(Math.abs(v), d === undefined ? 0 : d);
  }
  function signedMoney(x) {
    var v = Number(x);
    var s = v > 0 ? '+' : (v < 0 ? '\u2212' : '');
    return s + money(Math.abs(v));
  }

  /* ---------------- state ---------------- */
  var state = {
    panel: 'home',
    pathway: Object.assign({}, T.DEFAULT_PATHWAY),
    previousPathway: null,
    service: Object.assign({}, T.DEFAULT_SERVICE),
    limits: null,
    stepped: { sharedNeedingMore: 25, addedContacts: '4', addedProvider: 'Registered psychologist / mental health clinician', assessmentMinutes: 45 },
    funnelSource: 'model',
    observedFunnel: { eligible: 240, offered: 205, accepted: 138, commenced: 106, engaged: 74, reviewed: 61 },
    study3: { offered: 205, accepted: 138, commenced: 106, engaged: 74, reviewed: 61, fidelity: 88, minutes: 142, costEach: 268, safety: 3, escalated: 19 },
    equityGroup: T.model.subgroups.groups[0].id,
    allRows: null,
    explainOpen: {}
  };

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(title, message) {
    var region = $('#toastRegion');
    region.innerHTML =
      '<div class="toast" role="status"><div><strong>' + esc(title) + '</strong>' +
      '<p>' + esc(message) + '</p></div>' +
      '<button type="button" aria-label="Close message">&times;</button></div>';
    var node = $('.toast', region);
    $('button', node).addEventListener('click', function () { region.innerHTML = ''; });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (region.contains(node)) region.innerHTML = ''; }, 6000);
  }

  /* ---------------- navigation ---------------- */
  function goTo(panel) {
    state.panel = panel;
    $$('.panel').forEach(function (p) {
      var on = p.id === 'panel-' + panel;
      p.classList.toggle('is-active', on);
      if (on) { p.removeAttribute('hidden'); } else { p.setAttribute('hidden', ''); }
    });
    $$('.nav-tab').forEach(function (b) {
      if (b.dataset.panel === panel) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    render(panel);
    try { history.replaceState(null, '', '#' + panel); } catch (e) { /* file:// */ }
  }

  var panels = {};
  function render(panel) {
    if (typeof panels[panel] === 'function') panels[panel]();
  }

  /* ---------------- shared SVG chart helpers ---------------- */
  var C = {
    youth: '#007680',
    parent: '#910048',
    navy: '#002058',
    blue: '#0077C8',
    grey: '#C1C6C8',
    greyMid: '#5B6770',
    lime: '#B5BD00',
    ink: '#1B242C'
  };

  function svgOpen(w, h, title, desc) {
    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" ' +
      'aria-label="' + esc(title) + '" preserveAspectRatio="xMinYMin meet">' +
      '<title>' + esc(title) + '</title>' +
      (desc ? '<desc>' + esc(desc) + '</desc>' : '');
  }

  function txt(x, y, s, opts) {
    opts = opts || {};
    return '<text x="' + x + '" y="' + y + '" ' +
      'font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" ' +
      'font-size="' + (opts.size || 13) + '" ' +
      'font-weight="' + (opts.weight || 400) + '" ' +
      'fill="' + (opts.fill || C.ink) + '" ' +
      'text-anchor="' + (opts.anchor || 'start') + '">' + esc(s) + '</text>';
  }

  /** Horizontal bar with a 95 per cent interval whisker. */
  function intervalBarChart(items, opts) {
    opts = opts || {};
    var W = 720, rowH = 56, padT = 34, padB = 30, labelW = opts.labelW || 190;
    var H = padT + items.length * rowH + padB;
    var plotL = labelW, plotR = W - 70, plotW = plotR - plotL;
    var s = svgOpen(W, H, opts.title || 'Chart', opts.desc);

    // gridlines at 0, 25, 50, 75, 100
    for (var g = 0; g <= 100; g += 25) {
      var gx = plotL + plotW * (g / 100);
      s += '<line x1="' + gx + '" y1="' + (padT - 12) + '" x2="' + gx + '" y2="' + (H - padB + 4) + '" stroke="' + C.grey + '" stroke-width="1"/>';
      s += txt(gx, padT - 18, g + '%', { anchor: 'middle', size: 11, fill: C.greyMid });
    }

    items.forEach(function (it, i) {
      var y = padT + i * rowH;
      var barY = y + 12, barH = 20;
      var w = plotW * Math.max(0, Math.min(1, it.value));
      s += txt(4, barY + 15, it.label, { size: 13, weight: 700, fill: C.ink });
      if (it.sub) s += txt(4, barY + 31, it.sub, { size: 11, fill: C.greyMid });
      s += '<rect x="' + plotL + '" y="' + barY + '" width="' + plotW + '" height="' + barH + '" fill="#F1F3F4"/>';
      s += '<rect x="' + plotL + '" y="' + barY + '" width="' + w + '" height="' + barH + '" fill="' + (it.colour || C.youth) + '"/>';
      if (it.lo !== undefined && it.hi !== undefined) {
        var xl = plotL + plotW * it.lo, xh = plotL + plotW * it.hi, cy = barY + barH / 2;
        s += '<line x1="' + xl + '" y1="' + cy + '" x2="' + xh + '" y2="' + cy + '" stroke="' + C.ink + '" stroke-width="2"/>';
        s += '<line x1="' + xl + '" y1="' + (cy - 7) + '" x2="' + xl + '" y2="' + (cy + 7) + '" stroke="' + C.ink + '" stroke-width="2"/>';
        s += '<line x1="' + xh + '" y1="' + (cy - 7) + '" x2="' + xh + '" y2="' + (cy + 7) + '" stroke="' + C.ink + '" stroke-width="2"/>';
      }
      s += txt(plotR + 8, barY + 15, pct100(it.value) + '%', { size: 14, weight: 700, fill: C.ink });
    });
    return s + '</svg>';
  }

  /** Funnel of stages, drawn as stacked horizontal bars. */
  function funnelChart(stages, biggestKey) {
    var W = 720, rowH = 62, padT = 20, padB = 20, labelW = 210;
    var H = padT + stages.length * rowH + padB;
    var plotL = labelW, plotR = W - 96, plotW = plotR - plotL;
    var max = stages[0].n || 1;
    var s = svgOpen(W, H, 'How many young people reach each stage',
      'Bars shrink from left to right as young people are lost at each stage.');

    stages.forEach(function (st, i) {
      var y = padT + i * rowH, barY = y + 14, barH = 26;
      var w = plotW * (max > 0 ? st.n / max : 0);
      var isBig = st.key === biggestKey;
      s += txt(4, barY + 12, st.label, { size: 13, weight: 700 });
      s += txt(4, barY + 28, pct100(st.shareOfStart) + '% of the starting group', { size: 11, fill: C.greyMid });
      s += '<rect x="' + plotL + '" y="' + barY + '" width="' + plotW + '" height="' + barH + '" fill="#F1F3F4"/>';
      s += '<rect x="' + plotL + '" y="' + barY + '" width="' + Math.max(w, 1) + '" height="' + barH + '" fill="' + (isBig ? C.parent : C.navy) + '"/>';
      s += txt(plotR + 8, barY + 18, num(st.n), { size: 14, weight: 700 });
      if (st.fromPrev && st.dropN > 0) {
        var ay = barY - 8;
        s += '<line x1="' + (plotL - 8) + '" y1="' + (ay - 12) + '" x2="' + (plotL - 8) + '" y2="' + ay + '" stroke="' + (isBig ? C.parent : C.greyMid) + '" stroke-width="2"/>';
        s += txt(plotL + 6, ay - 2,
          '\u2212' + num(st.dropN) + ' (' + pct100(st.dropPct) + '% lost)' + (isBig ? '  \u2190 biggest loss' : ''),
          { size: 11, weight: isBig ? 700 : 400, fill: isBig ? C.parent : C.greyMid });
      }
    });
    return s + '</svg>';
  }

  /** Diverging chart showing youth versus parent pull on each feature. */
  function divergingChart(rows) {
    var W = 720, rowH = 46, padT = 40, padB = 24, labelW = 200;
    var H = padT + rows.length * rowH + padB;
    var plotL = labelW, plotR = W - 30, plotW = plotR - plotL, mid = plotL + plotW / 2;
    var maxAbs = 0.001;
    rows.forEach(function (r) {
      maxAbs = Math.max(maxAbs, Math.abs(r.youthEffect), Math.abs(r.parentEffect));
    });
    var scale = (plotW / 2 - 12) / maxAbs;
    var s = svgOpen(W, H, 'Where young people and parents pull in the same or different directions',
      'Bars to the right mean the feature raises take-up. Bars to the left mean it lowers take-up.');

    s += '<line x1="' + mid + '" y1="' + (padT - 16) + '" x2="' + mid + '" y2="' + (H - padB) + '" stroke="' + C.greyMid + '" stroke-width="2"/>';
    s += txt(mid - 8, padT - 22, 'lowers take-up', { anchor: 'end', size: 11, fill: C.greyMid });
    s += txt(mid + 8, padT - 22, 'raises take-up', { size: 11, fill: C.greyMid });

    rows.forEach(function (r, i) {
      var y = padT + i * rowH;
      s += txt(4, y + 16, r.attribute, { size: 12, weight: 700 });
      s += txt(4, y + 30, r.chosen, { size: 11, fill: C.greyMid });
      [['youthEffect', C.youth, 0], ['parentEffect', C.parent, 13]].forEach(function (cfg) {
        var v = r[cfg[0]], w = Math.abs(v) * scale;
        var x = v >= 0 ? mid : mid - w;
        s += '<rect x="' + x + '" y="' + (y + 4 + cfg[2]) + '" width="' + Math.max(w, 1) + '" height="11" fill="' + cfg[1] + '"/>';
      });
    });
    return s + '</svg>';
  }

  /** Grouped bars with intervals for subgroup results. */
  function equityChart(rows) {
    var W = 720, rowH = 76, padT = 34, padB = 26, labelW = 220;
    var H = padT + rows.length * rowH + padB;
    var plotL = labelW, plotR = W - 76, plotW = plotR - plotL;
    var s = svgOpen(W, H, 'Predicted take-up by group', 'Grouped bars for young people and parents, with intervals.');

    for (var g = 0; g <= 100; g += 25) {
      var gx = plotL + plotW * (g / 100);
      s += '<line x1="' + gx + '" y1="' + (padT - 12) + '" x2="' + gx + '" y2="' + (H - padB) + '" stroke="' + C.grey + '" stroke-width="1"/>';
      s += txt(gx, padT - 18, g + '%', { anchor: 'middle', size: 11, fill: C.greyMid });
    }

    rows.forEach(function (r, i) {
      var y = padT + i * rowH;
      s += txt(4, y + 18, r.label, { size: 13, weight: 700 });
      s += txt(4, y + 34, num(r.n) + ' people in this group', { size: 11, fill: C.greyMid });
      if (r.suppressed) {
        s += '<rect x="' + plotL + '" y="' + (y + 8) + '" width="' + plotW + '" height="42" fill="#F1F3F4" stroke="' + C.grey + '" stroke-dasharray="6 4"/>';
        s += txt(plotL + plotW / 2, y + 34, 'Not reported: not enough reliable data', { anchor: 'middle', size: 12, weight: 700, fill: C.greyMid });
        return;
      }
      [['youth', C.youth, 8], ['parent', C.parent, 30]].forEach(function (cfg) {
        var e = r[cfg[0]], by = y + cfg[2], bh = 18;
        s += '<rect x="' + plotL + '" y="' + by + '" width="' + plotW + '" height="' + bh + '" fill="#F7F8F8"/>';
        s += '<rect x="' + plotL + '" y="' + by + '" width="' + (plotW * e.p) + '" height="' + bh + '" fill="' + cfg[1] + '"/>';
        var xl = plotL + plotW * e.lo, xh = plotL + plotW * e.hi, cy = by + bh / 2;
        s += '<line x1="' + xl + '" y1="' + cy + '" x2="' + xh + '" y2="' + cy + '" stroke="' + C.ink + '" stroke-width="2"/>';
        s += '<line x1="' + xl + '" y1="' + (cy - 6) + '" x2="' + xl + '" y2="' + (cy + 6) + '" stroke="' + C.ink + '" stroke-width="2"/>';
        s += '<line x1="' + xh + '" y1="' + (cy - 6) + '" x2="' + xh + '" y2="' + (cy + 6) + '" stroke="' + C.ink + '" stroke-width="2"/>';
        s += txt(plotR + 8, cy + 5, pct100(e.p) + '%', { size: 12, weight: 700 });
      });
    });
    return s + '</svg>';
  }

  function legend(items) {
    return '<div class="legend">' + items.map(function (it) {
      return '<span><i style="background:' + it.colour + '"></i>' + esc(it.label) + '</span>';
    }).join('') + '</div>';
  }

  /** Small squares showing "x out of 100 people". */
  function peopleBar(value, cls) {
    var on = Math.round(value * 100), out = '';
    for (var i = 0; i < 100; i++) out += '<i class="' + (i < on ? 'on' : '') + '"></i>';
    return '<div class="people-bar ' + (cls || '') + '" role="img" aria-label="' +
      on + ' out of 100 people">' + out + '</div>';
  }

  /* ---------------- disclosure blocks ---------------- */
  function disclosure(id, label, bodyHtml, openByDefault) {
    var open = !!openByDefault;
    return '<div class="disclosure">' +
      '<button type="button" class="disclosure__btn" aria-expanded="' + open + '" data-disclosure="' + id + '">' +
      esc(label) + '<span class="chev" aria-hidden="true"></span></button>' +
      '<div class="disclosure__body" id="' + id + '"' + (open ? '' : ' hidden') + '>' + bodyHtml + '</div>' +
      '</div>';
  }

  function bindDisclosures(root) {
    $$('.disclosure__btn', root || document).forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        var body = document.getElementById(btn.dataset.disclosure);
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!open));
        if (body) { if (open) body.setAttribute('hidden', ''); else body.removeAttribute('hidden'); }
      });
    });
  }

  window.__TAYA_UI = {
    $: $, $$: $$, esc: esc, pct100: pct100, pct1: pct1, money: money, money2: money2,
    num: num, signed: signed, signedMoney: signedMoney, state: state, toast: toast,
    goTo: goTo, render: render, panels: panels, C: C, intervalBarChart: intervalBarChart,
    funnelChart: funnelChart, divergingChart: divergingChart, equityChart: equityChart,
    legend: legend, peopleBar: peopleBar, disclosure: disclosure, bindDisclosures: bindDisclosures,
    svgOpen: svgOpen, txt: txt
  };
})();
