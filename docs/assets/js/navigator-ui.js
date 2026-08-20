/* ==========================================================================
   TAYA-STEPS Personalised Support Navigator: interface.
   Twelve steps, one screen at a time, with a visible sense of progress.
   ========================================================================== */
(function () {
  'use strict';

  var N = window.NAV;
  var A = N.ATTR;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lower(s) { return s.charAt(0) === '$' ? s : s.charAt(0).toLowerCase() + s.slice(1); }

  /* ---------------- state ---------------- */
  var S = {
    step: 1,
    role: 'youth',
    eligibility: { assessed: false, suitable: false, safety: false, consent: false },
    availability: N.defaultAvailability(),
    bank: null,
    youth: session('youth'),
    parent: session('parent'),
    options: [],
    whatIf: null,
    decision: { option: null, reason: '', note: '' },
    startedAt: null,
    log: []
  };

  function session(who) {
    return {
      posterior: N.priorFor(who),
      used: [],
      answers: [],
      current: null,
      complete: false,
      stopReason: null,
      startedAt: null,
      finishedAt: null
    };
  }

  var VIEWS = {};
  var BINDERS = {};

  var STEPS = [
    { n: 1, key: 'gate', title: 'Clinical suitability', group: 'Before we start' },
    { n: 2, key: 'availability', title: 'What the service can offer', group: 'Before we start' },
    { n: 3, key: 'intro', title: 'How this works', group: 'Before we start' },
    { n: 4, key: 'tasks', title: 'A few quick choices', group: 'Young person' },
    { n: 5, key: 'profile', title: 'What matters to you', group: 'Young person' },
    { n: 6, key: 'options', title: 'Your support options', group: 'Young person' },
    { n: 7, key: 'whatif', title: 'What if something changed', group: 'Young person' },
    { n: 8, key: 'parentIntro', title: 'Parent or carer turn', group: 'Parent or carer' },
    { n: 9, key: 'parentTasks', title: 'Parent or carer choices', group: 'Parent or carer' },
    { n: 10, key: 'concordance', title: 'Comparing your answers', group: 'Together' },
    { n: 11, key: 'shared', title: 'Deciding together', group: 'Together' },
    { n: 12, key: 'plan', title: 'Your support plan', group: 'Together' }
  ];

  function stepDef(n) { return STEPS.filter(function (s) { return s.n === n; })[0]; }

  function log(event, detail) {
    S.log.push({ t: Date.now(), event: event, detail: detail || null });
  }

  /* ---------------- shell ---------------- */
  function render() {
    var def = stepDef(S.step);
    var pct = Math.round((S.step - 1) / (STEPS.length - 1) * 100);
    $('#stepFill').style.width = pct + '%';
    $('#stepNow').textContent = def.group + ': ' + def.title;
    $('#stepCount').textContent = 'Step ' + S.step + ' of ' + STEPS.length;
    $('#stepBar').setAttribute('aria-valuenow', String(pct));

    var host = $('#navStep');
    host.innerHTML = VIEWS[def.key]();
    bindCommon(host);
    if (BINDERS[def.key]) BINDERS[def.key](host);

    window.scrollTo({ top: 0, behavior: 'smooth' });
    var h = $('h1', host);
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function go(n) {
    S.step = Math.max(1, Math.min(STEPS.length, n));
    log('step', S.step);
    render();
  }

  function bindCommon(host) {
    $$('[data-go]', host).forEach(function (b) {
      b.addEventListener('click', function () { go(Number(b.dataset.go)); });
    });
    $$('[data-next]', host).forEach(function (b) {
      b.addEventListener('click', function () { go(S.step + 1); });
    });
    $$('[data-back]', host).forEach(function (b) {
      b.addEventListener('click', function () { go(S.step - 1); });
    });
  }

  function actions(opts) {
    opts = opts || {};
    var html = '<div class="nav-actions">';
    if (opts.back !== false) html += '<button type="button" class="btn btn--secondary nav-back" data-back>Back</button>';
    if (opts.next) {
      html += '<button type="button" class="btn" data-next' +
        (opts.nextDisabled ? ' disabled aria-disabled="true"' : '') + ' id="btnNext">' + esc(opts.next) + '</button>';
    }
    if (opts.extra) html += opts.extra;
    return html + '</div>';
  }

  /* ---------------- 1. clinical suitability gate ---------------- */
  var GATE_ITEMS = [
    { key: 'assessed', text: 'A clinical assessment has been completed by a qualified practitioner.' },
    { key: 'suitable', text: 'That assessment found this young person suitable for the early anxiety support pathway.' },
    { key: 'safety', text: 'Current risk has been reviewed, and no exclusion applies. Exclusions include significant risk of harm to self or others, symptoms of active psychosis, and current or anticipated legal proceedings.' },
    { key: 'consent', text: 'The young person has agreed to use this tool, and consent arrangements are in place.' }
  ];

  VIEWS.gate = function () {
    return '<h1>Before the young person starts</h1>' +
      '<p class="lede">This tool does not assess anxiety, and it does not decide what level of care anyone needs. ' +
      'Those decisions belong to the practitioner. It starts only once suitability has already been established.</p>' +

      '<div class="alert alert--warning"><span class="alert__title">For the practitioner or intake worker</span>' +
      '<p>Confirm each statement below. If any one of them is not true, do not continue. ' +
      'The young person should remain in the usual clinical pathway.</p></div>' +

      '<div id="gateList">' + GATE_ITEMS.map(function (g) {
        return '<button type="button" class="gate-check" data-gate="' + g.key + '" aria-pressed="' + S.eligibility[g.key] + '">' +
          '<span class="avail-check__box" aria-hidden="true"></span>' +
          '<span class="avail-check__text">' + esc(g.text) + '</span></button>';
      }).join('') + '</div>' +

      '<div class="callout callout--quiet"><h3>What this tool does instead</h3>' +
      '<p>It finds which of the support arrangements this service can currently deliver best matches what the young person ' +
      'says matters to them, and it shows where they and their parent or carer see things differently. ' +
      'The practitioner and the family make the decision.</p></div>' +

      '<div id="gateStatus" aria-live="polite"></div>' +
      actions({ back: false, next: 'Continue', nextDisabled: !allGates() });
  };

  function allGates() {
    return GATE_ITEMS.every(function (g) { return S.eligibility[g.key]; });
  }

  BINDERS.gate = function (host) {
    $$('[data-gate]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.gate;
        S.eligibility[k] = !S.eligibility[k];
        b.setAttribute('aria-pressed', String(S.eligibility[k]));
        var next = $('#btnNext', host);
        if (allGates()) { next.removeAttribute('disabled'); next.removeAttribute('aria-disabled'); }
        else { next.setAttribute('disabled', ''); next.setAttribute('aria-disabled', 'true'); }
        $('#gateStatus', host).innerHTML = allGates()
          ? '<div class="alert alert--success"><span class="alert__title">Suitability confirmed</span>' +
            '<p>Personalisation can begin. Nothing entered from this point changes the clinical decision already made.</p></div>'
          : '';
      });
    });
  };

  /* ---------------- 2. service feasibility ---------------- */
  VIEWS.availability = function () {
    var count = N.feasibleCount(S.availability);
    return '<h1>What this service can offer right now</h1>' +
      '<p class="lede">Tick only what is genuinely available today. The tool will never suggest an arrangement ' +
      'the service cannot deliver, so this list decides what the young person can be offered.</p>' +

      '<div class="alert"><span class="alert__title">Why this comes second, not last</span>' +
      '<p>Most preference tools score every arrangement that could exist and then discover that the preferred one ' +
      'is unavailable. Filtering first means every option shown is a real one.</p></div>' +

      '<div id="availList">' + A.map(function (a) {
        var av = S.availability[a.key] || [];
        return '<div class="avail-attr"><h3>' + esc(a.short) + '</h3>' +
          '<div class="avail-levels" role="group" aria-label="' + esc(a.short) + '">' +
          a.levels.map(function (lv) {
            var on = av.indexOf(lv.id) >= 0;
            return '<button type="button" class="avail-check" data-attr="' + a.key + '" data-level="' + lv.id + '" aria-pressed="' + on + '">' +
              '<span class="avail-check__box" aria-hidden="true"></span>' +
              '<span class="avail-check__text"><b>' + esc(lv.label) + '</b>' + esc(lv.desc) + '</span></button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>' +

      '<div id="availStatus" aria-live="polite">' + availStatus(count) + '</div>' +
      '<div class="btn-row" style="margin-top:1rem">' +
      '<button type="button" class="btn btn--secondary btn--small" id="btnAvailAll">Select everything</button>' +
      '<button type="button" class="btn btn--secondary btn--small" id="btnAvailClinic">Use the clinic example</button>' +
      '</div>' +
      actions({ next: 'Continue', nextDisabled: !availabilityValid() });
  };

  function availabilityValid() {
    return A.every(function (a) { return (S.availability[a.key] || []).length >= 1; }) &&
      N.feasibleCount(S.availability) >= 3;
  }

  function availStatus(count) {
    var empty = A.filter(function (a) { return (S.availability[a.key] || []).length === 0; });
    if (empty.length) {
      return '<div class="alert alert--error"><span class="alert__title">Something is missing</span>' +
        '<p>Choose at least one level for: ' + esc(empty.map(function (a) { return lower(a.short); }).join(', ')) + '.</p></div>';
    }
    if (count < 3) {
      return '<div class="alert alert--warning"><span class="alert__title">Not enough choice to personalise</span>' +
        '<p>Only ' + count + ' arrangement' + (count === 1 ? '' : 's') + ' can be built from these selections. ' +
        'A decision aid needs at least three genuine alternatives to be worth completing. Open up at least one more feature.</p></div>';
    }
    return '<div class="alert alert--success"><span class="alert__title">' +
      count.toLocaleString('en-AU') + ' arrangements available</span>' +
      '<p>The young person will be scored against these and no others.</p></div>';
  }

  var CLINIC_EXAMPLE = {
    wait: ['w2', 'w4'],
    format: ['inperson', 'video', 'mixed'],
    who: ['provisional', 'clinician'],
    continuity: ['same', 'mostly'],
    parent: ['youthled', 'bookend', 'parallel'],
    schedule: ['weekly6', 'weekly4then'],
    between: ['workbook', 'app'],
    cost: ['c15', 'c25']
  };

  BINDERS.availability = function (host) {
    function refresh() {
      $('#availStatus', host).innerHTML = availStatus(N.feasibleCount(S.availability));
      var next = $('#btnNext', host);
      if (availabilityValid()) { next.removeAttribute('disabled'); next.removeAttribute('aria-disabled'); }
      else { next.setAttribute('disabled', ''); next.setAttribute('aria-disabled', 'true'); }
    }
    $$('[data-attr]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.attr, id = b.dataset.level;
        var av = S.availability[k] || [];
        var i = av.indexOf(id);
        if (i >= 0) av.splice(i, 1); else av.push(id);
        S.availability[k] = av;
        b.setAttribute('aria-pressed', String(i < 0));
        refresh();
      });
    });
    $('#btnAvailAll', host).addEventListener('click', function () {
      S.availability = N.defaultAvailability(); render();
    });
    $('#btnAvailClinic', host).addEventListener('click', function () {
      S.availability = JSON.parse(JSON.stringify(CLINIC_EXAMPLE)); render();
    });
  };

  /* ---------------- 3. intro ---------------- */
  VIEWS.intro = function () {
    return '<h1>How this works</h1>' +
      '<p class="lede">You will be shown a few pairs of ways of getting support and asked which would work better for you. ' +
      'There are no right answers, and nothing here is a test.</p>' +

      '<ul class="values-list">' +
      '<li><b>A few quick choices</b><span>Between four and six pairs. Each one takes under a minute. ' +
      'The next pair depends on your last answer, so the tool asks only what it needs.</span></li>' +
      '<li><b>What matters to you</b><span>The tool works out which parts of getting support you seem to care about most, ' +
      'and tells you in plain words.</span></li>' +
      '<li><b>Your options</b><span>You see three ways of getting support that this service can actually provide, ' +
      'ordered by how well they match what matters to you, with the trade-offs of each.</span></li>' +
      '<li><b>Then your parent or carer</b><span>They answer separately, so their answers are their own. ' +
      'You then see where you agree and where you see things differently.</span></li>' +
      '</ul>' +

      '<div class="alert"><span class="alert__title">About the pairs you are about to see</span>' +
      '<p>The pairs are examples used to understand what matters to you. They are not offers, and some of the ' +
      'arrangements in them may not be available here. The options you are offered at the end come only from what ' +
      'this service can actually provide.</p></div>' +

      '<div class="callout callout--quiet"><h3>You stay in control</h3>' +
      '<p>Nothing you answer decides anything on its own. The result is a starting point for a conversation with your ' +
      'parent or carer and your practitioner. You can change your mind at any point.</p></div>' +
      actions({ next: 'Start the choices' });
  };

  /* ---------------- 4 and 9. adaptive choice tasks ---------------- */
  /**
   * Elicitation runs across the full attribute space, not only what the service
   * currently offers. Restricting the tasks to available levels was tested and
   * recovered preferences less accurately, and it would hide the case where a
   * young person strongly wants something the service does not yet provide.
   * Availability is applied later, when configurations are scored.
   */
  function bank() {
    if (!S.bank) S.bank = N.buildTaskBank(null, 20260819);
    return S.bank;
  }

  function ensureTask(who) {
    var sess = S[who];
    if (sess.current || sess.complete) return;
    if (!sess.startedAt) sess.startedAt = Date.now();
    var pick = N.nextTask(sess.posterior, who, bank(), sess.used);
    if (!pick) { finish(who, 'no further questions available'); return; }
    var stop = N.shouldStop(sess.posterior, sess.answers.length, pick.gain);
    if (stop.stop) { finish(who, stop.reason); return; }
    sess.current = pick.task;
    sess.currentGain = pick.gain;
  }

  function finish(who, reason) {
    var sess = S[who];
    sess.complete = true;
    sess.current = null;
    sess.stopReason = reason;
    sess.finishedAt = Date.now();
    log(who + '-elicitation-complete', { tasks: sess.answers.length, reason: reason });
  }

  function answer(who, pickedA) {
    var sess = S[who];
    var t = sess.current;
    sess.posterior = N.updatePosterior(sess.posterior, who, t, pickedA);
    sess.answers.push({ id: t.id, pickedA: pickedA });
    sess.used.push(t.id);
    sess.current = null;
    var stop = N.shouldStop(sess.posterior, sess.answers.length, null);
    if (stop.stop) finish(who, stop.reason);
  }

  function taskView(who) {
    var sess = S[who];
    ensureTask(who);
    var youthSide = who === 'youth';

    if (sess.complete) {
      return '<h1>Thank you</h1>' +
        '<p class="lede">That is enough to work with. ' + esc(sess.answers.length) +
        ' choice' + (sess.answers.length === 1 ? '' : 's') + ' answered.</p>' +
        '<div class="alert alert--success"><span class="alert__title">Why it stopped there</span>' +
        '<p>The tool stops as soon as more questions would not tell it much more. In this case: ' +
        esc(sess.stopReason) + '.</p></div>' +
        actions({ next: youthSide ? 'See what matters to you' : 'Compare the answers' });
    }

    var t = sess.current;
    var num = sess.answers.length + 1;
    return '<p class="task-count">Choice ' + num + ' of up to ' + N.STOP.maxTasks + '</p>' +
      '<h1>' + (youthSide ? 'Which of these would work better for you?' : 'Which of these would work better for your young person?') + '</h1>' +
      '<p class="lede">Everything not listed is the same in both. Pick the one you would rather have, even if neither is perfect.</p>' +
      '<div class="choice-pair">' +
      [['a', 'Option 1'], ['b', 'Option 2']].map(function (side) {
        var cfg = t[side[0]];
        return '<div class="choice-card">' +
          '<span class="choice-card__name">' + side[1] + '</span>' +
          '<dl>' + t.differs.map(function (k) {
            var a = N.ATTR_BY_KEY[k];
            return '<div><dt>' + esc(a.short) + '</dt><dd>' + esc(N.levelLabel(k, cfg[k])) + '</dd></div>';
          }).join('') + '</dl>' +
          '<button type="button" class="btn pick" data-pick="' + side[0] + '">Choose ' + side[1] + '</button>' +
          '</div>';
      }).join('') +
      '</div>' +
      '<details style="margin-bottom:1.5rem"><summary style="cursor:pointer;font-weight:700;color:#005EA8;padding:.5rem 0">' +
      'What stays the same in both</summary>' +
      '<dl class="config-grid" style="margin-top:.75rem">' +
      A.filter(function (a) { return t.differs.indexOf(a.key) < 0; }).map(function (a) {
        return '<dt>' + esc(a.short) + '</dt><dd>' + esc(N.levelLabel(a.key, t.a[a.key])) + '</dd>';
      }).join('') + '</dl></details>' +
      actions({ back: sess.answers.length === 0 });
  }

  function bindTasks(who) {
    return function (host) {
      $$('[data-pick]', host).forEach(function (b) {
        b.addEventListener('click', function () {
          answer(who, b.dataset.pick === 'a');
          render();
        });
      });
    };
  }

  VIEWS.tasks = function () { return taskView('youth'); };
  BINDERS.tasks = bindTasks('youth');
  VIEWS.parentTasks = function () { return taskView('parent'); };
  BINDERS.parentTasks = bindTasks('parent');

  /* ---------------- 5. individual profile ---------------- */
  VIEWS.profile = function () {
    var rep = N.reportableImportance(S.youth.posterior, 'youth', S.availability);
    return '<h1>What seems to matter to you</h1>' +
      '<p class="lede">Based on the choices you made. Only the things your answers actually pointed to are listed here.</p>' +
      '<ul class="values-list">' +
      rep.shown.map(function (r) {
        return '<li><b>' + esc(r.youth) + '</b>' +
          '<span>You leaned towards ' + esc(lower(r.preferred.label)) + '.</span></li>';
      }).join('') +
      '</ul>' +
      '<div class="callout"><h3>Does this sound right?</h3>' +
      '<p>If something here does not match how you feel, that is worth saying. You can go back and answer again, ' +
      'or tell your practitioner. Your own words matter more than what the tool worked out.</p>' +
      '<div class="btn-row"><button type="button" class="btn btn--secondary btn--small" id="btnRedo">Answer the choices again</button></div>' +
      '</div>' +
      '<div class="alert"><span class="alert__title">What is not here</span>' +
      '<p>Things you did not lean strongly towards either way are left out on purpose. That does not mean they do not matter, ' +
      'only that these questions did not show a clear pattern.</p></div>' +
      actions({ next: 'See your options' });
  };

  BINDERS.profile = function (host) {
    $('#btnRedo', host).addEventListener('click', function () {
      S.youth = session('youth');
      log('youth-restart');
      go(4);
    });
  };

  /* ---------------- 6. options ---------------- */
  function computeOptions(availability) {
    var av = availability || S.availability;
    var scored = N.scoreFeasible(S.youth.posterior, 'youth', av);
    return { picks: N.shortlist(scored, 3), scored: scored };
  }

  function optionCard(row, index, posterior, who, availability) {
    var ex = N.explain(row.config, posterior, who, availability);
    var rank = N.RANK_LABEL[index] || 'Also available';
    return '<div class="option-card option-card--' + (index + 1) + '">' +
      '<span class="option-rank">' + (index === 0 ? '\u2605 ' : '') + esc(rank) + '</span>' +
      '<h3>Option ' + String.fromCharCode(65 + index) + '</h3>' +
      '<dl class="config-grid">' + A.map(function (a) {
        return '<dt>' + esc(a.short) + '</dt><dd>' + esc(N.levelLabel(a.key, row.config[a.key])) + '</dd>';
      }).join('') + '</dl>' +
      (ex.fits.length
        ? '<p class="reason-head">Why this fits</p><ul class="reason-list">' +
          ex.fits.map(function (f) { return '<li class="fit">' + esc(f.text) + '</li>'; }).join('') + '</ul>'
        : '') +
      (ex.tradeoffs.length
        ? '<p class="reason-head">Something to consider</p><ul class="reason-list">' +
          ex.tradeoffs.map(function (f) { return '<li class="trade">' + esc(f.text) + '</li>'; }).join('') + '</ul>'
        : '<p class="reason-head">Something to consider</p><ul class="reason-list">' +
          '<li class="trade">Nothing in this option runs against what you leaned towards.</li></ul>') +
      '</div>';
  }

  VIEWS.options = function () {
    var res = computeOptions();
    S.options = res.picks;
    if (!res.picks.length) {
      return '<h1>No options can be built</h1>' +
        '<p class="lede">The service availability set earlier does not allow any complete arrangement to be assembled.</p>' +
        actions({ extra: '<button type="button" class="btn" data-go="2">Change what the service offers</button>' });
    }
    return '<h1>Your support options</h1>' +
      '<p class="lede">All three are things this service can actually provide. They are ordered by how well they match ' +
      'what you leaned towards, not by how good they are.</p>' +
      res.picks.map(function (r, i) {
        return optionCard(r, i, S.youth.posterior, 'youth', S.availability);
      }).join('') +
      '<div class="alert"><span class="alert__title">There is no single right answer</span>' +
      '<p>Ordering shows how closely each option lines up with your answers. It does not mean the first one is better ' +
      'for you clinically, and it does not mean the others are wrong. Your practitioner will talk these through with you.</p></div>' +
      '<div class="callout callout--quiet"><h3>Compare them side by side</h3>' +
      '<div class="table-wrap" tabindex="0"><table><caption>The three options across every feature</caption>' +
      '<thead><tr><th scope="col">Feature</th>' +
      res.picks.map(function (r, i) { return '<th scope="col">Option ' + String.fromCharCode(65 + i) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      A.map(function (a) {
        var vals = res.picks.map(function (r) { return N.levelLabel(a.key, r.config[a.key]); });
        var allSame = vals.every(function (v) { return v === vals[0]; });
        return '<tr><th scope="row">' + esc(a.short) + (allSame ? ' <span class="mini-note">(same in all)</span>' : '') + '</th>' +
          vals.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></div>' +
      actions({ next: 'Try changing something' });
  };

  /* ---------------- 7. what if ---------------- */
  VIEWS.whatif = function () {
    var baseline = S.options.length ? S.options : computeOptions().picks;
    var w = S.whatIf;
    var result = '';

    if (w && w.attr && w.level) {
      var av = JSON.parse(JSON.stringify(S.availability));
      av[w.attr] = [w.level];
      var count = N.feasibleCount(av);
      if (count < 1) {
        result = '<div class="alert alert--warning"><span class="alert__title">That combination is not available</span>' +
          '<p>The service does not currently offer this. It is still worth telling your practitioner, because availability changes.</p></div>';
      } else {
        var alt = N.scoreFeasible(S.youth.posterior, 'youth', av);
        var picks = N.shortlist(alt, 3);
        var moved = N.differences(picks[0].config, baseline[0].config);
        result = '<div class="alert alert--success"><span class="alert__title">Here is what changes</span>' +
          '<p>' + (moved.length === 0
            ? 'Your best-fit option stays the same. What you asked for was already part of it.'
            : 'Your best-fit option changes on ' + moved.length + ' feature' + (moved.length === 1 ? '' : 's') + ': ' +
              esc(moved.map(function (k) { return lower(N.ATTR_BY_KEY[k].short); }).join(', ')) + '.') + '</p></div>' +
          picks.map(function (r, i) {
            return optionCard(r, i, S.youth.posterior, 'youth', av);
          }).join('');
      }
    }

    return '<h1>What if something changed?</h1>' +
      '<p class="lede">Sometimes one thing matters enough to accept less of something else. Try it here and see what happens ' +
      'to your options. Nothing you do on this screen is saved as a decision.</p>' +

      '<div class="whatif">' +
      '<h3>Pick one thing you would want</h3>' +
      '<div class="whatif__controls">' +
      '<div class="field" style="margin:0"><label class="field__label" for="wiAttr">Change this</label>' +
      '<select id="wiAttr"><option value="">Choose a feature</option>' +
      A.map(function (a) {
        return '<option value="' + a.key + '"' + (w && w.attr === a.key ? ' selected' : '') + '>' + esc(a.short) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field" style="margin:0"><label class="field__label" for="wiLevel">To this</label>' +
      '<select id="wiLevel"' + (w && w.attr ? '' : ' disabled') + '>' + levelOptions(w) + '</select></div>' +
      '<button type="button" class="btn" id="btnWhatIf">Show me</button>' +
      '</div>' +
      '<p class="mini-note" style="margin:0">Only what the service currently offers appears in the second list.</p>' +
      '</div>' +

      '<div id="whatIfResult" aria-live="polite">' + result + '</div>' +
      actions({ next: 'Next: parent or carer' });
  };

  function levelOptions(w) {
    if (!w || !w.attr) return '<option value="">Choose a feature first</option>';
    var av = S.availability[w.attr] || [];
    var a = N.ATTR_BY_KEY[w.attr];
    return '<option value="">Choose a level</option>' + a.levels.filter(function (lv) {
      return av.indexOf(lv.id) >= 0;
    }).map(function (lv) {
      return '<option value="' + lv.id + '"' + (w.level === lv.id ? ' selected' : '') + '>' + esc(lv.label) + '</option>';
    }).join('');
  }

  BINDERS.whatif = function (host) {
    var attrSel = $('#wiAttr', host), lvlSel = $('#wiLevel', host);
    attrSel.addEventListener('change', function () {
      S.whatIf = { attr: attrSel.value, level: '' };
      lvlSel.innerHTML = levelOptions(S.whatIf);
      if (attrSel.value) lvlSel.removeAttribute('disabled'); else lvlSel.setAttribute('disabled', '');
    });
    lvlSel.addEventListener('change', function () {
      if (S.whatIf) S.whatIf.level = lvlSel.value;
    });
    $('#btnWhatIf', host).addEventListener('click', function () {
      if (!attrSel.value || !lvlSel.value) return;
      S.whatIf = { attr: attrSel.value, level: lvlSel.value };
      log('what-if', S.whatIf);
      render();
    });
  };

  /* ---------------- 8. parent intro ---------------- */
  VIEWS.parentIntro = function () {
    return '<h1>Now the parent or carer</h1>' +
      '<p class="lede">This part is answered separately, by the parent or carer, on their own.</p>' +
      '<div class="alert alert--warning"><span class="alert__title">Answer these on your own</span>' +
      '<p>Please answer without looking at the young person\u2019s answers, and without discussing them first. ' +
      'The point of this section is to find out what each of you thinks independently. ' +
      'You will both see the comparison straight afterwards.</p></div>' +
      '<div class="callout"><h3>Why the two are kept separate</h3>' +
      '<p>Where a young person and a parent or carer want different things, that is useful information for the conversation ' +
      'ahead. If the two sets of answers were merged into one score, that difference would disappear, and the tool would be ' +
      'deciding quietly whose view counted more. It does not do that.</p></div>' +
      '<p>The questions are the same kind: a few pairs of ways of getting support, asking which would work better.</p>' +
      actions({ next: 'Start the parent or carer choices' });
  };

  /* ---------------- 10. concordance ---------------- */
  VIEWS.concordance = function () {
    if (!S.parent.complete) {
      return '<h1>The parent or carer section is not finished</h1>' +
        '<p class="lede">The comparison needs both sets of answers.</p>' +
        actions({ extra: '<button type="button" class="btn" data-go="9">Go back to the questions</button>' });
    }
    var c = N.concordance(S.youth.posterior, S.parent.posterior, S.availability);

    return '<h1>What matters to each of you</h1>' +
      '<p class="lede">Two separate sets of answers, side by side. Neither has been merged into the other.</p>' +

      '<div class="table-wrap dyad-table" tabindex="0"><table>' +
      '<caption>How much weight each of you put on each feature</caption>' +
      '<thead><tr><th scope="col">Feature</th><th scope="col">Young person</th>' +
      '<th scope="col">Parent or carer</th><th scope="col">Where it sits</th></tr></thead><tbody>' +
      c.rows.map(function (r) {
        var cls = r.status === 'discuss' ? 'discuss' : (r.status.indexOf('agree') === 0 ? 'agree' : '');
        var note = r.status === 'discuss' ? 'Worth talking about'
          : r.status === 'agree-strong' ? 'You both put weight on this'
            : r.status === 'agree' ? 'You lean the same way' : 'Neither of you leaned strongly';
        return '<tr><th scope="row">' + esc(r.attribute) + '</th>' +
          '<td>' + esc(r.youthBand) + '<br><span class="mini-note">' + esc(r.youthPreferred) + '</span></td>' +
          '<td>' + esc(r.parentBand) + '<br><span class="mini-note">' + esc(r.parentPreferred) + '</span></td>' +
          '<td class="' + cls + '">' + esc(note) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +

      (c.agreements.length
        ? '<div class="alert alert--success"><span class="alert__title">Where you agree</span><ul>' +
          c.agreements.slice(0, 3).map(function (r) {
            return '<li>You both leaned towards ' + esc(lower(r.youthPreferred)) + ' for ' + esc(lower(r.attribute)) + '.</li>';
          }).join('') + '</ul></div>'
        : '<div class="alert"><span class="alert__title">No strong common ground on any single feature</span>' +
          '<p>That is not unusual, and it does not mean a decision will be hard. It does mean the conversation is worth having.</p></div>') +

      (c.discuss.length
        ? '<div class="alert alert--warning"><span class="alert__title">Something to talk about</span><ul>' +
          c.discuss.slice(0, 3).map(function (r) {
            return '<li><strong>' + esc(r.attribute) + '.</strong> The young person leaned towards ' +
              esc(lower(r.youthPreferred)) + ', while the parent or carer leaned towards ' +
              esc(lower(r.parentPreferred)) + '.</li>';
          }).join('') + '</ul>' +
          '<p>Differences like these are normal. They are shown so you can discuss them, not so one of you can win.</p></div>'
        : '<div class="alert alert--success"><span class="alert__title">No major differences came up</span>' +
          '<p>On the features that carried weight, you leaned the same way.</p></div>') +
      actions({ next: 'See how each of you ranked the options' });
  };

  /* ---------------- 11. shared decision ---------------- */
  VIEWS.shared = function () {
    if (!S.options.length) S.options = computeOptions().picks;
    var ranks = N.dyadRanking(S.options, S.youth.posterior, S.parent.posterior, S.availability);
    var youthTop = ranks.filter(function (r) { return r.youthRank === 1; })[0];
    var parentTop = ranks.filter(function (r) { return r.parentRank === 1; })[0];
    var same = youthTop && parentTop && youthTop.index === parentTop.index;

    function letter(i) { return 'Option ' + String.fromCharCode(65 + i); }
    function ord(n) { return n === 1 ? '\u2605 First choice' : n === 2 ? 'Second choice' : 'Third choice'; }

    return '<h1>Deciding together</h1>' +
      '<p class="lede">The same three options, ranked separately by each of you.</p>' +

      '<div class="table-wrap dyad-table" tabindex="0"><table>' +
      '<caption>Where each of you placed each option</caption>' +
      '<thead><tr><th scope="col">Option</th><th scope="col">Young person</th><th scope="col">Parent or carer</th></tr></thead><tbody>' +
      ranks.map(function (r) {
        return '<tr><th scope="row">' + letter(r.index) + '<br><span class="mini-note">' +
          esc(N.levelLabel('wait', r.config.wait)) + ', ' + esc(lower(N.levelLabel('format', r.config.format))) + '</span></th>' +
          '<td>' + esc(ord(r.youthRank)) + '</td><td>' + esc(ord(r.parentRank)) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +

      (same
        ? '<div class="alert alert--success"><span class="alert__title">You both put ' + letter(youthTop.index) + ' first</span>' +
          '<p>That makes the conversation simpler. It is still worth checking that you both put it first for the same reasons.</p></div>'
        : '<div class="alert"><span class="alert__title">You put different options first</span>' +
          '<p>The young person ranked ' + letter(youthTop.index) + ' first. The parent or carer ranked ' +
          letter(parentTop.index) + ' first. There is no correct answer here.</p></div>') +

      '<div class="callout"><h3>How to use this</h3>' +
      '<p>These rankings show where your priorities line up and where they differ. They are not a verdict. ' +
      'Use them to work out what feels workable for both of you, together with your practitioner. ' +
      'The tool deliberately does not combine your answers into a single recommendation.</p></div>' +

      '<h2>Record what was agreed</h2>' +
      '<p>Once you have discussed it with your practitioner, record the arrangement you settled on and why.</p>' +
      '<div class="field"><label class="field__label" for="decOption">Agreed support arrangement</label>' +
      '<select id="decOption"><option value="">Not decided yet</option>' +
      S.options.map(function (r, i) {
        return '<option value="' + i + '"' + (S.decision.option === i ? ' selected' : '') + '>' + letter(i) + '</option>';
      }).join('') + '</select></div>' +

      '<div class="field"><label class="field__label" for="decReason">Reason for this choice</label>' +
      '<select id="decReason">' +
      ['', 'First preference-aligned option', 'Alternative chosen after discussion', 'Clinical reason',
        'Service availability', 'Young person changed their preference after discussion', 'Other']
        .map(function (r) {
          return '<option value="' + esc(r) + '"' + (S.decision.reason === r ? ' selected' : '') + '>' +
            esc(r || 'Choose a reason') + '</option>';
        }).join('') + '</select></div>' +

      '<div class="field"><label class="field__label" for="decNote">What was discussed</label>' +
      '<span class="field__hint">A sentence or two. This appears on the support plan.</span>' +
      '<input type="text" id="decNote" value="' + esc(S.decision.note) + '" maxlength="240" style="max-width:40rem"></div>' +

      '<div class="disclosure"><button type="button" class="disclosure__btn" aria-expanded="false" data-disclosure="practitioner">' +
      'Practitioner summary<span class="chev" aria-hidden="true"></span></button>' +
      '<div class="disclosure__body" id="practitioner" hidden>' + practitionerSummary(ranks, youthTop, parentTop) + '</div></div>' +

      actions({ next: 'Create the support plan' });
  };

  function practitionerSummary(ranks, youthTop, parentTop) {
    var c = N.concordance(S.youth.posterior, S.parent.posterior, S.availability);
    function letter(i) { return 'Option ' + String.fromCharCode(65 + i); }
    return '<div class="table-wrap" tabindex="0"><table><caption>TAYA-STEPS Navigator summary</caption><tbody>' +
      '<tr><th scope="row">Young person ranked first</th><td>' + (youthTop ? letter(youthTop.index) : 'not available') + '</td></tr>' +
      '<tr><th scope="row">Parent or carer ranked first</th><td>' + (parentTop ? letter(parentTop.index) : 'not available') + '</td></tr>' +
      '<tr><th scope="row">Shared priorities</th><td>' +
      (c.agreements.length ? esc(c.agreements.slice(0, 3).map(function (r) { return lower(r.attribute); }).join('; ')) : 'none identified') + '</td></tr>' +
      '<tr><th scope="row">Main difference</th><td>' +
      (c.discuss.length ? esc(lower(c.discuss[0].attribute)) : 'none identified') + '</td></tr>' +
      '<tr><th scope="row">Choice tasks completed</th><td>Young person ' + S.youth.answers.length +
      ', parent or carer ' + S.parent.answers.length + '</td></tr>' +
      '<tr><th scope="row">Feasible arrangements scored</th><td>' + N.feasibleCount(S.availability).toLocaleString('en-AU') + '</td></tr>' +
      '<tr><th scope="row">Options presented</th><td>' + S.options.length + '</td></tr>' +
      '</tbody></table></div>' +
      '<div class="callout callout--quiet"><h3>Discussion prompt</h3><p>' +
      (c.discuss.length
        ? esc('You both put weight on ' + (c.agreements.length ? lower(c.agreements[0].attribute) : 'several things') +
          ', but you have different views about ' + lower(c.discuss[0].attribute) + '. Would it help to talk that through before deciding?')
        : 'Your priorities line up closely. It may be worth checking whether that reflects genuine agreement or one of you deferring to the other.') +
      '</p></div>' +
      '<p class="mini-note">Model-derived utilities and posterior class probabilities are retained for research and are not shown to users.</p>';
  }

  BINDERS.shared = function (host) {
    if (window.__TAYA_UI) window.__TAYA_UI.bindDisclosures(host);
    else {
      $$('.disclosure__btn', host).forEach(function (b) {
        b.addEventListener('click', function () {
          var body = document.getElementById(b.dataset.disclosure);
          var open = b.getAttribute('aria-expanded') === 'true';
          b.setAttribute('aria-expanded', String(!open));
          if (open) body.setAttribute('hidden', ''); else body.removeAttribute('hidden');
        });
      });
    }
    $('#decOption', host).addEventListener('change', function (e) {
      S.decision.option = e.target.value === '' ? null : Number(e.target.value);
    });
    $('#decReason', host).addEventListener('change', function (e) { S.decision.reason = e.target.value; });
    $('#decNote', host).addEventListener('input', function (e) { S.decision.note = e.target.value; });
  };

  /* ---------------- 12. support plan ---------------- */
  function planModel() {
    var chosen = S.decision.option !== null && S.options[S.decision.option] ? S.options[S.decision.option] : null;
    var rep = N.reportableImportance(S.youth.posterior, 'youth', S.availability);
    var c = S.parent.complete ? N.concordance(S.youth.posterior, S.parent.posterior, S.availability) : null;

    var blocks = [
      { type: 'lead', text: 'A record of what was chosen, what mattered, and what happens next.' }
    ];

    blocks.push({ type: 'h1', text: 'What I chose' });
    if (chosen) {
      blocks.push({
        type: 'table', head: ['Part of my support', 'What it will be'],
        widths: [3400, 5670],
        rows: A.map(function (a) { return [a.short, N.levelLabel(a.key, chosen.config[a.key])]; })
      });
    } else {
      blocks.push({ type: 'p', text: 'No arrangement has been recorded yet. This will be completed with the practitioner.' });
    }

    blocks.push({ type: 'h1', text: 'What mattered most to me' });
    blocks.push({
      type: 'numbers',
      items: rep.shown.map(function (r) { return r.youth + '. I leaned towards ' + lower(r.preferred.label) + '.'; })
    });

    if (c) {
      blocks.push({ type: 'h1', text: 'What we talked about' });
      if (c.agreements.length) {
        blocks.push({
          type: 'p',
          text: 'My parent or carer and I agreed about ' +
            c.agreements.slice(0, 2).map(function (r) { return lower(r.attribute); }).join(' and ') + '.'
        });
      }
      if (c.discuss.length) {
        blocks.push({
          type: 'p',
          text: 'We saw ' + lower(c.discuss[0].attribute) + ' differently. I leaned towards ' +
            lower(c.discuss[0].youthPreferred) + ', and they leaned towards ' + lower(c.discuss[0].parentPreferred) + '.'
        });
      }
      if (S.decision.note) blocks.push({ type: 'p', text: S.decision.note });
    }

    blocks.push({ type: 'h1', text: 'What happens next' });
    blocks.push({
      type: 'bullets', items: [
        'The service will confirm the first appointment and let me know the time and place.',
        'If anything about my situation changes before then, I can tell the service and we can look at this again.',
        'I can change my mind about how this is set up. Telling my practitioner is enough.',
        'If things get worse before my first session, I will contact the service, or call Kids Helpline on 1800 55 1800.'
      ]
    });

    blocks.push({
      type: 'notice',
      title: 'About this plan',
      text: 'This plan records preferences and a decision made with a practitioner. It is not a clinical assessment and it is ' +
        'not a treatment plan. Preference figures in this prototype come from simulated data and are not research findings.'
    });

    return {
      kicker: 'My support plan',
      title: 'My support plan',
      subtitle: 'Made with the TAYA-STEPS Personalised Support Navigator',
      author: 'TAYA-STEPS Navigator',
      footer: 'TAYA-STEPS support plan',
      filename: 'TAYA-STEPS-support-plan',
      meta: [
        { label: 'Date', value: new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }) },
        { label: 'Arrangement', value: chosen ? 'Option ' + String.fromCharCode(65 + S.decision.option) : 'Not yet recorded' },
        { label: 'Reason recorded', value: S.decision.reason || 'Not yet recorded' },
        { label: 'Status', value: 'Prototype output generated from simulated preference data' }
      ],
      blocks: blocks
    };
  }

  VIEWS.plan = function () {
    var doc = planModel();
    var chosen = S.decision.option !== null && S.options[S.decision.option] ? S.options[S.decision.option] : null;
    var rep = N.reportableImportance(S.youth.posterior, 'youth', S.availability);

    return '<h1>My support plan</h1>' +
      '<p class="lede">This is yours to keep. You can download it, print it, or send it to whoever needs it.</p>' +
      '<div class="plan-sheet">' +
      '<h2>What I chose</h2>' +
      (chosen
        ? '<dl class="config-grid">' + A.map(function (a) {
          return '<dt>' + esc(a.short) + '</dt><dd>' + esc(N.levelLabel(a.key, chosen.config[a.key])) + '</dd>';
        }).join('') + '</dl>'
        : '<div class="alert alert--warning"><span class="alert__title">Nothing recorded yet</span>' +
          '<p>Go back a step and record the arrangement you agreed on.</p>' +
          '<div class="btn-row"><button type="button" class="btn btn--small" data-go="11">Go back</button></div></div>') +

      '<h2>What mattered most to me</h2><ol>' +
      rep.shown.map(function (r) {
        return '<li><strong>' + esc(r.youth) + '.</strong> I leaned towards ' + esc(lower(r.preferred.label)) + '.</li>';
      }).join('') + '</ol>' +

      (S.decision.note ? '<h2>What we talked about</h2><p>' + esc(S.decision.note) + '</p>' : '') +

      '<h2>What happens next</h2><ul>' +
      '<li>The service will confirm the first appointment.</li>' +
      '<li>I can change my mind about how this is set up. Telling my practitioner is enough.</li>' +
      '<li>If things get worse before my first session, I will contact the service, or call Kids Helpline on 1800 55 1800.</li>' +
      '</ul></div>' +

      '<div class="btn-row" style="margin-top:1.5rem">' +
      '<button type="button" class="btn" id="btnPlanDocx">Download my plan as a Word file</button>' +
      '<button type="button" class="btn btn--secondary" id="btnPlanPrint">Print or save as PDF</button>' +
      '<button type="button" class="btn btn--secondary" id="btnRestart">Start again with a new young person</button>' +
      '</div>' +

      '<div class="disclosure" style="margin-top:1.5rem">' +
      '<button type="button" class="disclosure__btn" aria-expanded="false" data-disclosure="implData">' +
      'Implementation data for this session<span class="chev" aria-hidden="true"></span></button>' +
      '<div class="disclosure__body" id="implData" hidden>' + implementationData() + '</div></div>' +
      actions({ next: false, back: true });
  };

  function implementationData() {
    var d = S.youth, p = S.parent;
    function mins(s) {
      return s.startedAt && s.finishedAt ? ((s.finishedAt - s.startedAt) / 60000).toFixed(1) + ' minutes' : 'not recorded';
    }
    var firstAvailable = S.options.length > 0;
    return '<div class="table-wrap" tabindex="0"><table>' +
      '<caption>Feasibility measures captured automatically</caption><tbody>' +
      '<tr><th scope="row">Young person choice tasks completed</th><td>' + d.answers.length + '</td></tr>' +
      '<tr><th scope="row">Young person elicitation time</th><td>' + mins(d) + '</td></tr>' +
      '<tr><th scope="row">Stop reason</th><td>' + esc(d.stopReason || 'not reached') + '</td></tr>' +
      '<tr><th scope="row">Parent or carer choice tasks completed</th><td>' + p.answers.length + '</td></tr>' +
      '<tr><th scope="row">Parent or carer elicitation time</th><td>' + mins(p) + '</td></tr>' +
      '<tr><th scope="row">Feasible arrangements at this time</th><td>' + N.feasibleCount(S.availability).toLocaleString('en-AU') + '</td></tr>' +
      '<tr><th scope="row">Received two or more feasible options</th><td>' + (S.options.length >= 2 ? 'Yes' : 'No') + '</td></tr>' +
      '<tr><th scope="row">First-ranked arrangement was available</th><td>' + (firstAvailable ? 'Yes' : 'No') + '</td></tr>' +
      '<tr><th scope="row">Decision recorded</th><td>' + (S.decision.option !== null ? 'Yes' : 'No') + '</td></tr>' +
      '<tr><th scope="row">Reason recorded</th><td>' + esc(S.decision.reason || 'none') + '</td></tr>' +
      '<tr><th scope="row">What-if explorations</th><td>' +
      S.log.filter(function (l) { return l.event === 'what-if'; }).length + '</td></tr>' +
      '</tbody></table></div>' +
      '<p class="mini-note">These are the technical, algorithm and decision feasibility measures the study records. ' +
      'Nothing here identifies anyone, and nothing leaves this browser.</p>';
  }

  BINDERS.plan = function (host) {
    if (window.__TAYA_UI) window.__TAYA_UI.bindDisclosures(host);
    var doc = planModel();
    $('#btnPlanDocx', host).addEventListener('click', function () {
      try {
        window.DocxWriter.download(window.DocxWriter.build(doc), doc.filename + '.docx');
      } catch (e) { window.print(); }
    });
    $('#btnPlanPrint', host).addEventListener('click', function () { window.print(); });
    $('#btnRestart', host).addEventListener('click', function () {
      var keep = JSON.parse(JSON.stringify(S.availability));
      S.eligibility = { assessed: false, suitable: false, safety: false, consent: false };
      S.youth = session('youth'); S.parent = session('parent');
      S.options = []; S.whatIf = null;
      S.decision = { option: null, reason: '', note: '' };
      S.log = []; S.availability = keep; S.bank = null;
      go(1);
    });
  };

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    S.startedAt = Date.now();
    render();
  });

  window.__NAV_UI = { state: S, render: render, go: go, planModel: planModel, computeOptions: computeOptions };
})();
