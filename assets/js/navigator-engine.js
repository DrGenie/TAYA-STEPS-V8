/* ==========================================================================
   TAYA-STEPS Personalised Support Navigator: engine.

   Sequence implemented here:
     clinical suitability gate -> service feasibility filter -> national
     latent-class prior -> adaptive choice tasks -> individual posterior ->
     scoring of feasible configurations only -> ranked options with reasons.

   The model never determines clinical appropriateness. It identifies which of
   the configurations a service can actually deliver best matches a person's
   stated preferences.
   ========================================================================== */
(function (global) {
  'use strict';

  var M = global.NAV_MODEL;
  var ATTR = M.attributes;
  var TERMS = M.terms;

  var ATTR_BY_KEY = {};
  ATTR.forEach(function (a) {
    ATTR_BY_KEY[a.key] = a;
    a.levelById = {};
    a.levels.forEach(function (lv) { a.levelById[lv.id] = lv; });
  });

  /* ---------------- deterministic random ---------------- */
  function rngFrom(seed) {
    var s = seed >>> 0;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  /* ---------------- design vector ---------------- */
  var TERM_INDEX = {};
  TERMS.forEach(function (t, i) { TERM_INDEX[t] = i; });

  function designVector(config) {
    var x = new Array(TERMS.length).fill(0);
    ATTR.forEach(function (a) {
      var lvl = config[a.key];
      var key = a.key + '::' + lvl;
      if (TERM_INDEX[key] !== undefined) x[TERM_INDEX[key]] = 1;
    });
    return x;
  }

  function utility(beta, config) {
    var s = 0;
    ATTR.forEach(function (a) {
      var idx = TERM_INDEX[a.key + '::' + config[a.key]];
      if (idx !== undefined) s += beta[idx];
    });
    return s;
  }

  function classes(who) { return M[who].classes; }

  function priorFor(who) {
    return classes(who).map(function (c) { return c.share; });
  }

  /* ---------------- adaptive choice tasks ---------------- */

  /**
   * Candidate tasks: pairs differing on three attributes, drawn from the
   * levels the service can deliver where possible so the scenarios stay
   * recognisable. Tasks are preference elicitation, not offers.
   */
  function buildTaskBank(availability, seed) {
    var rand = rngFrom(seed || 20260819);
    var bank = [];
    var pool = ATTR.map(function (a) {
      var avail = (availability && availability[a.key]) || null;
      var usable = a.levels.filter(function (lv) { return !avail || avail.indexOf(lv.id) >= 0; });
      // fall back to all levels when the service offers fewer than two
      return { key: a.key, levels: usable.length >= 2 ? usable : a.levels };
    });

    function randomConfig() {
      var c = {};
      pool.forEach(function (p) { c[p.key] = p.levels[Math.floor(rand() * p.levels.length)].id; });
      return c;
    }

    for (var i = 0; i < 420; i++) {
      var a = randomConfig();
      var b = Object.assign({}, a);
      // vary exactly three attributes so each task stays readable
      var order = pool.slice().sort(function () { return rand() - 0.5; }).slice(0, 3);
      var changed = 0;
      order.forEach(function (p) {
        var alt = p.levels.filter(function (lv) { return lv.id !== a[p.key]; });
        if (alt.length) { b[p.key] = alt[Math.floor(rand() * alt.length)].id; changed++; }
      });
      if (changed === 3) bank.push({ id: 't' + i, a: a, b: b, differs: order.map(function (p) { return p.key; }) });
    }
    return bank;
  }

  function chooseProb(beta, ca, cb) {
    var d = utility(beta, ca) - utility(beta, cb);
    return 1 / (1 + Math.exp(-d));
  }

  function entropy(p) {
    var h = 0;
    p.forEach(function (v) { if (v > 1e-12) h -= v * Math.log(v); });
    return h;
  }

  function updatePosterior(posterior, who, task, pickedA) {
    var cs = classes(who);
    var out = posterior.map(function (p, i) {
      var pr = chooseProb(cs[i].beta, task.a, task.b);
      return p * (pickedA ? pr : 1 - pr);
    });
    var sum = out.reduce(function (a, b) { return a + b; }, 0);
    return sum > 0 ? out.map(function (v) { return v / sum; }) : posterior.slice();
  }

  /** Expected reduction in uncertainty about the person's preference class. */
  function informationGain(posterior, who, task) {
    var cs = classes(who);
    var pA = 0, i;
    var condA = [], condB = [];
    for (i = 0; i < cs.length; i++) {
      var pr = chooseProb(cs[i].beta, task.a, task.b);
      condA.push(pr); condB.push(1 - pr);
      pA += posterior[i] * pr;
    }
    var pB = 1 - pA;
    if (pA < 1e-6 || pB < 1e-6) return 0;

    function post(cond, marg) {
      return posterior.map(function (p, j) { return p * cond[j] / marg; });
    }
    var hPrior = entropy(posterior);
    var hPost = pA * entropy(post(condA, pA)) + pB * entropy(post(condB, pB));
    return hPrior - hPost;
  }

  function nextTask(posterior, who, bank, usedIds) {
    var best = null, bestGain = -1;
    bank.forEach(function (t) {
      if (usedIds.indexOf(t.id) >= 0) return;
      var g = informationGain(posterior, who, t);
      if (g > bestGain) { bestGain = g; best = t; }
    });
    return best ? { task: best, gain: bestGain } : null;
  }

  var STOP = { minTasks: 4, maxTasks: 6, confidence: 0.72, minGain: 0.02 };

  function shouldStop(posterior, taskCount, nextGain) {
    if (taskCount >= STOP.maxTasks) return { stop: true, reason: 'maximum tasks reached' };
    if (taskCount < STOP.minTasks) return { stop: false };
    var top = Math.max.apply(null, posterior);
    if (top >= STOP.confidence) return { stop: true, reason: 'preference pattern identified' };
    if (nextGain !== null && nextGain < STOP.minGain) return { stop: true, reason: 'further questions would add little' };
    return { stop: false };
  }

  /* ---------------- individual preference profile ---------------- */

  /** Posterior-weighted part-worths, used for scoring and for importance. */
  function mixedBeta(posterior, who) {
    var cs = classes(who);
    var out = new Array(TERMS.length).fill(0);
    cs.forEach(function (c, i) {
      for (var j = 0; j < out.length; j++) out[j] += posterior[i] * c.beta[j];
    });
    return out;
  }

  /** Relative importance of each attribute: the spread of its part-worths. */
  function importance(posterior, who, availability) {
    var beta = mixedBeta(posterior, who);
    var rows = ATTR.map(function (a) {
      var levels = a.levels.filter(function (lv) {
        var av = availability && availability[a.key];
        return !av || av.length === 0 ? true : av.indexOf(lv.id) >= 0;
      });
      if (levels.length < 2) levels = a.levels;
      var vals = levels.map(function (lv) {
        var idx = TERM_INDEX[a.key + '::' + lv.id];
        return { id: lv.id, label: lv.label, v: idx === undefined ? 0 : beta[idx] };
      });
      var max = Math.max.apply(null, vals.map(function (v) { return v.v; }));
      var min = Math.min.apply(null, vals.map(function (v) { return v.v; }));
      var top = vals.filter(function (v) { return v.v === max; })[0];
      return {
        key: a.key, attribute: a.short, youth: a.youth,
        range: max - min, preferred: top, values: vals
      };
    });
    var total = rows.reduce(function (s, r) { return s + r.range; }, 0) || 1;
    rows.forEach(function (r) { r.weight = r.range / total; });
    rows.sort(function (x, y) { return y.range - x.range; });
    return rows;
  }

  /**
   * Attributes to show the person. Only those the responses actually support:
   * a share of total importance above the threshold, capped at four.
   */
  function reportableImportance(posterior, who, availability) {
    var rows = importance(posterior, who, availability);
    var shown = rows.filter(function (r) { return r.weight >= 0.11; }).slice(0, 4);
    if (shown.length < 2) shown = rows.slice(0, 2);
    return { shown: shown, all: rows };
  }

  /* ---------------- feasibility ---------------- */

  function defaultAvailability() {
    var out = {};
    ATTR.forEach(function (a) { out[a.key] = a.levels.map(function (lv) { return lv.id; }); });
    return out;
  }

  function feasibleCount(availability) {
    return ATTR.reduce(function (n, a) {
      var av = availability[a.key] || [];
      return n * Math.max(av.length, 0);
    }, 1);
  }

  function enumerateFeasible(availability, cap) {
    var lists = ATTR.map(function (a) {
      return { key: a.key, ids: (availability[a.key] || []).slice() };
    });
    if (lists.some(function (l) { return l.ids.length === 0; })) return [];
    var out = [];
    var limit = cap || 20000;

    function walk(i, cfg) {
      if (out.length >= limit) return;
      if (i === lists.length) { out.push(Object.assign({}, cfg)); return; }
      for (var k = 0; k < lists[i].ids.length; k++) {
        cfg[lists[i].key] = lists[i].ids[k];
        walk(i + 1, cfg);
        if (out.length >= limit) return;
      }
    }
    walk(0, {});
    return out;
  }

  /* ---------------- scoring ---------------- */

  /**
   * Scores only configurations the service can currently deliver.
   * V_is = sum_c P(c | Y_i) * beta_c' x_s, then a softmax across the feasible
   * set. The share is retained for research and is not shown to users.
   */
  function scoreFeasible(posterior, who, availability, options) {
    options = options || {};
    var configs = options.configs || enumerateFeasible(availability);
    if (!configs.length) return { rows: [], configs: 0 };
    var cs = classes(who);

    var rows = configs.map(function (cfg) {
      var v = 0;
      cs.forEach(function (c, i) { v += posterior[i] * utility(c.beta, cfg); });
      return { config: cfg, utility: v };
    });
    rows.sort(function (a, b) { return b.utility - a.utility; });

    var max = rows[0].utility;
    var denom = 0;
    rows.forEach(function (r) { r.exp = Math.exp(r.utility - max); denom += r.exp; });
    rows.forEach(function (r) { r.share = r.exp / denom; delete r.exp; });
    return { rows: rows, configs: configs.length };
  }

  /**
   * Three distinct options: the top-scoring configuration, plus the two best
   * that differ from it on at least two attributes. Near-identical variants
   * would give the appearance of choice without the substance of it.
   */
  function shortlist(scored, count) {
    var want = count || 3;
    var picked = [];
    for (var i = 0; i < scored.rows.length && picked.length < want; i++) {
      var cand = scored.rows[i];
      var distinct = picked.every(function (p) { return differences(p.config, cand.config).length >= 2; });
      if (distinct) picked.push(cand);
    }
    var j = 0;
    while (picked.length < want && j < scored.rows.length) {
      if (picked.indexOf(scored.rows[j]) < 0) picked.push(scored.rows[j]);
      j++;
    }
    return picked;
  }

  function differences(a, b) {
    return ATTR.filter(function (at) { return a[at.key] !== b[at.key]; }).map(function (at) { return at.key; });
  }

  /* ---------------- explanation ---------------- */

  /** Reasons an option ranked where it did, in the person's own terms. */
  function explain(config, posterior, who, availability) {
    var imp = importance(posterior, who, availability);
    var fits = [], tradeoffs = [];

    imp.forEach(function (row) {
      if (row.weight < 0.06) return;
      var a = ATTR_BY_KEY[row.key];
      var chosen = row.values.filter(function (v) { return v.id === config[row.key]; })[0];
      if (!chosen) return;
      var max = Math.max.apply(null, row.values.map(function (v) { return v.v; }));
      var min = Math.min.apply(null, row.values.map(function (v) { return v.v; }));
      var span = max - min;
      if (span < 1e-6) return;
      var position = (chosen.v - min) / span;

      if (position >= 0.8) {
        fits.push({ key: row.key, text: fitSentence(a, chosen.label), weight: row.weight });
      } else if (position <= 0.45) {
        tradeoffs.push({
          key: row.key, weight: row.weight,
          text: tradeoffSentence(a, chosen.label, row.preferred.label)
        });
      }
    });

    fits.sort(function (x, y) { return y.weight - x.weight; });
    tradeoffs.sort(function (x, y) { return y.weight - x.weight; });
    return { fits: fits.slice(0, 4), tradeoffs: tradeoffs.slice(0, 2) };
  }

  var FIT_PHRASE = {
    wait: 'You start within the timeframe you leaned towards: ',
    format: 'Sessions happen the way you preferred: ',
    who: 'You work with the kind of practitioner you leaned towards: ',
    continuity: 'Continuity matches what you chose: ',
    parent: 'Parent or carer involvement matches what you chose: ',
    schedule: 'The schedule matches what you leaned towards: ',
    between: 'Between-session support matches what you chose: ',
    cost: 'The cost sits where you preferred: '
  };

  var TRADE_PHRASE = {
    wait: 'You wait longer than you leaned towards. This option has ',
    format: 'Sessions do not happen the way you leaned towards. This option uses ',
    who: 'This is not the type of practitioner you leaned towards. This option offers ',
    continuity: 'Continuity is less than you leaned towards. This option gives ',
    parent: 'Parent or carer involvement differs from what you chose. This option has ',
    schedule: 'The schedule differs from what you leaned towards. This option runs ',
    between: 'Between-session support differs from what you chose. This option offers ',
    cost: 'This costs more than you leaned towards. This option is '
  };

  function fitSentence(attr, levelLabel) {
    return (FIT_PHRASE[attr.key] || (attr.short + ': ')) + lower(levelLabel) + '.';
  }

  function tradeoffSentence(attr, levelLabel, preferredLabel) {
    return (TRADE_PHRASE[attr.key] || (attr.short + ': ')) + lower(levelLabel) +
      ', where you leaned towards ' + lower(preferredLabel) + '.';
  }

  function lower(s) {
    return s.charAt(0) === '$' ? s : s.charAt(0).toLowerCase() + s.slice(1);
  }

  /* ---------------- concordance ---------------- */

  var BAND = [
    { min: 0.22, label: 'Very important' },
    { min: 0.12, label: 'Important' },
    { min: 0.06, label: 'Somewhat important' },
    { min: 0, label: 'Less important' }
  ];

  function band(weight) {
    for (var i = 0; i < BAND.length; i++) if (weight >= BAND[i].min) return BAND[i].label;
    return 'Less important';
  }

  /**
   * Youth and parent profiles are compared, never averaged. Combining them
   * would conceal exactly the disagreement that matters for a shared decision.
   */
  function concordance(youthPost, parentPost, availability) {
    var y = importance(youthPost, 'youth', availability);
    var p = importance(parentPost, 'parent', availability);
    var byKeyP = {};
    p.forEach(function (r) { byKeyP[r.key] = r; });

    var rows = y.map(function (yr) {
      var pr = byKeyP[yr.key];
      var samePreferred = yr.preferred.id === pr.preferred.id;
      var bothHigh = yr.weight >= 0.12 && pr.weight >= 0.12;
      var gap = Math.abs(yr.weight - pr.weight);
      var status;
      if (samePreferred && bothHigh) status = 'agree-strong';
      else if (samePreferred) status = 'agree';
      else if (gap >= 0.10 || yr.weight >= 0.15 || pr.weight >= 0.15) status = 'discuss';
      else status = 'minor';
      return {
        key: yr.key,
        attribute: ATTR_BY_KEY[yr.key].short,
        youthBand: band(yr.weight), parentBand: band(pr.weight),
        youthWeight: yr.weight, parentWeight: pr.weight,
        youthPreferred: yr.preferred.label, parentPreferred: pr.preferred.label,
        samePreferred: samePreferred, status: status
      };
    });
    rows.sort(function (a, b) {
      var order = { 'discuss': 0, 'agree-strong': 1, 'agree': 2, 'minor': 3 };
      return order[a.status] - order[b.status] ||
        (b.youthWeight + b.parentWeight) - (a.youthWeight + a.parentWeight);
    });
    return {
      rows: rows,
      agreements: rows.filter(function (r) { return r.status === 'agree-strong' || r.status === 'agree'; }),
      discuss: rows.filter(function (r) { return r.status === 'discuss'; })
    };
  }

  /** Where each side places the same shortlisted options. */
  function dyadRanking(options, youthPost, parentPost, availability) {
    var yScored = scoreFeasible(youthPost, 'youth', availability, { configs: options.map(function (o) { return o.config; }) });
    var pScored = scoreFeasible(parentPost, 'parent', availability, { configs: options.map(function (o) { return o.config; }) });

    function rankOf(scored, cfg) {
      for (var i = 0; i < scored.rows.length; i++) {
        if (differences(scored.rows[i].config, cfg).length === 0) return i + 1;
      }
      return null;
    }
    return options.map(function (o, i) {
      return {
        index: i,
        config: o.config,
        youthRank: rankOf(yScored, o.config),
        parentRank: rankOf(pScored, o.config)
      };
    });
  }

  /* ---------------- labels ---------------- */
  function levelLabel(key, id) {
    var a = ATTR_BY_KEY[key];
    return a && a.levelById[id] ? a.levelById[id].label : id;
  }
  function levelDesc(key, id) {
    var a = ATTR_BY_KEY[key];
    return a && a.levelById[id] ? a.levelById[id].desc : '';
  }

  var RANK_LABEL = ['Best fit for what matters to you', 'Another good fit', 'Also available'];

  global.NAV = {
    model: M,
    ATTR: ATTR,
    ATTR_BY_KEY: ATTR_BY_KEY,
    TERMS: TERMS,
    RANK_LABEL: RANK_LABEL,
    STOP: STOP,
    priorFor: priorFor,
    classes: classes,
    designVector: designVector,
    utility: utility,
    buildTaskBank: buildTaskBank,
    nextTask: nextTask,
    updatePosterior: updatePosterior,
    informationGain: informationGain,
    entropy: entropy,
    shouldStop: shouldStop,
    mixedBeta: mixedBeta,
    importance: importance,
    reportableImportance: reportableImportance,
    defaultAvailability: defaultAvailability,
    feasibleCount: feasibleCount,
    enumerateFeasible: enumerateFeasible,
    scoreFeasible: scoreFeasible,
    shortlist: shortlist,
    differences: differences,
    explain: explain,
    concordance: concordance,
    dyadRanking: dyadRanking,
    band: band,
    levelLabel: levelLabel,
    levelDesc: levelDesc
  };
})(window);
