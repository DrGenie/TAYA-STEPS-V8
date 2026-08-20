/* ==========================================================================
   TAYA-STEPS v6.0 panels: Explore options, Compare pathways, Plan a service
   ========================================================================== */
(function () {
  'use strict';

  var T = window.TAYA;
  var U = window.__TAYA_UI;
  var $ = U.$, $$ = U.$$, esc = U.esc, state = U.state;
  var pct100 = U.pct100, money = U.money, num = U.num;
  var signed = U.signed, signedMoney = U.signedMoney;

  /* ======================================================================
     1. EXPLORE OPTIONS
     ====================================================================== */
  var openRows = {};

  function renderExplore() {
    renderLiveBar();
    renderPathwayControls($('#exploreControls'));
    renderExploreResults();
  }

  /** Sticky strip so the effect of any change is always on screen. */
  function renderLiveBar() {
    var host = $('#liveBar');
    if (!host) return;
    var b = T.bothPredictions(state.pathway);
    var r = T.resources(state.pathway, state.service);
    var prev = state.previousPathway;
    var pb = prev ? T.bothPredictions(prev) : null;
    var pr = prev ? T.resources(prev, state.service) : null;

    function move(now, before, invert, digits, asMoney) {
      if (before === null || before === undefined) return '<span class="live-item__move flat">&nbsp;</span>';
      var d = now - before;
      if (Math.abs(d) < (digits ? 0.005 : 0.5)) return '<span class="live-item__move flat">no change</span>';
      var good = invert ? d < 0 : d > 0;
      var shown = asMoney ? signedMoney(d) : signed(d, digits || 0);
      return '<span class="live-item__move ' + (good ? 'up' : 'down') + '">' +
        shown + ' since last change</span>';
    }

    host.innerHTML =
      '<div class="shell live-bar__inner">' +
      '<div class="live-bar__items">' +
      '<span class="live-item live-item--youth"><span class="live-item__label">Young people</span>' +
      '<span class="live-item__value">' + pct100(b.youth.p) + ' <span class="unit">in 100</span></span>' +
      move(pct100(b.youth.p), pb ? pct100(pb.youth.p) : null) + '</span>' +

      '<span class="live-item live-item--parent"><span class="live-item__label">Parents and carers</span>' +
      '<span class="live-item__value">' + pct100(b.parent.p) + ' <span class="unit">in 100</span></span>' +
      move(pct100(b.parent.p), pb ? pct100(pb.parent.p) : null) + '</span>' +

      '<span class="live-item"><span class="live-item__label">Staff needed</span>' +
      '<span class="live-item__value">' + num(r.fte, 2) + ' <span class="unit">full time</span></span>' +
      move(r.fte, pr ? pr.fte : null, true, 2) + '</span>' +

      '<span class="live-item"><span class="live-item__label">Cost a year</span>' +
      '<span class="live-item__value">' + money(r.annualCost) + '</span>' +
      move(r.annualCost, pr ? pr.annualCost : null, true, 0, true) + '</span>' +
      '</div>' +
      '<button type="button" class="btn btn--secondary btn--small" id="btnJumpResults">See the full result</button>' +
      '</div>';

    $('#btnJumpResults').addEventListener('click', function () {
      var band = $('#exploreResultsBand');
      window.scrollTo({ top: band.offsetTop - 90, behavior: 'smooth' });
    });
  }

  /** One collapsed row per feature. Tapping Change opens four big option buttons. */
  function renderPathwayControls(host) {
    var html = '';
    T.ATTRIBUTES.forEach(function (a, idx) {
      var open = !!openRows[a.key];
      html +=
        '<div class="choice-row' + (open ? ' is-open' : '') + '" data-row="' + a.key + '">' +
        '<div class="choice-row__head">' +
        '<span class="choice-row__num" aria-hidden="true">' + (idx + 1) + '</span>' +
        '<span class="choice-row__text">' +
        '<span class="choice-row__label">' + esc(a.short) + '</span>' +
        '<span class="choice-row__value" id="val-' + a.key + '">' + esc(T.levelLabel(a.key, state.pathway[a.key])) + '</span>' +
        '</span>' +
        '<button type="button" class="btn btn--secondary btn--small" data-open="' + a.key + '" ' +
        'aria-expanded="' + open + '" aria-controls="row-' + a.key + '">' +
        (open ? 'Close' : 'Change') + '<span class="sr-only"> ' + esc(a.short) + '</span></button>' +
        '</div>' +
        '<div class="choice-row__body" id="row-' + a.key + '"' + (open ? '' : ' hidden') + '>' +
        '<p class="field__hint">' + esc(a.question) + ' ' + esc(a.plain) + '</p>' +
        '<div class="options options--2" role="group" aria-label="' + esc(a.question) + '">' +
        a.levels.map(function (lv) {
          var on = state.pathway[a.key] === lv.value;
          return '<button type="button" class="option" data-attr="' + a.key + '" ' +
            'data-value="' + esc(lv.value) + '" aria-pressed="' + on + '">' +
            '<span class="option__label">' + esc(lv.label) + '</span>' +
            '<span class="option__desc">' + esc(lv.desc) + '</span>' +
            '</button>';
        }).join('') +
        '</div></div></div>';
    });
    host.innerHTML = html;

    $$('[data-open]', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.dataset.open;
        openRows[k] = !openRows[k];
        renderPathwayControls(host);
        var next = $('[data-open="' + k + '"]', host);
        if (next) next.focus();
      });
    });

    $$('.option', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.dataset.attr;
        if (state.pathway[key] === btn.dataset.value) { openRows[key] = false; renderExplore(); return; }
        state.previousPathway = Object.assign({}, state.pathway);
        state.pathway[key] = btn.dataset.value;
        state.allRows = null;
        openRows[key] = false;
        renderExplore();
        U.toast(T.ATTR_BY_KEY[key].short + ' updated',
          'Now set to ' + T.levelLabel(key, btn.dataset.value) + '.');
        var row = $('[data-row="' + key + '"]');
        if (row) {
          var target = $('[data-open="' + key + '"]', row);
          if (target) target.focus({ preventScroll: true });
        }
      });
    });
  }

  function setAllRowsOpen(open) {
    T.ATTRIBUTES.forEach(function (a) { openRows[a.key] = open; });
    renderPathwayControls($('#exploreControls'));
  }

  function pathwaySummaryList(p) {
    return '<dl class="pathway-summary" style="display:grid;grid-template-columns:auto 1fr;gap:.3rem 1rem;margin:0 0 1rem;font-size:.9375rem">' +
      T.ATTRIBUTES.map(function (a) {
        return '<dt style="font-weight:700;color:#4A555E">' + esc(a.short) + '</dt>' +
          '<dd style="margin:0">' + esc(T.levelLabel(a.key, p[a.key])) + '</dd>';
      }).join('') + '</dl>';
  }

  function renderExploreResults() {
    var p = state.pathway;
    var b = T.bothPredictions(p);
    var prev = state.previousPathway ? T.bothPredictions(state.previousPathway) : null;
    var res = T.resources(p, state.service);
    var prevRes = state.previousPathway ? T.resources(state.previousPathway, state.service) : null;

    var html = '';

    /* ---- the two headline results ---- */
    html += '<div class="result-grid">';
    html += resultCard('Young people', b.youth, prev ? prev.youth : null, false);
    html += resultCard('Parents and carers', b.parent, prev ? prev.parent : null, true);
    html += '</div>';

    /* ---- gap between the two ---- */
    html += gapBlock(b);

    /* ---- what moved since the last change ---- */
    if (prev && prevRes) html += changeBlock(b, prev, res, prevRes);

    /* ---- chart ---- */
    html += '<figure style="margin-top:1.5rem">' +
      U.intervalBarChart([
        { label: 'Young people', sub: 'would take up this configuration', value: b.youth.p, lo: b.youth.lo, hi: b.youth.hi, colour: U.C.youth },
        { label: 'Parents and carers', sub: 'would back this configuration', value: b.parent.p, lo: b.parent.lo, hi: b.parent.hi, colour: U.C.parent }
      ], { title: 'Predicted take-up for this configuration', desc: 'Two bars with intervals showing the range each estimate could fall in.' }) +
      '<figcaption>The black line on each bar is the range the estimate could fall in. A wider line means less certainty.</figcaption>' +
      '</figure>';

    /* ---- current configuration recap ---- */
    html += '<div class="callout callout--quiet"><h3>The configuration you have chosen</h3>' + pathwaySummaryList(p) + '</div>';

    $('#exploreResults').innerHTML = html;

    renderExplanationButtons(b, res);
    renderImprovements();
    U.bindDisclosures();
  }

  function resultCard(who, est, prev, isParent) {
    var verb = isParent ? 'would back this configuration' : 'would take up this configuration';
    var change = prev ? est.p - prev.p : null;
    var deltaHtml = '';
    if (change !== null && Math.abs(change) >= 0.005) {
      var cls = change > 0 ? 'delta delta--up' : 'delta delta--down';
      deltaHtml = '<div class="delta-row"><span class="' + cls + '">' +
        (change > 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(change * 100)) + ' in 100 since your last change</span></div>';
    }
    return '<div class="result-card' + (isParent ? ' result-card--parent' : '') + '">' +
      '<h3>' + esc(who) + '</h3>' +
      '<p class="result-value">' + pct100(est.p) + ' <small>out of 100</small></p>' +
      '<p class="result-range">Could reasonably be anywhere from ' + pct100(est.lo) + ' to ' + pct100(est.hi) + ' out of 100.</p>' +
      U.peopleBar(est.p) +
      '<p class="result-plain">About ' + pct100(est.p) + ' in every 100 ' + esc(verb) + '.</p>' +
      deltaHtml +
      '</div>';
  }

  function gapBlock(b) {
    var gap = b.youth.p - b.parent.p;
    var size = Math.abs(Math.round(gap * 100));
    var who = gap > 0 ? 'Young people are keener than parents and carers'
      : (gap < 0 ? 'Parents and carers are keener than young people' : 'Both groups sit at the same level');
    var cls, msg;
    if (!b.gapReliable) {
      cls = 'callout callout--quiet';
      msg = 'The difference between the two groups is small enough that it cannot be told apart from ordinary variation. Treat them as similar for now.';
    } else if (size >= 15) {
      cls = 'alert alert--warning';
      msg = who + ', by about ' + size + ' in 100. A difference this size is worth checking before a service commits to this configuration.';
    } else {
      cls = 'alert';
      msg = who + ', by about ' + size + ' in 100. This is a real difference but a modest one.';
    }
    var lo = Math.round(b.gapLo * 100), hi = Math.round(b.gapHi * 100);
    var rangeText;
    if (lo >= 0 && hi >= 0) {
      rangeText = 'Somewhere between ' + lo + ' and ' + hi + ' in 100 more for young people.';
    } else if (lo <= 0 && hi <= 0) {
      rangeText = 'Somewhere between ' + Math.abs(hi) + ' and ' + Math.abs(lo) + ' in 100 more for parents and carers.';
    } else {
      rangeText = 'Somewhere between ' + Math.abs(lo) + ' in 100 more for parents and carers and ' +
        hi + ' in 100 more for young people, so the direction itself is uncertain.';
    }
    return '<div class="' + cls + '" style="margin-top:1.5rem">' +
      '<span class="alert__title">Difference between young people and parents</span>' +
      '<p>' + esc(msg) + '</p>' +
      '<p class="mini-note">' + esc(rangeText) + '</p>' +
      '</div>';
  }

  function changeBlock(b, prev, res, prevRes) {
    var dY = b.youth.p - prev.youth.p;
    var dP = b.parent.p - prev.parent.p;
    var dH = res.annualHours - prevRes.annualHours;
    var dF = res.fte - prevRes.fte;
    var dC = res.annualCost - prevRes.annualCost;
    if (Math.abs(dY) < 0.002 && Math.abs(dP) < 0.002 && Math.abs(dH) < 1 && Math.abs(dC) < 1) return '';

    function chip(label, value, good) {
      var cls = 'delta';
      if (Math.abs(value) > 0.0001) cls += good ? ' delta--up' : ' delta--down';
      return '<span class="' + cls + '">' + esc(label) + '</span>';
    }
    return '<div class="callout"><h3>What changed when you made that adjustment</h3>' +
      '<div class="delta-row">' +
      chip('Young people ' + signed(dY * 100) + ' in 100', dY, dY > 0) +
      chip('Parents ' + signed(dP * 100) + ' in 100', dP, dP > 0) +
      chip('Staff time ' + signed(dH) + ' hours a year', dH, dH < 0) +
      chip('Workforce ' + signed(dF, 2) + ' full-time staff', dF, dF < 0) +
      chip('Cost ' + signedMoney(dC) + ' a year', dC, dC < 0) +
      '</div>' +
      '<p class="mini-note" style="margin-top:.75rem">Green means the change went in the direction most services would want. It is still a trade-off, not an instruction.</p>' +
      '</div>';
  }

  /* ---- explanation buttons ---- */
  function renderExplanationButtons(b, res) {
    var host = $('#exploreExplain');
    var html = '<h2>Understand this result</h2>' +
      '<p class="measure">Two questions, answered in plain words. Neither needs any technical background.</p>' +
      '<div class="btn-row" style="margin-bottom:1.25rem">' +
      '<button type="button" class="btn" id="btnWhy">Why is this result higher or lower?</button>' +
      '<button type="button" class="btn btn--secondary" id="btnWhat">What could I change?</button>' +
      '</div><div id="explainOutput"></div>';
    host.innerHTML = html;
    $('#btnWhy').addEventListener('click', function () { showWhy(); });
    $('#btnWhat').addEventListener('click', function () {
      document.getElementById('improveArea').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#improveArea').setAttribute('tabindex', '-1');
      $('#improveArea').focus({ preventScroll: true });
    });
  }

  function showWhy() {
    var p = state.pathway;
    var out = [];
    ['youth', 'parent'].forEach(function (group) {
      var contrib = T.contributions(group, p).filter(function (c) { return !c.same && Math.abs(c.effect) >= 0.005; });
      var label = group === 'youth' ? 'Young people' : 'Parents and carers';
      var body;
      if (!contrib.length) {
        body = '<p>Your configuration is close to the plain comparison configuration, so nothing is pulling the result strongly in either direction.</p>';
      } else {
        body = '<p>Compared with a plain configuration (one week wait, phone call, trained support worker, young person and worker agree what is shared, no extra check-ins, free), your choices move the result like this:</p><ul>';
        contrib.forEach(function (c) {
          var dir = c.effect > 0 ? 'raises' : 'lowers';
          body += '<li><strong>' + esc(c.chosen) + '</strong> instead of ' + esc(c.comparedWith) +
            ' ' + dir + ' take-up by about <strong>' + Math.abs(c.per100) + ' in 100</strong>.</li>';
        });
        body += '</ul>';
      }
      out.push('<div class="card card--plain" style="margin-bottom:1rem"><h3 style="margin-top:0">' + label + '</h3>' + body + '</div>');
    });

    $('#explainOutput').innerHTML =
      '<div class="alert alert--success"><span class="alert__title">Why this result is higher or lower</span>' +
      '<p>Each line below shows one of your choices and how far it shifts the result on its own.</p></div>' +
      out.join('') +
      '<p class="mini-note">These are approximate effects of one change at a time. Changing two things at once will not always add up exactly.</p>';
    U.toast('Explanation ready', 'Each choice is listed with how far it moves the result.');
  }

  function renderImprovements() {
    var host = $('#exploreImprove');
    var list = T.improvementOptions(state.pathway, state.service, 'youth');
    var gains = list.filter(function (x) { return x.mainChange > 0.004; }).slice(0, 5);
    var html = '<div id="improveArea"><h2>What could I change?</h2>';

    if (!gains.length) {
      html += '<div class="alert alert--success"><span class="alert__title">This configuration is already near the top for young people</span>' +
        '<p>No single change would raise predicted youth take-up much further. You could instead look at whether a cheaper configuration gives almost the same result.</p></div>' +
        '<div class="btn-row"><button type="button" class="btn btn--secondary" data-goto="compare">Compare cheaper configurations</button></div>';
    } else {
      html += '<p class="measure">Each row is a single change, and what it would cost you in staff time and money. Green means take-up goes up. The tool does not pick one for you.</p>';
      html += '<div class="table-wrap" tabindex="0"><table><caption>One change at a time, ranked by how much predicted youth take-up rises</caption>' +
        '<thead><tr><th scope="col">Change this</th><th scope="col">To this</th>' +
        '<th scope="col" class="num">Young people</th><th scope="col" class="num">Parents</th>' +
        '<th scope="col" class="num">Staff hours a year</th><th scope="col" class="num">Cost a year</th>' +
        '<th scope="col">Apply</th></tr></thead><tbody>';
      gains.forEach(function (g, i) {
        html += '<tr>' +
          '<th scope="row">' + esc(g.attribute) + '<br><span class="mini-note">now: ' + esc(g.from) + '</span></th>' +
          '<td>' + esc(g.to) + '</td>' +
          '<td class="num">' + signed(g.youthChange * 100) + ' in 100</td>' +
          '<td class="num">' + signed(g.parentChange * 100) + ' in 100</td>' +
          '<td class="num">' + signed(g.hoursChange) + '</td>' +
          '<td class="num">' + signedMoney(g.costChange) + '</td>' +
          '<td><button type="button" class="btn btn--tertiary btn--small" data-apply="' + i + '">Use this</button></td>' +
          '</tr>';
      });
      html += '</tbody></table></div>';
      html += '<p class="mini-note">Staff hours and cost use the service settings on the Plan a service screen. Change those settings if they do not match your service.</p>';
    }
    html += '</div>';
    host.innerHTML = html;

    $$('[data-apply]', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var g = gains[Number(btn.dataset.apply)];
        state.previousPathway = Object.assign({}, state.pathway);
        state.pathway = Object.assign({}, g.pathway);
        state.allRows = null;
        renderExplore();
        U.toast('Configuration updated', g.attribute + ' changed to ' + g.to + '.');
        window.scrollTo({ top: $('#exploreResultsBand').offsetTop - 12, behavior: 'smooth' });
      });
    });
  }

  /* ======================================================================
     2. COMPARE PATHWAYS
     ====================================================================== */
  function allRows() {
    if (!state.allRows) state.allRows = T.everyPathway(state.service);
    return state.allRows;
  }

  function renderCompare() {
    var rows = allRows();
    var picks = T.shortlists(rows);
    var current = T.bothPredictions(state.pathway);
    var currentRes = T.resources(state.pathway, state.service);

    var html = '<div class="pathway-list">';
    html += pathwayCard({
      name: 'The configuration you are working on',
      why: 'This is what you currently have on the Explore options screen.',
      row: {
        pathway: state.pathway,
        youth: current.youth.p, youthLo: current.youth.lo, youthHi: current.youth.hi,
        parent: current.parent.p, parentLo: current.parent.lo, parentHi: current.parent.hi,
        res: currentRes
      }
    }, true);
    picks.forEach(function (pick) { html += pathwayCard(pick, false); });
    html += '</div>';

    // reliability note comparing each shortlist entry with the current configuration
    html += '<div class="callout callout--navy" style="margin-top:1.5rem"><h3>Can these actually be told apart?</h3><ul>';
    picks.forEach(function (pick) {
      var d = T.distinguishable('youth', pick.row.pathway, state.pathway);
      html += '<li><strong>' + esc(pick.name) + ':</strong> ' +
        (d.reliable
          ? 'predicted youth take-up is reliably different from your current configuration.'
          : 'predicted youth take-up cannot be reliably told apart from your current configuration. Choose on cost, staff time or fit instead.') +
        '</li>';
    });
    html += '</ul></div>';

    html += '<figure style="margin-top:1.5rem">' +
      U.intervalBarChart(picks.map(function (pick) {
        return {
          label: pick.name.length > 34 ? pick.name.slice(0, 33) + '\u2026' : pick.name,
          sub: pct100(pick.row.parent) + '% for parents',
          value: pick.row.youth, lo: pick.row.youthLo, hi: pick.row.youthHi, colour: U.C.youth
        };
      }), { title: 'Predicted youth take-up across the shortlist', labelW: 230 }) +
      '<figcaption>Bars show predicted youth take-up. Where the black lines overlap heavily, the configurations cannot be reliably separated.</figcaption>' +
      '</figure>';

    $('#shortlistArea').innerHTML = html;
    bindApplyButtons($('#shortlistArea'));

    renderLimitControls();
    U.bindDisclosures();
  }

  function pathwayCard(pick, isCurrent) {
    var r = pick.row;
    return '<div class="pathway"' + (isCurrent ? ' style="border-left-color:#007680;background:#EAF5F5"' : '') + '>' +
      '<h3>' + esc(pick.name) + '</h3>' +
      '<p class="mini-note" style="margin-bottom:.75rem">' + esc(pick.why) + '</p>' +
      '<div class="pathway__scores">' +
      '<span style="color:#006269">Young people ' + pct100(r.youth) + ' in 100</span>' +
      '<span style="color:#910048">Parents ' + pct100(r.parent) + ' in 100</span>' +
      '</div>' +
      '<dl>' +
      T.ATTRIBUTES.map(function (a) {
        return '<dt>' + esc(a.short) + ':</dt><dd>' + esc(T.levelLabel(a.key, r.pathway[a.key])) + '</dd>';
      }).join('') +
      '</dl>' +
      '<p class="mini-note">Needs about ' + num(r.res.annualHours) + ' staff hours a year, ' +
      num(r.res.fte, 2) + ' full-time staff, and ' + money(r.res.annualCost) + ' a year. ' +
      'Family pays ' + money(Number(r.pathway.cost)) + '.</p>' +
      (isCurrent ? '' : '<button type="button" class="btn btn--secondary btn--small" data-use-pathway=\'' +
        esc(JSON.stringify(r.pathway)) + '\'>Load this configuration</button>') +
      '</div>';
  }

  function bindApplyButtons(root) {
    $$('[data-use-pathway]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.previousPathway = Object.assign({}, state.pathway);
        state.pathway = JSON.parse(btn.dataset.usePathway);
        U.toast('Configuration loaded', 'Opening it on the Explore options screen.');
        U.goTo('explore');
      });
    });
  }

  function defaultLimits() {
    var r = T.resources(state.pathway, state.service);
    return {
      maxWaitWeeks: 4,
      maxFte: Math.max(state.service.availableFte, 0.1),
      maxCost: state.service.budget,
      minYouth: 50,
      minParent: 50,
      maxFamilyCost: 150
    };
  }

  function renderLimitControls() {
    if (!state.limits) state.limits = defaultLimits();
    var L = state.limits;
    var host = $('#limitControls');
    host.innerHTML =
      '<div class="field-grid field-grid--3" style="margin-bottom:1.5rem">' +
      numberField('limMaxWait', 'Longest wait you could offer', 'In weeks. Four weeks means no limit here.', L.maxWaitWeeks, { min: 0.4, max: 4, step: 0.1 }) +
      numberField('limMaxFte', 'Most staff you could put on this', 'Full-time equivalent. 1 means one full-time person.', L.maxFte, { min: 0.05, max: 20, step: 0.05 }) +
      numberField('limMaxCost', 'Most you could spend in a year', 'In dollars.', L.maxCost, { min: 0, max: 10000000, step: 1000, prefix: '$' }) +
      numberField('limMinYouth', 'Lowest youth take-up you would accept', 'Out of 100 young people.', L.minYouth, { min: 0, max: 100, step: 1 }) +
      numberField('limMinParent', 'Lowest parent support you would accept', 'Out of 100 parents and carers.', L.minParent, { min: 0, max: 100, step: 1 }) +
      selectField('limMaxFamily', 'Most a family should pay', 'Out-of-pocket cost.', [
        ['0', 'Nothing'], ['25', 'Up to $25'], ['75', 'Up to $75'], ['150', 'Up to $150']
      ], String(L.maxFamilyCost)) +
      '</div>';
  }

  function readLimits() {
    return {
      maxWaitWeeks: Number($('#limMaxWait').value) || 4,
      maxFte: Number($('#limMaxFte').value) || 0.05,
      maxCost: Number($('#limMaxCost').value) || 0,
      minYouth: Number($('#limMinYouth').value) || 0,
      minParent: Number($('#limMinParent').value) || 0,
      maxFamilyCost: Number($('#limMaxFamily').value)
    };
  }

  function applyLimits() {
    state.limits = readLimits();
    var rows = allRows();
    var fit = T.feasible(rows, state.limits);
    var host = $('#feasibleArea');

    if (!fit.length) {
      host.innerHTML =
        '<div class="alert alert--error"><span class="alert__title">Nothing fits inside all of those limits</span>' +
        '<p>No configuration meets every limit at once. Try raising one limit at a time and running it again. The two limits that most often block everything are the amount of staff time and the lowest take-up you will accept.</p></div>' +
        suggestRelaxation(rows, state.limits);
      U.toast('No configurations fit', 'Try relaxing one limit at a time.');
      return;
    }

    fit.sort(function (a, b) { return b.youth - a.youth; });
    var top = fit.slice(0, 6);
    var best = fit[0];

    var html =
      '<div class="alert alert--success"><span class="alert__title">' + num(fit.length) + ' configurations fit inside your limits</span>' +
      '<p>The six with the highest predicted youth take-up are shown below. They are not ranked by quality, only by predicted take-up.</p></div>';

    html += '<div class="table-wrap" tabindex="0"><table><caption>Configurations that fit your stated limits</caption><thead><tr>' +
      '<th scope="col">Wait</th><th scope="col">Contact</th><th scope="col">Worker</th>' +
      '<th scope="col">Parent role</th><th scope="col">Check-ins</th><th scope="col">Family pays</th>' +
      '<th scope="col" class="num">Young people</th><th scope="col" class="num">Parents</th>' +
      '<th scope="col" class="num">Staff</th><th scope="col" class="num">Cost a year</th><th scope="col">Use</th>' +
      '</tr></thead><tbody>';
    top.forEach(function (r) {
      html += '<tr>' +
        '<td>' + esc(T.levelLabel('wait', r.pathway.wait)) + '</td>' +
        '<td>' + esc(T.levelLabel('mode', r.pathway.mode)) + '</td>' +
        '<td>' + esc(T.levelLabel('provider', r.pathway.provider)) + '</td>' +
        '<td>' + esc(T.levelLabel('parent', r.pathway.parent)) + '</td>' +
        '<td>' + esc(T.levelLabel('contacts', r.pathway.contacts)) + '</td>' +
        '<td>' + money(Number(r.pathway.cost)) + '</td>' +
        '<td class="num">' + pct100(r.youth) + ' in 100</td>' +
        '<td class="num">' + pct100(r.parent) + ' in 100</td>' +
        '<td class="num">' + num(r.res.fte, 2) + '</td>' +
        '<td class="num">' + money(r.res.annualCost) + '</td>' +
        '<td><button type="button" class="btn btn--tertiary btn--small" data-use-pathway=\'' + esc(JSON.stringify(r.pathway)) + '\'>Use</button></td>' +
        '</tr>';
    });
    html += '</tbody></table></div>';

    // reliability across the fitting set
    var ambiguous = top.filter(function (r) {
      return !T.distinguishable('youth', r.pathway, best.pathway).reliable;
    }).length;
    if (ambiguous > 1) {
      html += '<div class="alert alert--warning"><span class="alert__title">Several of these are effectively tied</span>' +
        '<p>' + ambiguous + ' of the six cannot be reliably told apart from the top one on predicted youth take-up. Where configurations are tied, choose on cost, staff time, or what suits your local context.</p></div>';
    }

    host.innerHTML = html;
    bindApplyButtons(host);
  }

  function suggestRelaxation(rows, limits) {
    var tests = [
      { key: 'maxFte', label: 'staff time', fmt: function (v) { return num(v, 2) + ' full-time staff'; } },
      { key: 'maxCost', label: 'annual budget', fmt: function (v) { return money(v); } },
      { key: 'minYouth', label: 'lowest youth take-up', fmt: function (v) { return num(v) + ' in 100'; } },
      { key: 'maxWaitWeeks', label: 'longest wait', fmt: function (v) { return num(v, 1) + ' weeks'; } },
      { key: 'maxFamilyCost', label: 'most a family pays', fmt: function (v) { return money(v); } }
    ];
    var out = [];
    tests.forEach(function (t) {
      var relaxed = Object.assign({}, limits);
      if (t.key === 'minYouth') relaxed.minYouth = 0;
      else if (t.key === 'maxFamilyCost') relaxed.maxFamilyCost = 150;
      else relaxed[t.key] = relaxed[t.key] * 3 + 1;
      var n = T.feasible(rows, relaxed).length;
      if (n > 0) out.push('<li>Relaxing the <strong>' + t.label + '</strong> limit on its own would open up ' + num(n) + ' configurations.</li>');
    });
    if (!out.length) return '';
    return '<div class="callout"><h3>What to relax first</h3><ul>' + out.join('') + '</ul></div>';
  }

  /* ======================================================================
     3. PLAN A SERVICE
     ====================================================================== */
  function numberField(id, label, hint, value, opts) {
    opts = opts || {};
    var input = '<input type="number" id="' + id + '" value="' + value + '"' +
      (opts.min !== undefined ? ' min="' + opts.min + '"' : '') +
      (opts.max !== undefined ? ' max="' + opts.max + '"' : '') +
      (opts.step !== undefined ? ' step="' + opts.step + '"' : '') +
      ' inputmode="decimal">';
    var control = opts.prefix
      ? '<span class="input-prefix"><span aria-hidden="true">' + esc(opts.prefix) + '</span>' + input + '</span>'
      : input;
    return '<div class="field"><label class="field__label" for="' + id + '">' + esc(label) + '</label>' +
      (hint ? '<span class="field__hint">' + esc(hint) + '</span>' : '') + control + '</div>';
  }

  function selectField(id, label, hint, options, value) {
    return '<div class="field"><label class="field__label" for="' + id + '">' + esc(label) + '</label>' +
      (hint ? '<span class="field__hint">' + esc(hint) + '</span>' : '') +
      '<select id="' + id + '">' + options.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select></div>';
  }

  function renderPlan() {
    var s = state.service;
    var host = $('#serviceControls');

    host.innerHTML =
      '<h2 style="margin-top:0">Step 1. Who you expect to see</h2>' +
      '<div class="field-grid field-grid--3">' +
      numberField('svEligible', 'Young people who could be offered support each year', 'Aged 12 to 15 and meeting your criteria.', s.eligible, { min: 1, max: 200000, step: 10 }) +
      numberField('svOffer', 'Share of those who actually get an offer', 'Out of 100. Allows for the ones you never reach.', s.offerRate, { min: 1, max: 100, step: 1 }) +
      selectField('svCombine', 'How to count take-up', 'The safest default counts young people only.', [
        ['youth', 'Count young people only (default)'],
        ['lower', 'Use whichever group is lower'],
        ['both', 'Require both young person and parent to agree']
      ], s.combine) +
      '</div>' +

      '<h2>Step 2. How much time each young person takes</h2>' +
      '<div class="field-grid field-grid--3">' +
      numberField('svFirst', 'First contact', 'Minutes.', s.firstMinutes, { min: 5, max: 240, step: 5 }) +
      numberField('svCheck', 'Each brief check-in', 'Minutes.', s.checkMinutes, { min: 5, max: 120, step: 5 }) +
      numberField('svReview', 'Review contact', 'Minutes.', s.reviewMinutes, { min: 5, max: 240, step: 5 }) +
      '</div>' +
      '<div class="switch-row" role="group" aria-label="Extra time to include">' +
      '<button type="button" class="switch" data-toggle="parentExtra" aria-pressed="' + s.parentExtra + '">Include parent or carer contact time</button>' +
      '<button type="button" class="switch" data-toggle="modeExtra" aria-pressed="' + s.modeExtra + '">Include travel and configuration time</button>' +
      '</div>' +

      '<h2>Step 3. What it costs and what you have</h2>' +
      '<div class="field-grid field-grid--3">' +
      numberField('svAdmin', 'Extra time for notes and coordination', 'Added as a percentage on top of contact time.', s.adminLoad, { min: 0, max: 200, step: 5 }) +
      numberField('svRate', 'Hourly rate for the worker', 'Leave at 0 to use the standard rate for the worker type you chose.', s.hourlyOverride, { min: 0, max: 500, step: 1, prefix: '$' }) +
      numberField('svNonLabour', 'Other cost for each young person', 'Materials, interpreting, records.', s.nonLabour, { min: 0, max: 2000, step: 1, prefix: '$' }) +
      numberField('svFteHours', 'Hours one full-time person can give this work in a year', 'After leave, training and other duties.', s.fteHours, { min: 200, max: 2200, step: 10 }) +
      numberField('svAvailFte', 'Staff you actually have for this', 'Full-time equivalent.', s.availableFte, { min: 0.05, max: 50, step: 0.05 }) +
      numberField('svBudget', 'Budget you have for a year', '', s.budget, { min: 0, max: 50000000, step: 1000, prefix: '$' }) +
      '</div>' +
      '<div class="btn-row" style="margin-bottom:1.5rem">' +
      '<button type="button" class="btn" id="btnRecalc">Update the numbers</button>' +
      '<button type="button" class="btn btn--secondary" id="btnResetService">Reset to the starting values</button>' +
      '</div>' +
      U.disclosure('planPathway', 'Show the configuration these numbers are based on',
        pathwaySummaryList(state.pathway) +
        '<div class="btn-row"><button type="button" class="btn btn--secondary btn--small" data-goto="explore">Change the configuration</button></div>');

    $('#btnRecalc').addEventListener('click', function () {
      readService();
      state.allRows = null;
      renderPlanResults();
      renderStepped();
      U.toast('Numbers updated', 'Staff time and cost have been recalculated.');
    });
    $('#btnResetService').addEventListener('click', function () {
      state.service = Object.assign({}, T.DEFAULT_SERVICE);
      state.allRows = null;
      renderPlan();
      U.toast('Settings reset', 'The starting values are back.');
    });
    $$('[data-toggle]', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.dataset.toggle;
        state.service[k] = !state.service[k];
        btn.setAttribute('aria-pressed', String(state.service[k]));
        state.allRows = null;
        renderPlanResults();
        renderStepped();
      });
    });
    $$('input,select', host).forEach(function (el) {
      el.addEventListener('change', function () {
        readService();
        state.allRows = null;
        renderPlanResults();
        renderStepped();
      });
    });

    U.bindDisclosures(host);
    renderPlanResults();
    renderStepped();
  }

  function readService() {
    var s = state.service;
    function n(id, fallback) { var v = Number($('#' + id).value); return isNaN(v) ? fallback : v; }
    s.eligible = Math.max(1, n('svEligible', s.eligible));
    s.offerRate = T.clamp(n('svOffer', s.offerRate), 1, 100);
    s.combine = $('#svCombine').value;
    s.firstMinutes = Math.max(5, n('svFirst', s.firstMinutes));
    s.checkMinutes = Math.max(5, n('svCheck', s.checkMinutes));
    s.reviewMinutes = Math.max(5, n('svReview', s.reviewMinutes));
    s.adminLoad = Math.max(0, n('svAdmin', s.adminLoad));
    s.hourlyOverride = Math.max(0, n('svRate', s.hourlyOverride));
    s.nonLabour = Math.max(0, n('svNonLabour', s.nonLabour));
    s.fteHours = Math.max(200, n('svFteHours', s.fteHours));
    s.availableFte = Math.max(0.05, n('svAvailFte', s.availableFte));
    s.budget = Math.max(0, n('svBudget', s.budget));
  }

  function renderPlanResults() {
    var p = state.pathway, s = state.service;
    var r = T.resources(p, s);
    var b = T.bothPredictions(p);

    var html = '<div class="stat-strip">' +
      stat('Young people who would start', num(r.starters), 'From ' + num(r.offered) + ' offered out of ' + num(s.eligible) + ' eligible') +
      stat('Professional hours a year', num(r.annualHours), num(r.hoursEach, 1) + ' hours for each young person') +
      stat('Staff needed', num(r.fte, 2) + ' full time', 'You said you have ' + num(s.availableFte, 2)) +
      stat('Cost to run for a year', money(r.annualCost), money(r.costEach) + ' for each young person') +
      '</div>';

    // capacity verdict
    if (r.withinWorkforce && r.withinBudget) {
      html += '<div class="alert alert--success"><span class="alert__title">This fits inside the staff and budget you entered</span>' +
        '<p>You would use about ' + pct100(r.fte / s.availableFte) + ' per cent of the staff time you have, and about ' +
        pct100(r.annualCost / Math.max(s.budget, 1)) + ' per cent of your budget.</p></div>';
    } else {
      var problems = [];
      if (!r.withinWorkforce) problems.push('you would need ' + num(r.fte, 2) + ' full-time staff but you entered ' + num(s.availableFte, 2));
      if (!r.withinBudget) problems.push('it would cost ' + money(r.annualCost) + ' but your budget is ' + money(s.budget));
      html += '<div class="alert alert--warning"><span class="alert__title">This does not fit what you have</span>' +
        '<p>As entered, ' + esc(problems.join(', and ')) + '.</p>' +
        '<p>You have three options: reduce how many young people you take on, choose a lighter configuration, or ask for more resources.</p>' +
        '<div class="btn-row" style="margin-top:.75rem"><button type="button" class="btn btn--small" data-goto="compare">Find configurations that fit</button></div>' +
        '</div>';
    }

    html += '<div class="card-grid card-grid--2" style="margin-top:1.5rem">' +
      '<div class="card"><h3>How the time per young person is built up</h3>' +
      '<div class="table-wrap" tabindex="0"><table><tbody>' +
      '<tr><th scope="row">First contact</th><td class="num">' + num(s.firstMinutes) + ' min</td></tr>' +
      '<tr><th scope="row">Check-ins (' + esc(p.contacts) + ')</th><td class="num">' + num(Number(p.contacts) * s.checkMinutes) + ' min</td></tr>' +
      '<tr><th scope="row">Review</th><td class="num">' + num(s.reviewMinutes) + ' min</td></tr>' +
      '<tr><th scope="row">Travel and configuration</th><td class="num">' + num(r.minutes.mode) + ' min</td></tr>' +
      '<tr><th scope="row">Parent or carer time</th><td class="num">' + num(r.minutes.parent) + ' min</td></tr>' +
      '<tr><th scope="row">Notes and coordination</th><td class="num">' + num(r.hoursEach * 60 - r.minutesEach) + ' min</td></tr>' +
      '<tr><th scope="row"><strong>Total for each young person</strong></th><td class="num"><strong>' + num(r.hoursEach * 60) + ' min</strong></td></tr>' +
      '</tbody></table></div></div>' +

      '<div class="card card--navy"><h3>What families pay, kept separate</h3>' +
      '<p>Families would pay <strong>' + money(r.familyCost) + '</strong> each under this configuration. Across ' + num(r.starters) +
      ' young people that is <strong>' + money(r.familyCost * r.starters) + '</strong> collected from families over a year.</p>' +
      '<p class="mini-note">Family out-of-pocket cost is never counted as part of the cost of running the service. It is shown here because it affects whether families take up the offer.</p>' +
      '<p><strong>Predicted take-up used in this calculation:</strong> ' + pct100(r.takeUpRate) + ' in 100 ' +
      '(' + esc(combineLabel(s.combine)) + ').</p>' +
      '<p class="mini-note">Young people alone: ' + pct100(b.youth.p) + ' in 100. Parents alone: ' + pct100(b.parent.p) + ' in 100.</p>' +
      '</div></div>';

    $('#planResults').innerHTML = html;
    renderPlanGain(r);
  }

  function combineLabel(k) {
    if (k === 'both') return 'both young person and parent must agree';
    if (k === 'lower') return 'whichever group is lower';
    return 'young people only';
  }

  function stat(label, value, note) {
    return '<div class="stat"><span class="stat__label">' + esc(label) + '</span>' +
      '<span class="stat__value">' + esc(value) + '</span>' +
      (note ? '<span class="stat__note">' + esc(note) + '</span>' : '') + '</div>';
  }

  /** What you get for spending more, one feature change at a time. */
  function renderPlanGain(currentRes) {
    var list = T.improvementOptions(state.pathway, state.service, 'youth');
    var withCost = list.filter(function (x) { return x.costChange > 1 && x.mainChange > 0.002; });
    withCost.sort(function (a, b) { return (b.mainChange / b.costChange) - (a.mainChange / a.costChange); });
    var top = withCost.slice(0, 6);

    var html = '<h2>What you get if you spend more</h2>';
    if (!top.length) {
      html += '<div class="callout callout--quiet"><p>From this configuration, no single change both raises predicted take-up and costs more. Changes that raise take-up here would also save money or leave cost roughly unchanged.</p></div>';
      $('#planGain').innerHTML = html;
      return;
    }
    html += '<p class="measure">Each row shows one change, what it adds to predicted take-up, and what it adds to your annual cost. The last column is how many extra dollars each additional young person costs you.</p>';
    html += '<div class="table-wrap" tabindex="0"><table><caption>Extra take-up for extra spending</caption><thead><tr>' +
      '<th scope="col">Change</th><th scope="col" class="num">Extra young people a year</th>' +
      '<th scope="col" class="num">Extra staff hours</th><th scope="col" class="num">Extra cost a year</th>' +
      '<th scope="col" class="num">Cost per extra young person</th></tr></thead><tbody>';
    top.forEach(function (g) {
      var extraPeople = g.mainChange * state.service.eligible * (state.service.offerRate / 100);
      html += '<tr>' +
        '<th scope="row">' + esc(g.attribute) + ': ' + esc(g.from) + ' to ' + esc(g.to) + '</th>' +
        '<td class="num">' + signed(extraPeople) + '</td>' +
        '<td class="num">' + signed(g.hoursChange) + '</td>' +
        '<td class="num">' + signedMoney(g.costChange) + '</td>' +
        '<td class="num">' + (extraPeople > 0.5 ? money(g.costChange / extraPeople) : 'not meaningful') + '</td>' +
        '</tr>';
    });
    html += '</tbody></table></div>';
    html += '<p class="mini-note">These figures show what changes, not whether the change is worth making. That judgement depends on what your service is trying to achieve.</p>';
    $('#planGain').innerHTML = html;
  }

  /* ---- stepped support ---- */
  function renderStepped() {
    var host = $('#steppedControls');
    var st = state.stepped;
    host.innerHTML =
      '<div class="field-grid field-grid--3">' +
      numberField('stShare', 'Share who are assessed as needing more than low-intensity support', 'Out of 100. A planning assumption, not a prediction about any young person.', st.sharedNeedingMore, { min: 0, max: 100, step: 1 }) +
      selectField('stProvider', 'Who provides the added support', '', Object.keys(T.PROVIDER_RATES).map(function (k) {
        return [k, T.levelLabel('provider', k)];
      }), st.addedProvider) +
      selectField('stContacts', 'Contacts in the added support', '', [['1', '1 contact'], ['2', '2 contacts'], ['4', '4 contacts']], st.addedContacts) +
      numberField('stAssess', 'Assessment time before added support', 'Minutes.', st.assessmentMinutes, { min: 0, max: 240, step: 5 }) +
      '</div>';

    $$('input,select', host).forEach(function (el) {
      el.addEventListener('change', function () {
        st.sharedNeedingMore = T.clamp(Number($('#stShare').value) || 0, 0, 100);
        st.addedProvider = $('#stProvider').value;
        st.addedContacts = $('#stContacts').value;
        st.assessmentMinutes = Math.max(0, Number($('#stAssess').value) || 0);
        renderSteppedResults();
      });
    });
    renderSteppedResults();
  }

  function renderSteppedResults() {
    var s = state.service;
    var out = T.stepped(state.pathway, s, state.stepped);
    var html = '<div class="table-wrap" tabindex="0"><table><caption>Low-intensity support for everyone, compared with added support for some</caption>' +
      '<thead><tr><th scope="col">What you are comparing</th>' +
      '<th scope="col" class="num">Young people</th><th scope="col" class="num">Staff hours a year</th>' +
      '<th scope="col" class="num">Staff needed</th><th scope="col" class="num">Cost a year</th></tr></thead><tbody>' +
      '<tr><th scope="row">Low-intensity support only</th>' +
      '<td class="num">' + num(out.low.starters) + '</td>' +
      '<td class="num">' + num(out.low.annualHours) + '</td>' +
      '<td class="num">' + num(out.low.fte, 2) + '</td>' +
      '<td class="num">' + money(out.low.annualCost) + '</td></tr>' +
      '<tr><th scope="row">Added support for ' + pct100(out.addedShare) + ' in 100 who are assessed as needing it</th>' +
      '<td class="num">' + num(out.peopleStepped) + ' step up</td>' +
      '<td class="num">' + num(out.totalHours) + '</td>' +
      '<td class="num">' + num(out.totalFte, 2) + '</td>' +
      '<td class="num">' + money(out.totalCost) + '</td></tr>' +
      '<tr><th scope="row"><strong>Difference</strong></th>' +
      '<td class="num">' + num(out.peopleStepped) + '</td>' +
      '<td class="num">' + signed(out.extraHours) + '</td>' +
      '<td class="num">' + signed(out.totalFte - out.low.fte, 2) + '</td>' +
      '<td class="num">' + signedMoney(out.extraCost) + '</td></tr>' +
      '</tbody></table></div>';

    html += '<div class="callout"><h3>What this comparison does and does not say</h3>' +
      '<p>It says: if ' + pct100(out.addedShare) + ' in 100 young people are assessed as needing more, you would need about ' +
      num(out.extraHours) + ' additional staff hours and about ' + money(out.extraCost) + ' more a year.</p>' +
      '<p>It does not say: which young people need more support, or when to step someone up. That is decided by clinical assessment carried out by a qualified person.</p></div>';

    $('#steppedResults').innerHTML = html;
  }

  /* ---- register ---- */
  U.panels.explore = renderExplore;
  U.panels.compare = renderCompare;
  U.panels.plan = renderPlan;

  U.renderPathwayControls = renderPathwayControls;
  U.setAllRowsOpen = setAllRowsOpen;
  U.pathwaySummaryList = pathwaySummaryList;
  U.numberField = numberField;
  U.selectField = selectField;
  U.stat = stat;
  U.applyLimits = applyLimits;
  U.defaultLimits = defaultLimits;
  U.bindApplyButtons = bindApplyButtons;
})();
