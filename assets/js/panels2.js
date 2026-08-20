/* ==========================================================================
   TAYA-STEPS v6.0 panels: Follow-through, Fairness check, Family conversation,
   Where numbers come from, and start-up wiring.
   ========================================================================== */
(function () {
  'use strict';

  var T = window.TAYA;
  var U = window.__TAYA_UI;
  var $ = U.$, $$ = U.$$, esc = U.esc, state = U.state;
  var pct100 = U.pct100, money = U.money, num = U.num, signed = U.signed;

  /* ======================================================================
     4. FOLLOW-THROUGH
     ====================================================================== */
  function modelledCounts() {
    var s = state.service;
    var r = T.resources(state.pathway, s);
    var eligible = s.eligible;
    var offered = r.offered;
    var accepted = offered * r.takeUpRate;
    // Plain planning assumptions for the stages the preference model does not cover.
    var commenced = accepted * 0.82;
    var engaged = commenced * 0.71;
    var reviewed = engaged * 0.84;
    return {
      eligible: Math.round(eligible),
      offered: Math.round(offered),
      accepted: Math.round(accepted),
      commenced: Math.round(commenced),
      engaged: Math.round(engaged),
      reviewed: Math.round(reviewed)
    };
  }

  function renderFollow() {
    var note = $('#funnelSourceNote');
    if (state.funnelSource === 'model') {
      note.textContent = 'You are looking at predicted numbers. The first three stages come from the preference model. ' +
        'The last three use plain planning assumptions, because the survey does not measure what people actually do.';
    } else {
      note.textContent = 'You are looking at numbers you have entered. These are observed counts. Nothing here is predicted, and nothing here changes the model.';
    }

    $$('[data-funnel-source]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.funnelSource === state.funnelSource));
    });

    var host = $('#funnelControls');
    if (state.funnelSource === 'observed') {
      var o = state.observedFunnel;
      host.innerHTML =
        '<h2 style="margin-top:1.5rem">Enter what you recorded</h2>' +
        '<p class="measure">Enter counts of young people. Leave anything you do not have as it is.</p>' +
        '<div class="field-grid field-grid--3">' +
        T.FUNNEL_STAGES.map(function (st) {
          return U.numberField('fn_' + st.key, st.label, st.help, o[st.key], { min: 0, max: 1000000, step: 1 });
        }).join('') +
        '</div>' +
        '<div class="btn-row" style="margin-bottom:1.5rem">' +
        '<button type="button" class="btn" id="btnFunnelUpdate">Update the pathway</button>' +
        '<button type="button" class="btn btn--secondary" id="btnFunnelClear">Reset these numbers</button>' +
        '</div>';
      on('btnFunnelUpdate', function () {
        T.FUNNEL_STAGES.forEach(function (st) {
          state.observedFunnel[st.key] = Math.max(0, Number($('#fn_' + st.key).value) || 0);
        });
        renderFunnelResults();
        U.toast('Pathway updated', 'The chart now uses the numbers you entered.');
      });
      on('btnFunnelClear', function () {
        state.observedFunnel = { eligible: 240, offered: 205, accepted: 138, commenced: 106, engaged: 74, reviewed: 61 };
        renderFollow();
      });
    } else {
      host.innerHTML =
        '<div class="callout callout--quiet" style="margin-top:1.5rem">' +
        '<h3>These numbers follow your current configuration</h3>' +
        U.pathwaySummaryList(state.pathway) +
        '<div class="btn-row"><button type="button" class="btn btn--secondary btn--small" data-goto="explore">Change the configuration</button>' +
        '<button type="button" class="btn btn--secondary btn--small" data-goto="plan">Change how many people you expect</button></div>' +
        '</div>';
    }

    renderFunnelResults();
  }

  function renderFunnelResults() {
    var counts = state.funnelSource === 'observed' ? state.observedFunnel : modelledCounts();
    var f = T.funnel(counts);
    var biggest = f.biggest;
    var tagHtml = state.funnelSource === 'observed'
      ? '<span class="tag tag--teal">Observed numbers you entered</span>'
      : '<span class="tag tag--sim">Predicted from simulated data</span>';

    var html = tagHtml +
      '<figure style="margin-top:1rem">' + U.funnelChart(f.stages, biggest ? biggest.key : null) +
      '<figcaption>Each bar is the number of young people who reach that stage. The bar in a different colour is where the biggest single loss happens.</figcaption></figure>';

    if (biggest && biggest.dropN > 0) {
      html += '<div class="alert alert--warning"><span class="alert__title">The biggest loss is between ' +
        esc(biggest.fromPrevShort) + ' and ' + esc(biggest.short) + '</span>' +
        '<p>About <strong>' + num(biggest.dropN) + ' young people</strong> are lost at that point, which is ' +
        pct100(biggest.dropPct) + ' out of every 100 who reached the stage before it.</p>' +
        '<p>' + esc(gapAdvice(biggest.key)) + '</p></div>';
    }

    html += '<div class="table-wrap" tabindex="0"><table><caption>Every stage, with the loss at each step</caption>' +
      '<thead><tr><th scope="col">Stage</th><th scope="col" class="num">Young people</th>' +
      '<th scope="col" class="num">Lost since the previous stage</th>' +
      '<th scope="col" class="num">Share of the starting group</th></tr></thead><tbody>';
    f.stages.forEach(function (st) {
      html += '<tr><th scope="row">' + esc(st.label) + '<br><span class="mini-note">' + esc(st.help) + '</span></th>' +
        '<td class="num">' + num(st.n) + '</td>' +
        '<td class="num">' + (st.fromPrev ? num(st.dropN) + ' (' + pct100(st.dropPct) + '%)' : 'not applicable') + '</td>' +
        '<td class="num">' + pct100(st.shareOfStart) + '%</td></tr>';
    });
    html += '</tbody></table></div>';

    // where the losses concentrate
    var ranked = f.stages.filter(function (s) { return s.fromPrev; })
      .slice().sort(function (a, b) { return b.dropN - a.dropN; }).slice(0, 3);
    html += '<div class="callout"><h3>Where to put your effort first</h3><ol>' +
      ranked.map(function (s) {
        return '<li><strong>' + esc(s.fromPrev) + ' to ' + esc(s.label) + ':</strong> ' +
          num(s.dropN) + ' young people lost. ' + esc(gapAdvice(s.key)) + '</li>';
      }).join('') + '</ol>' +
      '<p class="mini-note">These are the largest losses by number, not by importance. A small loss at a late stage can still matter a great deal.</p></div>';

    $('#funnelResults').innerHTML = html;
  }

  function gapAdvice(key) {
    var advice = {
      offered: 'Losses here are about reach. Check who is being identified, and whether some young people never get an offer at all.',
      accepted: 'Losses here are about the offer itself. This is the part TAYA-STEPS models, so try changing waiting time, contact type or cost on the Explore options screen.',
      commenced: 'Losses here are about the gap between saying yes and turning up. Look at booking, reminders, transport and how long the wait actually is.',
      engaged: 'Losses here are about staying involved. Look at whether contacts are useful, timed well, and easy to attend.',
      reviewed: 'Losses here are about closing the loop. Look at whether reviews are booked at the time of the first contact rather than left to chance.'
    };
    return advice[key] || 'Look at what happens in practice between these two stages.';
  }

  /* ======================================================================
     5. FAIRNESS CHECK
     ====================================================================== */
  function renderFairness() {
    var sel = $('#equityGroup');
    if (!sel.options.length) {
      sel.innerHTML = T.model.subgroups.groups.map(function (g) {
        return '<option value="' + esc(g.id) + '">' + esc(g.label) + '</option>';
      }).join('');
      sel.addEventListener('change', function () {
        state.equityGroup = sel.value;
        renderEquityResults();
      });
    }
    sel.value = state.equityGroup;
    renderEquityResults();
  }

  function renderEquityResults() {
    var e = T.equity(state.pathway, state.equityGroup);
    if (!e) { $('#equityResults').innerHTML = ''; return; }

    var shown = e.rows.filter(function (r) { return !r.suppressed; });
    var hidden = e.rows.filter(function (r) { return r.suppressed; });

    var html = '<div class="callout callout--quiet"><h3>The configuration being checked</h3>' +
      U.pathwaySummaryList(state.pathway) + '</div>';

    html += '<figure>' + U.equityChart(e.rows) +
      U.legend([
        { colour: U.C.youth, label: 'Young people' },
        { colour: U.C.parent, label: 'Parents and carers' }
      ]) +
      '<figcaption>Each group has two bars. The black lines show the range each estimate could fall in. Groups with a dashed box are not reported.</figcaption></figure>';

    if (hidden.length) {
      html += '<div class="alert"><span class="alert__title">' + hidden.length +
        (hidden.length === 1 ? ' group is not reported' : ' groups are not reported') + '</span><ul>' +
        hidden.map(function (r) {
          return '<li><strong>' + esc(r.label) + '</strong> (' + num(r.n) + ' people): ' + esc(r.reason) + '</li>';
        }).join('') + '</ul>' +
        '<p class="mini-note">An estimate is withheld when a group has fewer than ' + e.rules.min_n +
        ' people, or when the range spans more than ' + Math.round(e.rules.max_ci_width * 100) +
        ' percentage points. Showing an unreliable number does more harm than showing none.</p></div>';
    }

    if (shown.length >= 2) {
      var real = e.comparisons.filter(function (c) { return c.reliable; });
      if (real.length) {
        html += '<div class="alert alert--warning"><span class="alert__title">Differences that look real</span><ul>' +
          real.map(function (c) {
            var d = Math.abs(Math.round(c.difference * 100));
            var higher = c.difference > 0 ? c.a : c.b;
            var lower = c.difference > 0 ? c.b : c.a;
            return '<li>Predicted youth take-up is about <strong>' + d + ' in 100 higher</strong> for ' +
              esc(higher) + ' than for ' + esc(lower) + '.</li>';
          }).join('') + '</ul>' +
          '<p>A difference like this usually means the configuration needs adjusting for that group, rather than changing for everyone.</p></div>';
      } else {
        html += '<div class="alert alert--success"><span class="alert__title">No reliable differences between the reported groups</span>' +
          '<p>The groups shown cannot be told apart on predicted take-up for this configuration. That is not proof they are the same, only that the data cannot show a difference.</p></div>';
      }
    }

    html += '<div class="table-wrap" tabindex="0"><table><caption>Predicted take-up by group, for the configuration above</caption>' +
      '<thead><tr><th scope="col">Group</th><th scope="col" class="num">People in the group</th>' +
      '<th scope="col" class="num">Young people</th><th scope="col" class="num">Parents and carers</th></tr></thead><tbody>';
    e.rows.forEach(function (r) {
      if (r.suppressed) {
        html += '<tr><th scope="row">' + esc(r.label) + '</th><td class="num">' + num(r.n) + '</td>' +
          '<td class="num" colspan="2">Not reported. ' + esc(r.reason) + '</td></tr>';
      } else {
        html += '<tr><th scope="row">' + esc(r.label) + '</th><td class="num">' + num(r.n) + '</td>' +
          '<td class="num">' + pct100(r.youth.p) + ' in 100<br><span class="mini-note">' + pct100(r.youth.lo) + ' to ' + pct100(r.youth.hi) + '</span></td>' +
          '<td class="num">' + pct100(r.parent.p) + ' in 100<br><span class="mini-note">' + pct100(r.parent.lo) + ' to ' + pct100(r.parent.hi) + '</span></td></tr>';
      }
    });
    html += '</tbody></table></div>';

    html += '<p class="mini-note">These group figures come from made-up practice data. They show how the screen would behave, not how any real group responds.</p>';

    $('#equityResults').innerHTML = html;
  }

  /* ======================================================================
     6. FAMILY CONVERSATION
     ====================================================================== */
  function renderFamily() {
    var rows = T.familyView(state.pathway);
    var differ = rows.filter(function (r) { return r.status === 'differ'; });
    var agree = rows.filter(function (r) { return r.status === 'agree'; });

    var html = '<div class="callout callout--quiet"><h3>The configuration being talked about</h3>' +
      U.pathwaySummaryList(state.pathway) +
      '<div class="btn-row"><button type="button" class="btn btn--secondary btn--small" data-goto="explore">Change it</button></div></div>';

    html += '<figure>' + U.divergingChart(rows) +
      U.legend([
        { colour: U.C.youth, label: 'Young people' },
        { colour: U.C.parent, label: 'Parents and carers' }
      ]) +
      '<figcaption>Bars to the right of the line mean the feature makes the pathway more attractive. Bars to the left mean less attractive. Where one bar goes left and the other goes right, views differ.</figcaption></figure>';

    if (differ.length) {
      html += '<div class="alert alert--warning"><span class="alert__title">Worth talking about</span>' +
        '<p>On ' + (differ.length === 1 ? 'this feature' : 'these features') + ', young people and parents tend to pull in different directions.</p><ul>' +
        differ.map(function (r) {
          return '<li><strong>' + esc(r.attribute) + '</strong> (' + esc(r.chosen) + '): ' + esc(r.prompt) + '</li>';
        }).join('') + '</ul></div>';
    } else {
      html += '<div class="alert alert--success"><span class="alert__title">No feature pulls strongly in opposite directions</span>' +
        '<p>For this configuration, young people and parents tend to lean the same way on every feature. That does not mean any particular family will agree.</p></div>';
    }

    if (agree.length) {
      html += '<div class="alert alert--success"><span class="alert__title">Likely common ground</span><ul>' +
        agree.map(function (r) {
          return '<li><strong>' + esc(r.attribute) + '</strong> (' + esc(r.chosen) + '): ' + esc(r.prompt) + '</li>';
        }).join('') + '</ul></div>';
    }

    html += '<div class="table-wrap" tabindex="0"><table><caption>Feature by feature, with a conversation starter</caption>' +
      '<thead><tr><th scope="col">Feature</th><th scope="col">Chosen</th>' +
      '<th scope="col">Young people</th><th scope="col">Parents and carers</th>' +
      '<th scope="col">Where it sits</th><th scope="col">Something to talk about</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var badge = r.status === 'differ' ? '<span class="tag tag--warn">Views differ</span>'
        : r.status === 'agree' ? '<span class="tag tag--teal">Views line up</span>'
          : '<span class="tag">Not a strong pull</span>';
      html += '<tr><th scope="row">' + esc(r.attribute) + '</th>' +
        '<td>' + esc(r.chosen) + '</td>' +
        '<td>' + describePull(r.youthEffect) + '</td>' +
        '<td>' + describePull(r.parentEffect) + '</td>' +
        '<td>' + badge + '</td>' +
        '<td>' + esc(r.prompt) + '</td></tr>';
    });
    html += '</tbody></table></div>';

    html += '<div class="alert"><span class="alert__title">If you use this with a family</span>' +
      '<p>Show it as a starting point for a conversation, not as an answer. Nothing here describes any individual young person, and nothing here should replace what the young person and their family say they want.</p></div>';

    $('#familyResults').innerHTML = html;
  }

  function describePull(effect) {
    var v = Math.round(effect * 100);
    if (Math.abs(v) < 2) return 'Makes little difference';
    return (v > 0 ? 'More likely, by about ' : 'Less likely, by about ') + Math.abs(v) + ' in 100';
  }

  /* ======================================================================
     7. WHERE NUMBERS COME FROM
     ====================================================================== */
  function renderEvidence() {
    var meta = T.model.meta;
    var techMeta = $('#techMeta');
    if (techMeta) {
      techMeta.textContent = 'Prototype ' + meta.version + '. Simulated design: ' + meta.dyads +
        ' adolescent and parent pairs, ' + meta.tasks_per_person + ' choice tasks each, random seed ' + meta.seed +
        '. Status: ' + meta.status + '.';
    }

    var gl = $('#glossary');
    if (gl && !gl.dataset.filled) {
      gl.dataset.filled = '1';
      gl.innerHTML = GLOSSARY.map(function (g) {
        return '<dt style="font-weight:700;color:#041E42;margin-top:.75rem">' + esc(g.term) + '</dt>' +
          '<dd style="margin:.25rem 0 0">' + esc(g.plain) + '</dd>';
      }).join('');
    }

    renderStudy3Controls();
    U.bindDisclosures();
  }

  var GLOSSARY = [
    { term: 'Take-up', plain: 'How often young people would accept a service configuration if it were offered to them.' },
    { term: 'Out of 100', plain: 'A way of writing a percentage that is easier to picture. 62 out of 100 is the same as 62 per cent.' },
    { term: 'Range or interval', plain: 'How far an estimate could move if the study were repeated with different people. A wide range means less certainty.' },
    { term: 'Cannot be reliably told apart', plain: 'Two figures are close enough that the difference could easily be chance. Choose between them on something other than the numbers.' },
    { term: 'Full-time equivalent', plain: 'One full-time person working for a year. Half a full-time equivalent means half a person, or one person half the time.' },
    { term: 'Professional hours', plain: 'Total staff time, including contact time and the time spent writing notes and coordinating.' },
    { term: 'Family out-of-pocket cost', plain: 'What a family pays. It is not part of what the service costs to run.' },
    { term: 'Low-intensity support', plain: 'Brief, structured support that does not need a specialist clinician for every contact.' },
    { term: 'Stepping up', plain: 'Moving a young person to more intensive support after a clinical assessment says it is needed.' },
    { term: 'Fidelity', plain: 'How closely the support was actually delivered the way it was designed to be delivered.' },
    { term: 'Suppressed estimate', plain: 'A number that is withheld because the group is too small or the estimate is too uncertain to report responsibly.' },
    { term: 'Predicted', plain: 'A number from a model, based on what people said they would choose in a survey.' },
    { term: 'Observed', plain: 'A number counted from what actually happened for real people in a real service.' }
  ];

  function renderStudy3Controls() {
    var host = $('#study3Controls');
    var d = state.study3;
    host.innerHTML =
      '<div class="field-grid field-grid--3">' +
      T.STUDY3_FIELDS.map(function (f) {
        var opts = { min: 0, max: 1000000, step: 1 };
        if (f.unit === '$') opts.prefix = '$';
        return U.numberField('s3_' + f.key, f.label + (f.unit === '%' ? ' (out of 100)' : ''), '', d[f.key], opts);
      }).join('') +
      '</div>' +
      '<div class="btn-row" style="margin-bottom:1.5rem">' +
      '<button type="button" class="btn" id="btnStudy3">Compare with the prediction</button>' +
      '<button type="button" class="btn btn--secondary" id="btnStudy3Reset">Reset these numbers</button>' +
      '</div>';

    on('btnStudy3', function () {
      T.STUDY3_FIELDS.forEach(function (f) {
        state.study3[f.key] = Math.max(0, Number($('#s3_' + f.key).value) || 0);
      });
      renderStudy3Results();
      U.toast('Comparison ready', 'Observed numbers are shown next to the prediction. The model has not changed.');
    });
    on('btnStudy3Reset', function () {
      state.study3 = { offered: 205, accepted: 138, commenced: 106, engaged: 74, reviewed: 61, fidelity: 88, minutes: 142, costEach: 268, safety: 3, escalated: 19 };
      renderStudy3Controls();
      renderStudy3Results();
    });

    renderStudy3Results();
  }

  function renderStudy3Results() {
    var d = state.study3;
    var r = T.resources(state.pathway, state.service);
    var b = T.bothPredictions(state.pathway);

    var observedAccept = d.offered > 0 ? d.accepted / d.offered : 0;
    var predictedAccept = r.takeUpRate;
    var observedMinutes = d.minutes;
    var predictedMinutes = r.hoursEach * 60;

    function compareRow(label, predicted, observed, formatter, note) {
      return '<tr><th scope="row">' + esc(label) + '</th>' +
        '<td class="num">' + formatter(predicted) + '</td>' +
        '<td class="num">' + formatter(observed) + '</td>' +
        '<td>' + esc(note) + '</td></tr>';
    }

    function verdict(pred, obs, tolerance) {
      if (pred === 0) return 'No prediction available for this measure.';
      var rel = (obs - pred) / pred;
      if (Math.abs(rel) <= tolerance) return 'Close to the prediction.';
      return rel > 0 ? 'Higher than predicted by about ' + Math.round(Math.abs(rel) * 100) + ' per cent.'
        : 'Lower than predicted by about ' + Math.round(Math.abs(rel) * 100) + ' per cent.';
    }

    var html =
      '<div class="table-wrap" tabindex="0"><table><caption>Side by side, kept separate on purpose</caption><thead><tr>' +
      '<th scope="col">Measure</th><th scope="col" class="num">Predicted nationally (Study 2)</th>' +
      '<th scope="col" class="num">Observed in the feasibility study (Study 3)</th><th scope="col">How they compare</th>' +
      '</tr></thead><tbody>' +
      compareRow('Share who accept the offer', predictedAccept, observedAccept,
        function (v) { return pct100(v) + ' in 100'; }, verdict(predictedAccept, observedAccept, 0.15)) +
      compareRow('Professional minutes per young person', predictedMinutes, observedMinutes,
        function (v) { return num(v) + ' min'; }, verdict(predictedMinutes, observedMinutes, 0.15)) +
      compareRow('Cost per young person', r.costEach, d.costEach,
        function (v) { return money(v); }, verdict(r.costEach, d.costEach, 0.15)) +
      '</tbody></table></div>';

    html += '<div class="card-grid card-grid--2">' +
      '<div class="card card--magenta"><span class="tag tag--teal">Observed only</span>' +
      '<h3>What only the feasibility study can tell you</h3>' +
      '<div class="table-wrap" tabindex="0"><table><tbody>' +
      '<tr><th scope="row">Attended a first contact</th><td class="num">' + num(d.commenced) + ' of ' + num(d.accepted) + ' who accepted</td></tr>' +
      '<tr><th scope="row">Completed the planned contacts</th><td class="num">' + num(d.engaged) + '</td></tr>' +
      '<tr><th scope="row">Reached the planned review</th><td class="num">' + num(d.reviewed) + '</td></tr>' +
      '<tr><th scope="row">Contacts delivered as planned</th><td class="num">' + num(d.fidelity) + ' in 100</td></tr>' +
      '<tr><th scope="row">Safety events recorded</th><td class="num">' + num(d.safety) + '</td></tr>' +
      '<tr><th scope="row">Needed more than low-intensity support</th><td class="num">' + num(d.escalated) + '</td></tr>' +
      '</tbody></table></div>' +
      '<p class="mini-note">A survey cannot measure any of these. They only exist because real young people were followed through a real service.</p>' +
      '</div>' +

      '<div class="card card--navy"><span class="tag tag--navy">Predicted only</span>' +
      '<h3>What only the national survey can tell you</h3>' +
      '<ul>' +
      '<li>How take-up would change if waiting time, contact type, worker, parent involvement, check-ins or cost were different.</li>' +
      '<li>How young people and parents differ from each other.</li>' +
      '<li>How results might vary across the country rather than in one clinic.</li>' +
      '</ul>' +
      '<p><strong>Youth take-up for this configuration:</strong> ' + pct100(b.youth.p) + ' in 100 (' + pct100(b.youth.lo) + ' to ' + pct100(b.youth.hi) + ').</p>' +
      '<p><strong>Parent support:</strong> ' + pct100(b.parent.p) + ' in 100 (' + pct100(b.parent.lo) + ' to ' + pct100(b.parent.hi) + ').</p>' +
      '</div></div>';

    html += '<div class="alert alert--warning"><span class="alert__title">Why the feasibility study does not update the national model</span>' +
      '<p>The feasibility study follows a small number of young people in one setting. Using it to re-set a national estimate would replace a broad picture with a narrow one, and would carry that setting\u2019s particular features into every other service.</p>' +
      '<p>Instead, the two are read together. Where observed results sit close to the prediction, the prediction gains credibility. Where they differ, the difference is a question worth investigating, not a correction to apply.</p></div>';

    $('#study3Results').innerHTML = html;
  }

  /* ======================================================================
     START-UP
     ====================================================================== */
  function on(id, handler) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', handler);
  }

  function bindGlobal() {
    $$('.nav-tab').forEach(function (b) {
      b.addEventListener('click', function () { U.goTo(b.dataset.panel); });
    });

    document.addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-goto]') : null;
      if (!t) return;
      ev.preventDefault();
      if (t.dataset.sub) showSub(t.dataset.goto, t.dataset.sub);
      U.goTo(t.dataset.goto);
    });

    on('btnHelp', function () {
      showSub('about', 'howto');
      U.goTo('about');
    });

    on('btnClinicPreset', function () { applyClinicPreset(); });

    bindSubnav();

    on('btnOpenAll', function () { U.setAllRowsOpen(true); });
    on('btnCloseAll', function () { U.setAllRowsOpen(false); });

    on('btnResetPathway', function () {
      state.previousPathway = Object.assign({}, state.pathway);
      state.pathway = Object.assign({}, T.DEFAULT_PATHWAY);
      state.allRows = null;
      U.render('explore');
      U.toast('Back to the example', 'The example configuration is loaded.');
    });

    on('btnRandomPathway', function () {
      state.previousPathway = Object.assign({}, state.pathway);
      var p = {};
      T.ATTRIBUTES.forEach(function (a) {
        p[a.key] = a.levels[Math.floor(Math.random() * a.levels.length)].value;
      });
      state.pathway = p;
      state.allRows = null;
      U.render('explore');
      U.toast('New configuration loaded', 'Scroll down to see what it changes.');
    });

    on('btnCopyPathway', function () {
      var lines = T.ATTRIBUTES.map(function (a) {
        return a.short + ': ' + T.levelLabel(a.key, state.pathway[a.key]);
      });
      var b = T.bothPredictions(state.pathway);
      lines.push('Predicted youth take-up: ' + pct100(b.youth.p) + ' in 100 (' + pct100(b.youth.lo) + ' to ' + pct100(b.youth.hi) + ')');
      lines.push('Predicted parent support: ' + pct100(b.parent.p) + ' in 100 (' + pct100(b.parent.lo) + ' to ' + pct100(b.parent.hi) + ')');
      lines.push('Source: TAYA-STEPS prototype. Figures come from simulated data and are not research findings.');
      var text = lines.join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          U.toast('Copied', 'The configuration and its results are on your clipboard.');
        }, function () { U.toast('Could not copy', 'Your browser blocked clipboard access.'); });
      } else {
        U.toast('Copy not available', 'Your browser does not allow copying from this page.');
      }
    });

    on('btnApplyLimits', function () { U.applyLimits(); });
    on('btnClearLimits', function () {
      state.limits = null;
      U.render('compare');
      $('#feasibleArea').innerHTML = '';
      U.toast('Limits reset', 'The starting limits are back.');
    });

    $$('[data-funnel-source]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.funnelSource = b.dataset.funnelSource;
        renderFollow();
      });
    });

    U.bindDisclosures();
  }

  /* ======================================================================
     SUB-NAVIGATION
     ====================================================================== */
  var subState = { equity: 'fairness', about: 'howto' };

  function showSub(group, sub) {
    subState[group] = sub;
    var nav = document.querySelector('[data-subnav="' + group + '"]');
    if (!nav) return;
    $$('.subnav__btn', nav).forEach(function (b) {
      if (b.dataset.sub === sub) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    var panel = document.getElementById('panel-' + group);
    $$('.subpanel', panel).forEach(function (p) {
      p.classList.toggle('is-active', p.id === 'sub-' + sub);
    });
  }

  function bindSubnav() {
    $$('.subnav').forEach(function (nav) {
      var group = nav.dataset.subnav;
      $$('.subnav__btn', nav).forEach(function (btn) {
        btn.addEventListener('click', function () {
          showSub(group, btn.dataset.sub);
          U.render(group);
        });
      });
    });
  }

  /* ======================================================================
     EQUITY AND FAMILIES
     ====================================================================== */
  function renderEquityPanel() {
    renderFairness();
    renderFamily();
  }

  /* ======================================================================
     ABOUT
     ====================================================================== */
  var HOWTO = [
    {
      title: 'Set the six service features',
      body: 'Open <strong>Explore options</strong>. Six rows show the current configuration. Select Change on any row and pick from four alternatives. ' +
        'The bar at the top of the screen updates the moment you choose, showing uptake among young people, endorsement by parents, staff needed and annual cost.',
      go: 'explore', label: 'Open Explore options'
    },
    {
      title: 'Find out why the number moved',
      body: 'Still on Explore options, scroll to the results and select <strong>Why is this result higher or lower?</strong> ' +
        'It lists each of your choices with how far that choice shifts the result on its own, in sentences rather than statistics. ' +
        'Then select <strong>What could I change?</strong> for single changes ranked by how much they would raise uptake, each with its cost.',
      go: 'explore', label: 'Open Explore options'
    },
    {
      title: 'Enter what your service actually has',
      body: 'Open <strong>Plan a service</strong>. Three short steps: who you expect to see, how much time each young person takes, and what it costs. ' +
        'Everything is pre-filled, so change only the values you know. The tool then tells you whether the configuration fits inside your staff and budget.',
      go: 'plan', label: 'Open Plan a service'
    },
    {
      title: 'Filter down to what you could run',
      body: 'Open <strong>Compare pathways</strong> and scroll to the limits. Enter your longest acceptable wait, the most staff you could commit, ' +
        'your budget and the lowest uptake you would accept. The tool searches all 4,096 configurations and shows only those that fit inside every limit. ' +
        'If nothing fits, it tells you which single limit to relax first.',
      go: 'compare', label: 'Open Compare pathways'
    },
    {
      title: 'Produce a document',
      body: 'Open <strong>Reports</strong>. Choose the report that matches your reader, then download it as a Word document or save it as a PDF. ' +
        'Your configuration and costing assumptions are carried into the text, so the report describes your service rather than a generic one.',
      go: 'reports', label: 'Open Reports'
    }
  ];

  var FAQ = [
    {
      q: 'Does this tell me what treatment a young person should have?',
      a: 'No. It supports the design of a service, not the care of an individual. Nothing in it describes any particular young person, and it makes no clinical recommendation. ' +
        'Whether a young person needs more than low-intensity support is a clinical judgement made by a qualified practitioner after assessment.'
    },
    {
      q: 'Are these real numbers?',
      a: 'Not yet. Every predicted figure comes from simulated data created so the tool could be built and tested before the national survey runs. ' +
        'The structure of the output is real. The values are not. When survey estimates become available they replace one file, and nothing else about the tool changes.'
    },
    {
      q: 'What does take-up actually mean here?',
      a: 'The share of young people who would accept a described offer of support. It is a measure of demand, not of clinical benefit, and not of what people do once they have agreed. ' +
        'Follow-through is dealt with separately, in its own section.'
    },
    {
      q: 'Why does the tool sometimes refuse to say which option is better?',
      a: 'Because the data cannot support the claim. Where two configurations have heavily overlapping ranges, any ranking between them would be reading noise as signal. ' +
        'In that situation the honest answer is that they cannot be told apart, and the choice should rest on cost, workforce or local fit.'
    },
    {
      q: 'Why are some groups shown as not reported?',
      a: 'A group with very few respondents produces an estimate too imprecise to act on. Publishing it invites decisions that the data cannot justify, ' +
        'and small subgroups are exactly where that risk is highest. The tool withholds the figure and states the reason rather than showing a number that could mislead.'
    },
    {
      q: 'Does the family fee count as a cost of running the service?',
      a: 'No. What a family pays affects whether they accept the offer, so it belongs in the preference model. It is not a resource the service consumes, ' +
        'so it is excluded from the delivery cost. Counting it in both places would double count. The tool reports it separately and says so.'
    },
    {
      q: 'Is anything I type sent anywhere?',
      a: 'No. All calculation happens in your browser and nothing is stored. The single exception is the assistant hand-off in the Reports section, ' +
        'which opens an external service in a new tab. That only happens if you choose it, and the exact text is shown to you first.'
    },
    {
      q: 'Can I use this with a family?',
      a: 'The family view is marked as a planned future view for a reason. It shows general patterns, not one family\u2019s situation, ' +
        'and it is intended to open a conversation rather than settle one. Any decision belongs to the young person, their family and the treating service.'
    }
  ];

  function renderAbout() {
    renderEvidence();
    renderHowTo();
    renderSite();
  }

  function renderHowTo() {
    var host = $('#howtoSteps');
    if (!host || host.dataset.filled) return;
    host.dataset.filled = '1';
    host.innerHTML = '<div class="card-grid">' + HOWTO.map(function (h, i) {
      return '<div class="card step-card' + (i % 2 ? ' card--navy' : '') + '">' +
        '<span class="step-card__num" aria-hidden="true">' + (i + 1) + '</span>' +
        '<h3>' + esc(h.title) + '</h3><p>' + h.body + '</p>' +
        '<button type="button" class="btn btn--secondary btn--small" data-goto="' + h.go + '">' + esc(h.label) + '</button>' +
        '</div>';
    }).join('') + '</div>';

    var faq = $('#faqList');
    faq.innerHTML = FAQ.map(function (f, i) {
      return U.disclosure('faq' + i, f.q, '<p>' + f.a + '</p>');
    }).join('');
    U.bindDisclosures(faq);
  }

  function renderSite() {
    var host = $('#siteContent');
    if (!host || host.dataset.filled) return;
    host.dataset.filled = '1';
    var S = window.TAYA_SITE;

    host.innerHTML =
      '<h2 style="margin-top:0">' + esc(S.name) + '</h2>' +
      '<p class="measure">' + esc(S.description) + '</p>' +

      '<div class="card-grid card-grid--2" style="margin-bottom:1.5rem">' +
      '<div class="card card--plain"><h3 style="margin-top:0">Where and when</h3>' +
      '<dl style="display:grid;grid-template-columns:auto 1fr;gap:.3rem 1rem;margin:0;font-size:.9375rem">' +
      '<dt style="font-weight:700;color:#4A555E">Address</dt><dd style="margin:0">' + esc(S.address) + '</dd>' +
      '<dt style="font-weight:700;color:#4A555E">Hours</dt><dd style="margin:0">' + esc(S.hours) + '</dd>' +
      '<dt style="font-weight:700;color:#4A555E">Phone</dt><dd style="margin:0">' + esc(S.phone) + '</dd>' +
      '<dt style="font-weight:700;color:#4A555E">Email</dt><dd style="margin:0">' + esc(S.email) + '</dd>' +
      '</dl></div>' +
      '<div class="card card--plain"><h3 style="margin-top:0">Who delivers care</h3>' +
      '<p>' + esc(S.workforce) + '.</p>' +
      '<p>' + esc(S.supervision) + '. ' + esc(S.sessionFormat) + '.</p>' +
      '<p class="mini-note">' + esc(S.funding) + '. Standard individual session ' + esc(S.feeRegular) +
      ', or ' + esc(S.feeLow) + ' for clients holding a health care card.</p>' +
      '</div></div>' +

      '<h2>Why this site suits the study</h2>' +
      '<div class="table-wrap" tabindex="0"><table><caption>What the clinic brings to a feasibility test of a low-intensity anxiety pathway</caption>' +
      '<thead><tr><th scope="col">Feature of the clinic</th><th scope="col">Why it matters here</th></tr></thead><tbody>' +
      '<tr><th scope="row">Already treats the presentations in scope</th><td>Generalised anxiety disorder, social phobia, specific phobias, and panic disorder with agoraphobia are all within the clinic\u2019s existing individual and family work.</td></tr>' +
      '<tr><th scope="row">A clear gap above age 12</th><td>The clinic\u2019s group anxiety programme, ' + esc(S.existingAnxietyProgram.name) + ', runs for ages ' + esc(S.existingAnxietyProgram.ages) + '. Young people aged 12 to 15 sit immediately above that threshold, which is the gap this pathway addresses.</td></tr>' +
      '<tr><th scope="row">Provisionally registered psychologists under supervision</th><td>This maps directly onto one of the provider levels the preference model varies, so the workforce assumption can be tested rather than assumed.</td></tr>' +
      '<tr><th scope="row">Low, published fees</th><td>At ' + esc(S.feeRegular) + ' for a standard session and ' + esc(S.feeLow) + ' with a health care card, the clinic sits at the lower family cost levels the model uses. The cost lever can be examined at a realistic point.</td></tr>' +
      '<tr><th scope="row">Published exclusion criteria</th><td>Escalation and deflection routes are already defined, which is a precondition for testing a low-intensity offer safely.</td></tr>' +
      '</tbody></table></div>' +

      '<h2>What the site constrains</h2>' +
      '<div class="table-wrap" tabindex="0"><table><caption>Constraints the setting places on what can be tested</caption>' +
      '<thead><tr><th scope="col">Constraint</th><th scope="col">Consequence for the study</th></tr></thead><tbody>' +
      '<tr><th scope="row">Open ' + S.daysPerWeek + ' days a week</th><td>Appointment slots are limited. Short waiting time targets are harder to meet than in a five-day service, so the waiting time lever should be tested at achievable levels.</td></tr>' +
      '<tr><th scope="row">A training clinic</th><td>Provider type is largely fixed. Configurations specifying a trained support worker or a fully registered clinician cannot be tested here without further arrangements.</td></tr>' +
      '<tr><th scope="row">Defined exclusions</th><td>Young people at significant risk of harm, with symptoms of active psychosis, or involved in legal proceedings sit outside this pathway. Every deflection must be recorded as safety data.</td></tr>' +
      '<tr><th scope="row">Not claimable through Medicare or private insurance</th><td>The published fee is the whole of what a family pays, which makes the cost lever unusually clean to observe.</td></tr>' +
      '<tr><th scope="row">A single site</th><td>Observed results describe this setting. They are reported beside national predictions and never used to recalibrate them.</td></tr>' +
      '</tbody></table></div>' +

      '<div class="alert alert--warning"><span class="alert__title">Governance</span>' +
      '<p>The study requires human research ethics approval and site governance authorisation before any young person is approached. ' +
      'Consent arrangements for those aged 12 to 15 and for their parents or carers must be settled with the ethics committee, ' +
      'including when a young person may consent independently. Nothing on this page constitutes approval.</p></div>' +

      '<div class="callout callout--quiet"><h3>Source</h3>' +
      '<p>Site details are drawn from publicly available clinic information at ' +
      '<a href="' + esc(S.url) + '" target="_blank" rel="noopener">newcastle.edu.au</a>, retrieved ' + esc(S.retrieved) + '. ' +
      'Confirm fees, hours and programme availability directly with the clinic before finalising a protocol, since these change.</p></div>' +

      '<div class="btn-row" style="margin-top:1.25rem">' +
      '<button type="button" class="btn" id="btnLoadClinic">Load these settings into the tool</button>' +
      '<button type="button" class="btn btn--secondary" data-goto="reports">Download the site profile</button>' +
      '</div>';

    on('btnLoadClinic', function () { applyClinicPreset(); });
  }

  /** Loads configuration and costing values that match the feasibility clinic. */
  function applyClinicPreset() {
    var S = window.TAYA_SITE.suggestedSettings;
    state.previousPathway = Object.assign({}, state.pathway);
    state.pathway = {
      wait: S.wait, mode: S.mode, provider: S.provider,
      parent: S.parent, contacts: S.contacts, cost: S.cost
    };
    state.service = Object.assign({}, state.service, {
      eligible: S.eligible, offerRate: S.offerRate,
      availableFte: S.availableFte, budget: S.budget, fteHours: S.fteHours
    });
    state.allRows = null;
    state.limits = null;
    U.toast('Clinic settings loaded',
      'The configuration and costing now reflect the University of Newcastle Psychology Clinic. Opening Explore options.');
    U.goTo('explore');
  }

  U.panels.follow = renderFollow;
  U.panels.equity = renderEquityPanel;
  U.panels.about = renderAbout;
  U.applyClinicPreset = applyClinicPreset;
  U.showSub = showSub;

  document.addEventListener('DOMContentLoaded', function () {
    bindGlobal();
    var hash = (location.hash || '').replace('#', '');
    var valid = ['home', 'explore', 'compare', 'plan', 'follow', 'equity', 'reports', 'about'];
    U.goTo(valid.indexOf(hash) >= 0 ? hash : 'home');
  });
})();
