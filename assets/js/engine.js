/* ==========================================================================
   TAYA-STEPS v6.0 calculation engine
   Every model-based number produced here comes from SIMULATED coefficients.
   Nothing in this file should be reported as a TAYA Study 2 finding.
   ========================================================================== */
(function (global) {
  'use strict';

  var M = global.TAYA_MODEL;

  /* ---------------- small helpers ---------------- */
  function logistic(x) { return 1 / (1 + Math.exp(-x)); }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function round(x, d) { var f = Math.pow(10, d || 0); return Math.round(x * f) / f; }

  var REF = {
    mode: 'Telephone',
    provider: 'Trained youth / mental health support worker',
    parent: 'Young person and provider agree what is shared',
    contacts: '0'
  };

  /* ---------------- attribute definitions (plain English) ---------------- */
  var ATTRIBUTES = [
    {
      key: 'wait',
      short: 'Waiting time',
      question: 'How long would a young person wait for the first contact?',
      plain: 'The time between asking for help and the first contact that gets things started.',
      levels: [
        { value: '3 days',  label: 'Within 3 days',  desc: 'Almost immediate first contact.' },
        { value: '1 week',  label: 'Within 1 week',  desc: 'First contact inside one week.' },
        { value: '2 weeks', label: 'Within 2 weeks', desc: 'First contact inside two weeks.' },
        { value: '4 weeks', label: 'Within 4 weeks', desc: 'First contact inside four weeks.' }
      ]
    },
    {
      key: 'mode',
      short: 'How contact happens',
      question: 'How would the first contact happen?',
      plain: 'This is the way the first conversation takes place. It is not the treatment itself.',
      levels: [
        { value: 'Telephone', label: 'Phone call', desc: 'A short phone call.' },
        { value: 'Secure video', label: 'Video call', desc: 'A private video appointment from home or another suitable place.' },
        { value: 'Face-to-face', label: 'In person', desc: 'An in-person appointment at a service.' },
        { value: 'Choice of video or face-to-face', label: 'Young person chooses video or in person', desc: 'The young person picks whichever suits them.' }
      ]
    },
    {
      key: 'provider',
      short: 'Who provides support',
      question: 'Who would provide the support?',
      plain: 'The type of worker who helps the young person get started and stay involved.',
      levels: [
        { value: 'Trained youth / mental health support worker', label: 'Trained support worker', desc: 'A trained youth or mental health support worker.' },
        { value: 'Allied mental health practitioner', label: 'Allied health practitioner', desc: 'An allied mental health professional working within their scope.' },
        { value: 'Provisional psychologist under supervision', label: 'Provisional psychologist', desc: 'A provisional psychologist working under approved supervision.' },
        { value: 'Registered psychologist / mental health clinician', label: 'Registered psychologist or clinician', desc: 'A fully registered psychologist or mental health clinician.' }
      ]
    },
    {
      key: 'parent',
      short: 'Parent or carer involvement',
      question: 'How involved would a parent or carer be?',
      plain: 'How much a parent or carer takes part, while keeping safety and legal duties in place.',
      levels: [
        { value: 'Young person and provider agree what is shared', label: 'Young person and worker agree what is shared', desc: 'Information goes to the parent or carer as agreed.' },
        { value: 'Parent joins first contact and receives agreed summary', label: 'Parent joins the first contact', desc: 'Parent or carer joins at the start and receives an agreed summary.' },
        { value: 'Parent joins first contact and 6-week review', label: 'Parent joins the start and the 6 week review', desc: 'Parent or carer takes part at two planned points.' },
        { value: 'Parent joins scheduled pathway contacts', label: 'Parent joins all planned contacts', desc: 'Parent or carer takes part throughout.' }
      ]
    },
    {
      key: 'contacts',
      short: 'Extra check-in contacts',
      question: 'How many extra brief check-ins would be offered?',
      plain: 'Short follow-up contacts after the first one. These are check-ins, not extra therapy sessions.',
      levels: [
        { value: '0', label: 'No extra check-ins', desc: 'First contact and review only.' },
        { value: '1', label: '1 extra check-in', desc: 'One short follow-up contact.' },
        { value: '2', label: '2 extra check-ins', desc: 'Two short follow-up contacts.' },
        { value: '4', label: '4 extra check-ins', desc: 'Four short follow-up contacts.' }
      ]
    },
    {
      key: 'cost',
      short: 'Cost to the family',
      question: 'What would the family pay?',
      plain: 'The out-of-pocket amount a family pays. This is not what the service costs to run.',
      levels: [
        { value: '0',   label: 'Free for the family', desc: 'No out-of-pocket cost.' },
        { value: '25',  label: '$25', desc: 'A small out-of-pocket cost.' },
        { value: '75',  label: '$75', desc: 'A moderate out-of-pocket cost.' },
        { value: '150', label: '$150', desc: 'A larger out-of-pocket cost.' }
      ]
    }
  ];

  var ATTR_BY_KEY = {};
  ATTRIBUTES.forEach(function (a) { ATTR_BY_KEY[a.key] = a; });

  function levelLabel(key, value) {
    var a = ATTR_BY_KEY[key];
    if (!a) return String(value);
    for (var i = 0; i < a.levels.length; i++) if (a.levels[i].value === value) return a.levels[i].label;
    return String(value);
  }

  /* ---------------- default settings ---------------- */
  var DEFAULT_PATHWAY = {
    wait: '1 week',
    mode: 'Secure video',
    provider: 'Trained youth / mental health support worker',
    parent: 'Parent joins first contact and receives agreed summary',
    contacts: '1',
    cost: '0'
  };

  var DEFAULT_SERVICE = {
    eligible: 1000,        // young people who could be offered support each year
    offerRate: 85,         // % of eligible who actually receive an offer
    combine: 'youth',      // youth | both | lower
    firstMinutes: 45,
    checkMinutes: 20,
    reviewMinutes: 30,
    parentExtra: true,     // add parent contact time
    modeExtra: true,       // add travel and set-up time
    adminLoad: 30,         // % non-contact loading
    hourlyOverride: 0,     // 0 means use the rate for the selected provider
    nonLabour: 18,         // $ per young person for materials, interpreting, records
    fteHours: 1540,        // paid hours per 1.0 FTE per year available for this work
    availableFte: 1.0,     // workforce the service actually has
    budget: 250000         // annual budget available
  };

  var PROVIDER_RATES = {
    'Trained youth / mental health support worker': 68,
    'Allied mental health practitioner': 96,
    'Provisional psychologist under supervision': 84,
    'Registered psychologist / mental health clinician': 128
  };

  var MODE_EXTRA_MIN = {
    'Telephone': 0,
    'Secure video': 5,
    'Face-to-face': 18,
    'Choice of video or face-to-face': 11
  };

  var PARENT_EXTRA_MIN = {
    'Young person and provider agree what is shared': 5,
    'Parent joins first contact and receives agreed summary': 18,
    'Parent joins first contact and 6-week review': 30,
    'Parent joins scheduled pathway contacts': 46
  };

  /* ---------------- core prediction ---------------- */
  function termVector(p, terms) {
    return terms.map(function (t) {
      if (t === 'const') return 1;
      if (t === 'wait_weeks') return M.wait_weeks[p.wait];
      if (t === 'cost25') return Number(p.cost) / 25;
      if (t.indexOf('mode_') === 0) return p.mode === t.slice(5) ? 1 : 0;
      if (t.indexOf('provider_') === 0) return p.provider === t.slice(9) ? 1 : 0;
      if (t.indexOf('parent_') === 0) return p.parent === t.slice(7) ? 1 : 0;
      if (t.indexOf('contacts_') === 0) return p.contacts === t.slice(9) ? 1 : 0;
      return 0;
    });
  }

  function quad(x, cov) {
    var s = 0, n = x.length, i, j, xi;
    for (i = 0; i < n; i++) {
      xi = x[i];
      if (xi === 0) continue;
      for (j = 0; j < n; j++) {
        if (x[j] === 0) continue;
        s += xi * cov[i][j] * x[j];
      }
    }
    return Math.max(0, s);
  }

  function eta(group, p) {
    var m = M.models[group], x = termVector(p, m.terms), s = 0;
    for (var i = 0; i < x.length; i++) s += x[i] * m.beta[i];
    return { eta: s, x: x, m: m };
  }

  /** Predicted share who would take up this pathway, with a 95% prediction interval. */
  function predict(group, p, shift) {
    var e = eta(group, p);
    var v = e.eta;
    if (shift) {
      var terms = e.m.terms;
      for (var i = 0; i < terms.length; i++) {
        if (shift[terms[i]] !== undefined) v += shift[terms[i]] * e.x[i];
      }
    }
    var se = Math.sqrt(quad(e.x, e.m.covariance));
    return {
      p: logistic(v),
      lo: logistic(v - 1.96 * se),
      hi: logistic(v + 1.96 * se),
      eta: v,
      se: se,
      x: e.x
    };
  }

  function bothPredictions(p) {
    var y = predict('youth', p);
    var c = predict('parent', p);
    var d = y.eta - c.eta;
    var seD = Math.sqrt(y.se * y.se + c.se * c.se);
    var gap = y.p - c.p;
    // interval for the difference in shares, approximated on the share scale
    var slope = y.p * (1 - y.p) * 0.5 + c.p * (1 - c.p) * 0.5;
    var half = 1.96 * seD * slope;
    return {
      youth: y,
      parent: c,
      gap: gap,
      gapLo: gap - half,
      gapHi: gap + half,
      gapReliable: Math.abs(d) > 1.96 * seD
    };
  }

  /** Can two pathways be told apart, for one audience? */
  function distinguishable(group, p1, p2) {
    var m = M.models[group];
    var x1 = termVector(p1, m.terms), x2 = termVector(p2, m.terms);
    var d = x1.map(function (v, i) { return v - x2[i]; });
    var e1 = 0, e2 = 0;
    for (var i = 0; i < x1.length; i++) { e1 += x1[i] * m.beta[i]; e2 += x2[i] * m.beta[i]; }
    var se = Math.sqrt(quad(d, m.covariance));
    var diff = e1 - e2;
    return { diff: diff, se: se, reliable: Math.abs(diff) > 1.96 * se };
  }

  /* ---------------- plain-English explanation ---------------- */
  /** Effect of each chosen level, measured against the plainest comparison pathway. */
  function contributions(group, p) {
    var base = { wait: '1 week', mode: REF.mode, provider: REF.provider, parent: REF.parent, contacts: REF.contacts, cost: '0' };
    var full = predict(group, p).p;
    var out = [];
    ATTRIBUTES.forEach(function (a) {
      var swapped = Object.assign({}, p);
      swapped[a.key] = base[a.key];
      var without = predict(group, swapped).p;
      var effect = full - without;
      out.push({
        key: a.key,
        attribute: a.short,
        chosen: levelLabel(a.key, p[a.key]),
        comparedWith: levelLabel(a.key, base[a.key]),
        effect: effect,
        per100: Math.round(effect * 100),
        same: p[a.key] === base[a.key]
      });
    });
    out.sort(function (x, y) { return Math.abs(y.effect) - Math.abs(x.effect); });
    return out;
  }

  /** Single changes that would raise take-up most, with what each one costs in resources. */
  function improvementOptions(p, service, group) {
    var current = predict(group || 'youth', p).p;
    var currentRes = resources(p, service);
    var list = [];
    ATTRIBUTES.forEach(function (a) {
      a.levels.forEach(function (lv) {
        if (lv.value === p[a.key]) return;
        var alt = Object.assign({}, p);
        alt[a.key] = lv.value;
        var y = predict('youth', alt).p, c = predict('parent', alt).p;
        var res = resources(alt, service);
        list.push({
          key: a.key,
          attribute: a.short,
          from: levelLabel(a.key, p[a.key]),
          to: lv.label,
          youthChange: y - predict('youth', p).p,
          parentChange: c - predict('parent', p).p,
          mainChange: (group === 'parent' ? c : y) - current,
          hoursChange: res.annualHours - currentRes.annualHours,
          fteChange: res.fte - currentRes.fte,
          costChange: res.annualCost - currentRes.annualCost,
          pathway: alt
        });
      });
    });
    list.sort(function (x, y) { return y.mainChange - x.mainChange; });
    return list;
  }

  /* ---------------- resource and cost model ---------------- */
  function contactMinutes(p, s) {
    var checks = Number(p.contacts);
    var direct = s.firstMinutes + checks * s.checkMinutes + s.reviewMinutes;
    var mode = s.modeExtra ? MODE_EXTRA_MIN[p.mode] * (1 + checks * 0.4) : 0;
    var parent = s.parentExtra ? PARENT_EXTRA_MIN[p.parent] : 0;
    return { direct: direct, mode: mode, parent: parent, total: direct + mode + parent };
  }

  function takeUpRate(p, s) {
    var y = predict('youth', p).p, c = predict('parent', p).p;
    if (s.combine === 'both') return y * c;
    if (s.combine === 'lower') return Math.min(y, c);
    return y;
  }

  function resources(p, s) {
    var min = contactMinutes(p, s);
    var hoursEach = (min.total / 60) * (1 + s.adminLoad / 100);
    var rate = s.hourlyOverride > 0 ? s.hourlyOverride : PROVIDER_RATES[p.provider];
    var rateOfTakeUp = takeUpRate(p, s);
    var offered = s.eligible * (s.offerRate / 100);
    var starters = offered * rateOfTakeUp;
    var annualHours = starters * hoursEach;
    var fte = annualHours / s.fteHours;
    var annualCost = annualHours * rate + starters * s.nonLabour;
    return {
      minutes: min,
      minutesEach: min.total,
      hoursEach: hoursEach,
      hourlyRate: rate,
      takeUpRate: rateOfTakeUp,
      offered: offered,
      starters: starters,
      annualHours: annualHours,
      fte: fte,
      annualCost: annualCost,
      costEach: starters > 0 ? annualCost / starters : 0,
      familyCost: Number(p.cost),
      withinWorkforce: fte <= s.availableFte,
      withinBudget: annualCost <= s.budget
    };
  }

  /* ---------------- enumerate every pathway ---------------- */
  var ALL_CACHE = null;
  function everyPathway(s) {
    var rows = [];
    var L = M.levels;
    L.wait.forEach(function (w) {
      L.mode.forEach(function (m) {
        L.provider.forEach(function (pr) {
          L.parent.forEach(function (pa) {
            L.contacts.forEach(function (ct) {
              L.cost.forEach(function (co) {
                var p = { wait: w, mode: m, provider: pr, parent: pa, contacts: ct, cost: co };
                var y = predict('youth', p), c = predict('parent', p);
                var r = resources(p, s);
                rows.push({
                  pathway: p,
                  youth: y.p, youthLo: y.lo, youthHi: y.hi,
                  parent: c.p, parentLo: c.lo, parentHi: c.hi,
                  gap: Math.abs(y.p - c.p),
                  agreement: 1 - Math.abs(y.p - c.p),
                  waitWeeks: M.wait_weeks[w],
                  res: r
                });
              });
            });
          });
        });
      });
    });
    return rows;
  }

  /** Named shortlists. No single pathway is labelled best. */
  function shortlists(rows) {
    function pick(sortFn, id, name, why) {
      var copy = rows.slice().sort(sortFn);
      return { id: id, name: name, why: why, row: copy[0] };
    }
    return [
      pick(function (a, b) { return b.youth - a.youth; }, 'youth',
        'Highest predicted youth take-up',
        'Young people are predicted to accept this most often. It may need more staff time or cost more.'),
      pick(function (a, b) { return b.parent - a.parent; }, 'parent',
        'Highest predicted parent or carer support',
        'Parents and carers are predicted to back this most strongly. Young people may rate it differently.'),
      pick(function (a, b) { return a.gap - b.gap || b.youth - a.youth; }, 'agree',
        'Closest agreement between young people and parents',
        'Predicted take-up is similar for both groups, which may make conversations easier.'),
      pick(function (a, b) { return a.res.fte - b.res.fte || b.youth - a.youth; }, 'workforce',
        'Lowest workforce need',
        'Uses the least staff time. Predicted take-up may be lower.'),
      pick(function (a, b) { return a.res.annualCost - b.res.annualCost || b.youth - a.youth; }, 'cost',
        'Lowest cost to run',
        'Cheapest to deliver for a year. Check whether predicted take-up is acceptable.'),
      pick(function (a, b) {
        var ea = (a.youth * 100) / Math.max(a.res.fte, 0.001);
        var eb = (b.youth * 100) / Math.max(b.res.fte, 0.001);
        return eb - ea;
      }, 'balance',
        'Most take-up for each unit of staff time',
        'Balances predicted take-up against workforce need. It is a trade-off, not a recommendation.')
    ];
  }

  /** Pathways that fit stated limits. */
  function feasible(rows, limits) {
    var maxWeeks = limits.maxWaitWeeks;
    return rows.filter(function (r) {
      if (r.waitWeeks > maxWeeks + 0.001) return false;
      if (r.res.fte > limits.maxFte + 0.0001) return false;
      if (r.res.annualCost > limits.maxCost + 0.5) return false;
      if (r.youth * 100 < limits.minYouth) return false;
      if (r.parent * 100 < limits.minParent) return false;
      if (Number(r.pathway.cost) > limits.maxFamilyCost) return false;
      return true;
    });
  }

  /* ---------------- engagement pathway ---------------- */
  var FUNNEL_STAGES = [
    { key: 'eligible',  label: 'Could be offered support', short: 'eligibility',
      help: 'Young people aged 12 to 15 who meet the service criteria.' },
    { key: 'offered',   label: 'Actually offered support', short: 'the offer being made',
      help: 'Young people who received an offer.' },
    { key: 'accepted',  label: 'Said yes to the offer',    short: 'acceptance',
      help: 'Young people who accepted.' },
    { key: 'commenced', label: 'Attended a first contact', short: 'first attendance',
      help: 'Young people who turned up and started.' },
    { key: 'engaged',   label: 'Stayed involved',          short: 'continued involvement',
      help: 'Young people who completed the planned contacts.' },
    { key: 'reviewed',  label: 'Had a review',             short: 'the review',
      help: 'Young people who reached the planned review point.' }
  ];

  function funnel(counts) {
    var out = [], prev = null;
    FUNNEL_STAGES.forEach(function (st) {
      var n = Math.max(0, Number(counts[st.key]) || 0);
      var dropN = prev === null ? 0 : Math.max(0, prev.n - n);
      var dropPct = (prev === null || prev.n === 0) ? 0 : dropN / prev.n;
      out.push({
        key: st.key, label: st.label, short: st.short, help: st.help, n: n,
        fromPrev: prev ? prev.label : null,
        fromPrevShort: prev ? prev.short : null,
        dropN: dropN, dropPct: dropPct,
        shareOfStart: counts.eligible > 0 ? n / counts.eligible : 0
      });
      prev = { n: n, label: st.label, short: st.short };
    });
    var biggest = null;
    out.forEach(function (s) { if (s.fromPrev && (!biggest || s.dropN > biggest.dropN)) biggest = s; });
    return { stages: out, biggest: biggest };
  }

  /* ---------------- stepped support ---------------- */
  function stepped(p, s, opts) {
    var lowIntensity = resources(p, s);
    var addPathway = Object.assign({}, p, { contacts: opts.addedContacts, provider: opts.addedProvider });
    var addedShare = clamp(opts.sharedNeedingMore / 100, 0, 1);

    var minAdded = contactMinutes(addPathway, s);
    var extraMinutes = Math.max(0, minAdded.total - lowIntensity.minutesEach) + opts.assessmentMinutes;
    var extraHoursEach = (extraMinutes / 60) * (1 + s.adminLoad / 100);
    var addedRate = s.hourlyOverride > 0 ? s.hourlyOverride : PROVIDER_RATES[opts.addedProvider];

    var peopleStepped = lowIntensity.starters * addedShare;
    var extraHours = peopleStepped * extraHoursEach;
    var extraCost = extraHours * addedRate;

    return {
      low: lowIntensity,
      addedShare: addedShare,
      peopleStepped: peopleStepped,
      extraHoursEach: extraHoursEach,
      extraHours: extraHours,
      extraCost: extraCost,
      totalHours: lowIntensity.annualHours + extraHours,
      totalFte: (lowIntensity.annualHours + extraHours) / s.fteHours,
      totalCost: lowIntensity.annualCost + extraCost,
      addedProvider: opts.addedProvider,
      addedContacts: opts.addedContacts
    };
  }

  /* ---------------- equity view ---------------- */
  function equity(p, groupId) {
    var conf = M.subgroups;
    var grp = null;
    conf.groups.forEach(function (g) { if (g.id === groupId) grp = g; });
    if (!grp) return null;
    var totalN = M.meta.dyads;
    var rows = grp.levels.map(function (lv) {
      var out = { id: lv.id, label: lv.label, n: lv.n };
      ['youth', 'parent'].forEach(function (who) {
        var shift = conf.shifts[grp.id + '|' + lv.id + '|' + who] || null;
        var base = predict(who, p, shift);
        var inflate = Math.sqrt(totalN / Math.max(lv.n, 1));
        var se = base.se * inflate;
        var est = {
          p: logistic(base.eta),
          lo: logistic(base.eta - 1.96 * se),
          hi: logistic(base.eta + 1.96 * se),
          se: se
        };
        est.width = est.hi - est.lo;
        est.suppressed = lv.n < conf.suppression.min_n || est.width > conf.suppression.max_ci_width;
        out[who] = est;
      });
      out.suppressed = out.youth.suppressed || out.parent.suppressed;
      out.reason = out.suppressed
        ? (lv.n < conf.suppression.min_n
          ? 'Too few people in this group to report a reliable estimate.'
          : 'The estimate for this group is too uncertain to report.')
        : null;
      return out;
    });
    // reliable differences between reported groups
    var shown = rows.filter(function (r) { return !r.suppressed; });
    var comparisons = [];
    for (var i = 0; i < shown.length; i++) {
      for (var j = i + 1; j < shown.length; j++) {
        var a = shown[i], b = shown[j];
        var seD = Math.sqrt(a.youth.se * a.youth.se + b.youth.se * b.youth.se);
        var diff = Math.log(a.youth.p / (1 - a.youth.p)) - Math.log(b.youth.p / (1 - b.youth.p));
        comparisons.push({
          a: a.label, b: b.label,
          difference: a.youth.p - b.youth.p,
          reliable: Math.abs(diff) > 1.96 * seD
        });
      }
    }
    return { group: grp, rows: rows, comparisons: comparisons, rules: conf.suppression };
  }

  /* ---------------- family conversation view ---------------- */
  function familyView(p) {
    var yC = contributions('youth', p);
    var pC = contributions('parent', p);
    var byKey = {};
    pC.forEach(function (c) { byKey[c.key] = c; });
    return ATTRIBUTES.map(function (a) {
      var y = null;
      yC.forEach(function (c) { if (c.key === a.key) y = c; });
      var c = byKey[a.key];
      var bothPositive = y.effect > 0.01 && c.effect > 0.01;
      var bothNegative = y.effect < -0.01 && c.effect < -0.01;
      var opposite = (y.effect > 0.01 && c.effect < -0.01) || (y.effect < -0.01 && c.effect > 0.01);
      var status = opposite ? 'differ' : (bothPositive || bothNegative) ? 'agree' : 'similar';
      return {
        key: a.key,
        attribute: a.short,
        chosen: levelLabel(a.key, p[a.key]),
        youthEffect: y.effect,
        parentEffect: c.effect,
        status: status,
        prompt: conversationPrompt(a.key, status)
      };
    });
  }

  function conversationPrompt(key, status) {
    var prompts = {
      wait: {
        agree: 'You both weigh waiting time the same way. Talk about what a realistic start date looks like.',
        differ: 'One of you minds waiting more than the other. Talk about what makes waiting hard or easy.',
        similar: 'Waiting time is not a strong pull either way here. Check what would actually suit.'
      },
      mode: {
        agree: 'You both lean the same way on how contact happens. Confirm the practical details.',
        differ: 'You lean different ways on phone, video or in person. Talk about privacy, travel and comfort.',
        similar: 'How contact happens is not a strong pull either way. Ask what would feel easiest.'
      },
      provider: {
        agree: 'You both view this type of worker similarly. Ask what the worker would actually do.',
        differ: 'You see the type of worker differently. Talk about what each of you expects from them.',
        similar: 'The type of worker is not a strong pull either way. Ask what matters most to each of you.'
      },
      parent: {
        agree: 'You both view this level of parent involvement similarly. Agree on what gets shared.',
        differ: 'This is where views most often differ. Talk about privacy, trust and what gets shared.',
        similar: 'Parent involvement is not a strong pull either way here. Still worth agreeing on what gets shared.'
      },
      contacts: {
        agree: 'You both view extra check-ins similarly. Agree how many would be useful.',
        differ: 'You view extra check-ins differently. Talk about whether more contact helps or feels like too much.',
        similar: 'Extra check-ins are not a strong pull either way. Ask what feels manageable.'
      },
      cost: {
        agree: 'You both weigh cost the same way. Check what the family can realistically afford.',
        differ: 'Cost matters differently to each of you. Talk about who pays and what is affordable.',
        similar: 'Cost is not a strong pull either way at this level. Confirm there are no hidden costs.'
      }
    };
    return prompts[key][status];
  }

  /* ---------------- study 2 and study 3 ---------------- */
  var STUDY3_FIELDS = [
    { key: 'offered',    label: 'Young people offered support', unit: 'people' },
    { key: 'accepted',   label: 'Accepted the offer', unit: 'people' },
    { key: 'commenced',  label: 'Attended a first contact', unit: 'people' },
    { key: 'engaged',    label: 'Completed the planned contacts', unit: 'people' },
    { key: 'reviewed',   label: 'Reached the planned review', unit: 'people' },
    { key: 'fidelity',   label: 'Contacts delivered as planned', unit: '%' },
    { key: 'minutes',    label: 'Average professional minutes per young person', unit: 'minutes' },
    { key: 'costEach',   label: 'Average cost per young person', unit: '$' },
    { key: 'safety',     label: 'Safety events recorded', unit: 'events' },
    { key: 'escalated',  label: 'Young people who needed more support', unit: 'people' }
  ];

  global.TAYA = {
    model: M,
    ATTRIBUTES: ATTRIBUTES,
    ATTR_BY_KEY: ATTR_BY_KEY,
    DEFAULT_PATHWAY: DEFAULT_PATHWAY,
    DEFAULT_SERVICE: DEFAULT_SERVICE,
    PROVIDER_RATES: PROVIDER_RATES,
    FUNNEL_STAGES: FUNNEL_STAGES,
    STUDY3_FIELDS: STUDY3_FIELDS,
    levelLabel: levelLabel,
    logistic: logistic,
    clamp: clamp,
    round: round,
    predict: predict,
    bothPredictions: bothPredictions,
    distinguishable: distinguishable,
    contributions: contributions,
    improvementOptions: improvementOptions,
    contactMinutes: contactMinutes,
    resources: resources,
    everyPathway: everyPathway,
    shortlists: shortlists,
    feasible: feasible,
    funnel: funnel,
    stepped: stepped,
    equity: equity,
    familyView: familyView
  };
})(window);
