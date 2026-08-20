/* ==========================================================================
   TAYA-STEPS report builders.
   Each builder returns a document model rendered three ways: on screen as a
   page preview, as a Word file, and through the browser print dialogue as PDF.
   ========================================================================== */
(function (global) {
  'use strict';

  var T = global.TAYA;
  var U = global.__TAYA_UI;

  function pct(x) { return Math.round(x * 100); }
  function n0(x) { return Number(x).toLocaleString('en-AU', { maximumFractionDigits: 0 }); }
  function n2(x) { return Number(x).toLocaleString('en-AU', { maximumFractionDigits: 2, minimumFractionDigits: 2 }); }
  function aud(x) { return Number(x).toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }); }

  function today() {
    return new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  var SITE = global.TAYA_SITE;

  /** Everything a report needs, computed once from the current settings. */
  function context() {
    var s = U.state;
    var p = s.pathway;
    var b = T.bothPredictions(p);
    var r = T.resources(p, s.service);
    var rows = T.everyPathway(s.service);
    var picks = T.shortlists(rows);
    var funnelCounts = s.funnelSource === 'observed' ? s.observedFunnel : {
      eligible: Math.round(s.service.eligible),
      offered: Math.round(r.offered),
      accepted: Math.round(r.offered * r.takeUpRate),
      commenced: Math.round(r.offered * r.takeUpRate * 0.82),
      engaged: Math.round(r.offered * r.takeUpRate * 0.82 * 0.71),
      reviewed: Math.round(r.offered * r.takeUpRate * 0.82 * 0.71 * 0.84)
    };
    return {
      state: s, pathway: p, pred: b, res: r, rows: rows, picks: picks,
      funnel: T.funnel(funnelCounts),
      stepped: T.stepped(p, s.service, s.stepped),
      equity: T.equity(p, s.equityGroup),
      contribYouth: T.contributions('youth', p),
      contribParent: T.contributions('parent', p),
      improve: T.improvementOptions(p, s.service, 'youth')
    };
  }

  function pathwayRows(p) {
    return T.ATTRIBUTES.map(function (a) {
      return [a.short, T.levelLabel(a.key, p[a.key])];
    });
  }

  function standardMeta(c, purpose) {
    return [
      { label: 'Prepared', value: today() },
      { label: 'Purpose', value: purpose },
      { label: 'Service configuration', value: describePathway(c.pathway) },
      { label: 'Planning population', value: n0(c.state.service.eligible) + ' young people aged 12 to 15 each year' },
      { label: 'Evidence status', value: 'Prototype outputs generated from simulated data. Not research findings.' }
    ];
  }

  function describePathway(p) {
    return T.levelLabel('wait', p.wait) + ', ' +
      T.levelLabel('mode', p.mode).toLowerCase() + ', ' +
      T.levelLabel('provider', p.provider).toLowerCase() + ', ' +
      T.levelLabel('parent', p.parent).toLowerCase() + ', ' +
      T.levelLabel('contacts', p.contacts).toLowerCase() + ', family pays ' + aud(Number(p.cost));
  }

  var PROTOTYPE_NOTICE = {
    type: 'notice',
    title: 'Status of the figures in this document',
    text: 'Every predicted figure in this document is produced from simulated data created to develop and test the ' +
      'TAYA-STEPS interface. The national preference survey has not yet been conducted. These figures demonstrate ' +
      'what the tool will report and how the outputs are structured. They must not be cited as research findings, ' +
      'and they must not be used to make service or funding decisions.'
  };

  /* ======================================================================
     1. Executive summary
     ====================================================================== */
  function executiveSummary() {
    var c = context();
    var s = c.state.service;
    var res = c.res;
    var gapSize = Math.abs(Math.round((c.pred.youth.p - c.pred.parent.p) * 100));
    var biggest = c.funnel.biggest;
    var topImprove = c.improve.filter(function (x) { return x.mainChange > 0.004; })[0];

    var blocks = [
      { type: 'lead', text: 'This summary sets out what one configuration of an early anxiety support pathway for young people aged 12 to 15 would achieve, what it would require, and what remains uncertain.' },
      PROTOTYPE_NOTICE,

      { type: 'h1', text: 'The configuration examined' },
      { type: 'table', head: ['Service feature', 'Setting'], rows: pathwayRows(c.pathway), widths: [3400, 5670] },

      { type: 'h1', text: 'What it would achieve' },
      {
        type: 'table',
        head: ['Measure', 'Estimate', 'Range'],
        widths: [4270, 2400, 2400],
        numeric: [1, 2],
        rows: [
          ['Young people who would take up the offer', pct(c.pred.youth.p) + ' in 100', pct(c.pred.youth.lo) + ' to ' + pct(c.pred.youth.hi)],
          ['Parents and carers who would endorse it', pct(c.pred.parent.p) + ' in 100', pct(c.pred.parent.lo) + ' to ' + pct(c.pred.parent.hi)],
          ['Young people commencing each year', n0(res.starters), 'from ' + n0(res.offered) + ' offered'],
          ['Difference between the two groups', gapSize + ' in 100', c.pred.gapReliable ? 'a real difference' : 'not reliably distinguishable']
        ]
      },
      {
        type: 'p',
        text: c.pred.gapReliable
          ? 'Young people and parents do not respond to this configuration in the same way. The gap of about ' + gapSize +
            ' in 100 is larger than sampling variation would explain, and warrants attention before the configuration is fixed.'
          : 'Young people and parents respond to this configuration similarly. The apparent gap of about ' + gapSize +
            ' in 100 is within the range that sampling variation would produce, so the two groups should be treated as comparable.'
      },

      { type: 'h1', text: 'What it would require' },
      {
        type: 'table',
        head: ['Resource', 'Amount', 'Basis'],
        widths: [3000, 2400, 3670],
        numeric: [1],
        rows: [
          ['Professional hours each year', n0(res.annualHours), n2(res.hoursEach) + ' hours per young person'],
          ['Workforce', n2(res.fte) + ' FTE', 'at ' + n0(s.fteHours) + ' available hours per FTE each year'],
          ['Cost to deliver each year', aud(res.annualCost), aud(res.costEach) + ' per young person'],
          ['Out-of-pocket cost to families', aud(res.familyCost) + ' each', 'reported separately, not a service cost']
        ]
      },
      {
        type: 'p',
        text: (res.withinWorkforce && res.withinBudget)
          ? 'This configuration fits within the stated workforce of ' + n2(s.availableFte) + ' FTE and the stated annual budget of ' +
            aud(s.budget) + '. It would consume about ' + pct(res.fte / Math.max(s.availableFte, 0.001)) + ' per cent of available staff time.'
          : 'This configuration exceeds the stated capacity. It requires ' + n2(res.fte) + ' FTE against ' + n2(s.availableFte) +
            ' available, and ' + aud(res.annualCost) + ' against a budget of ' + aud(s.budget) +
            '. Either the intake, the configuration or the resourcing must change.'
      },

      { type: 'h1', text: 'Where the pathway loses people' },
      biggest && biggest.dropN > 0
        ? { type: 'p', text: 'The largest single loss occurs between ' + biggest.fromPrevShort + ' and ' + biggest.short + ', where about ' + n0(biggest.dropN) + ' young people are lost. That is ' + pct(biggest.dropPct) + ' in every 100 who reached the preceding stage.' }
        : { type: 'p', text: 'No single stage accounts for a disproportionate loss under the current figures.' },
      {
        type: 'table',
        head: ['Stage', 'Young people', 'Lost at this step'],
        widths: [4470, 2300, 2300],
        numeric: [1, 2],
        rows: c.funnel.stages.map(function (st) {
          return [st.label, n0(st.n), st.fromPrev ? n0(st.dropN) + ' (' + pct(st.dropPct) + '%)' : 'not applicable'];
        })
      },

      { type: 'h1', text: 'The single change with the largest effect' },
      topImprove
        ? {
          type: 'p', text: 'Changing **' + topImprove.attribute.toLowerCase() + '** from ' + topImprove.from.toLowerCase() + ' to ' + topImprove.to.toLowerCase() +
            ' raises predicted youth take-up by about ' + Math.round(topImprove.youthChange * 100) + ' in 100. It changes annual professional hours by ' +
            (topImprove.hoursChange >= 0 ? 'an additional ' : 'a reduction of ') + n0(Math.abs(topImprove.hoursChange)) +
            ' and annual cost by ' + (topImprove.costChange >= 0 ? 'an additional ' : 'a saving of ') + aud(Math.abs(topImprove.costChange)) + '.'
        }
        : { type: 'p', text: 'No single feature change raises predicted youth take-up materially from this configuration. Attention should move to delivery and follow-through rather than to configuration.' },

      { type: 'h1', text: 'Limits on what this analysis can say' },
      {
        type: 'bullets', items: [
          'Predicted take-up describes what people say they would choose. It is not a measure of clinical benefit and it is not a measure of what people actually do.',
          'Whether a young person requires more than low-intensity support is determined by clinical assessment. It is not determined by preference modelling or by this tool.',
          'Estimates carry ranges. Where two configurations have overlapping ranges, the tool reports that they cannot be reliably distinguished rather than ranking one above the other.',
          'Figures in this document come from simulated data. They demonstrate the structure of the output, not the answer.'
        ]
      }
    ];

    return {
      kicker: 'Executive summary',
      title: 'Early anxiety support pathway for young people aged 12 to 15',
      subtitle: 'Predicted uptake, workforce requirement and annual cost for one service configuration',
      author: 'TAYA-STEPS',
      footer: 'TAYA-STEPS executive summary',
      filename: 'TAYA-STEPS-executive-summary',
      meta: standardMeta(c, 'Briefing for executive and funding audiences'),
      blocks: blocks
    };
  }

  /* ======================================================================
     2. Service planning report
     ====================================================================== */
  function serviceReport() {
    var c = context();
    var s = c.state.service;
    var res = c.res;

    var contribRows = c.contribYouth.filter(function (x) { return !x.same; }).map(function (x) {
      var pc = c.contribParent.filter(function (y) { return y.key === x.key; })[0];
      return [
        x.attribute, x.chosen,
        (x.effect >= 0 ? '+' : '\u2212') + Math.abs(Math.round(x.effect * 100)) + ' in 100',
        (pc.effect >= 0 ? '+' : '\u2212') + Math.abs(Math.round(pc.effect * 100)) + ' in 100'
      ];
    });

    var improveRows = c.improve.filter(function (x) { return x.mainChange > 0.004; }).slice(0, 6).map(function (g) {
      var extraPeople = g.mainChange * s.eligible * (s.offerRate / 100);
      return [
        g.attribute + ': ' + g.from + ' to ' + g.to,
        '+' + Math.round(g.youthChange * 100) + ' in 100',
        (g.hoursChange >= 0 ? '+' : '\u2212') + n0(Math.abs(g.hoursChange)),
        (g.costChange >= 0 ? '+' : '\u2212') + aud(Math.abs(g.costChange)),
        extraPeople > 0.5 ? aud(g.costChange / extraPeople) : 'not meaningful'
      ];
    });

    var equityRows = c.equity ? c.equity.rows.map(function (r) {
      return r.suppressed
        ? [r.label, n0(r.n), 'Not reported', 'Not reported']
        : [r.label, n0(r.n),
           pct(r.youth.p) + ' in 100 (' + pct(r.youth.lo) + ' to ' + pct(r.youth.hi) + ')',
           pct(r.parent.p) + ' in 100 (' + pct(r.parent.lo) + ' to ' + pct(r.parent.hi) + ')'];
    }) : [];

    var suppressed = c.equity ? c.equity.rows.filter(function (r) { return r.suppressed; }) : [];

    var blocks = [
      { type: 'lead', text: 'A full planning record for one configuration of an early anxiety support pathway: what drives uptake, what the pathway requires to run, where people are lost, and how results vary across population groups.' },
      PROTOTYPE_NOTICE,

      { type: 'h1', text: '1. Configuration under consideration' },
      { type: 'table', head: ['Service feature', 'Setting'], rows: pathwayRows(c.pathway), widths: [3400, 5670] },
      { type: 'caption', text: 'These six features are the ones the preference model varies. All other aspects of the service are held constant.' },

      { type: 'h1', text: '2. Predicted uptake' },
      {
        type: 'table',
        head: ['Audience', 'Predicted take-up', 'Range', 'Interpretation'],
        widths: [2200, 1900, 1700, 3270],
        numeric: [1, 2],
        rows: [
          ['Young people', pct(c.pred.youth.p) + ' in 100', pct(c.pred.youth.lo) + ' to ' + pct(c.pred.youth.hi),
            'Share who would accept this offer if it were made'],
          ['Parents and carers', pct(c.pred.parent.p) + ' in 100', pct(c.pred.parent.lo) + ' to ' + pct(c.pred.parent.hi),
            'Share who would endorse this offer for their young person']
        ]
      },
      {
        type: 'callout',
        title: 'Difference between young people and parents',
        text: c.pred.gapReliable
          ? 'The gap of about ' + Math.abs(Math.round((c.pred.youth.p - c.pred.parent.p) * 100)) + ' in 100 exceeds sampling variation. ' +
            'Configurations with a gap of this size are worth testing with both groups before implementation, because agreement within the family affects whether an accepted offer converts into attendance.'
          : 'The apparent gap of about ' + Math.abs(Math.round((c.pred.youth.p - c.pred.parent.p) * 100)) + ' in 100 sits inside the range that sampling variation would produce. The two groups should be treated as responding comparably to this configuration.'
      },

      { type: 'h2', text: '2.1 What drives the result' },
      contribRows.length
        ? {
          type: 'table',
          head: ['Feature', 'Setting chosen', 'Effect on young people', 'Effect on parents'],
          widths: [2400, 2900, 1885, 1885],
          numeric: [2, 3],
          rows: contribRows
        }
        : { type: 'p', text: 'This configuration matches the reference configuration on every feature, so no feature is pulling the result away from baseline.' },
      { type: 'caption', text: 'Effects are measured against a reference configuration of one week wait, telephone contact, trained support worker, young person and worker agree what is shared, no extra check-ins, and no family cost. Each effect is the change from altering that one feature alone.' },

      { type: 'h1', text: '3. Resource requirement' },
      {
        type: 'table',
        head: ['Component', 'Value'],
        widths: [5000, 4070],
        numeric: [1],
        rows: [
          ['Eligible population each year', n0(s.eligible)],
          ['Offer rate applied', s.offerRate + ' in 100'],
          ['Young people offered support', n0(res.offered)],
          ['Take-up basis', combineLabel(s.combine)],
          ['Young people commencing', n0(res.starters)],
          ['Professional minutes per young person', n0(res.hoursEach * 60)],
          ['Professional hours each year', n0(res.annualHours)],
          ['Workforce required', n2(res.fte) + ' FTE'],
          ['Hourly rate applied', aud(res.hourlyRate)],
          ['Cost to deliver each year', aud(res.annualCost)],
          ['Cost per young person', aud(res.costEach)],
          ['Out-of-pocket cost to each family', aud(res.familyCost)]
        ]
      },

      { type: 'h2', text: '3.1 How the time per young person is built up' },
      {
        type: 'table',
        head: ['Element', 'Minutes'],
        widths: [6070, 3000],
        numeric: [1],
        rows: [
          ['First contact', n0(s.firstMinutes)],
          ['Check-in contacts (' + c.pathway.contacts + ')', n0(Number(c.pathway.contacts) * s.checkMinutes)],
          ['Review contact', n0(s.reviewMinutes)],
          ['Travel and set-up time', n0(res.minutes.mode)],
          ['Parent or carer contact time', n0(res.minutes.parent)],
          ['Notes, coordination and supervision', n0(res.hoursEach * 60 - res.minutesEach)],
          ['**Total per young person**', '**' + n0(res.hoursEach * 60) + '**']
        ]
      },

      { type: 'h2', text: '3.2 Capacity assessment' },
      {
        type: res.withinWorkforce && res.withinBudget ? 'callout' : 'notice',
        title: res.withinWorkforce && res.withinBudget ? 'Within stated capacity' : 'Exceeds stated capacity',
        text: res.withinWorkforce && res.withinBudget
          ? 'The configuration requires ' + n2(res.fte) + ' FTE against ' + n2(s.availableFte) + ' available, and ' +
            aud(res.annualCost) + ' against a budget of ' + aud(s.budget) + '. Headroom exists on both constraints.'
          : 'The configuration requires ' + n2(res.fte) + ' FTE against ' + n2(s.availableFte) + ' available, and ' +
            aud(res.annualCost) + ' against a budget of ' + aud(s.budget) + '. Options are to reduce intake, select a lighter configuration, or seek additional resourcing.'
      },

      { type: 'h1', text: '4. Alternative configurations' },
      { type: 'p', text: 'Each configuration below is the strongest available for one particular objective. None is identified as best, because the appropriate choice depends on what the service is trying to achieve and what it can sustain.' },
      {
        type: 'table',
        head: ['Objective served', 'Young people', 'Parents', 'FTE', 'Annual cost'],
        widths: [3470, 1500, 1400, 1200, 1500],
        numeric: [1, 2, 3, 4],
        rows: c.picks.map(function (pick) {
          return [pick.name, pct(pick.row.youth) + ' in 100', pct(pick.row.parent) + ' in 100',
            n2(pick.row.res.fte), aud(pick.row.res.annualCost)];
        })
      },
      {
        type: 'bullets',
        items: c.picks.map(function (pick) {
          var d = T.distinguishable('youth', pick.row.pathway, c.pathway);
          return '**' + pick.name + '.** ' + pick.why + ' ' +
            (d.reliable
              ? 'Predicted youth take-up is reliably different from the configuration under consideration.'
              : 'Predicted youth take-up cannot be reliably distinguished from the configuration under consideration, so selection between them should rest on cost, workforce or local fit.');
        })
      },

      { type: 'h2', text: '4.1 Return on additional resourcing' },
      improveRows.length
        ? {
          type: 'table',
          head: ['Single change', 'Uptake gain', 'Hours', 'Annual cost', 'Cost per additional young person'],
          widths: [3070, 1400, 1200, 1600, 1800],
          numeric: [1, 2, 3, 4],
          rows: improveRows
        }
        : { type: 'p', text: 'No single feature change from this configuration both raises predicted take-up and increases cost. Changes that raise take-up here are cost-neutral or cost-saving.' },
      { type: 'caption', text: 'The final column divides the change in annual cost by the change in young people commencing. It quantifies the trade-off. It does not establish whether the trade-off is worth making.' },

      { type: 'h1', text: '5. Engagement pathway' },
      { type: 'p', text: 'Uptake is only the first stage. The table below follows young people from eligibility through to a completed review, and identifies where the pathway loses the most people.' },
      {
        type: 'table',
        head: ['Stage', 'Young people', 'Lost at this step', 'Share of starting group'],
        widths: [3670, 1800, 2000, 1600],
        numeric: [1, 2, 3],
        rows: c.funnel.stages.map(function (st) {
          return [st.label, n0(st.n),
            st.fromPrev ? n0(st.dropN) + ' (' + pct(st.dropPct) + '%)' : 'not applicable',
            pct(st.shareOfStart) + '%'];
        })
      },
      c.funnel.biggest && c.funnel.biggest.dropN > 0
        ? {
          type: 'callout',
          title: 'Largest loss: ' + c.funnel.biggest.fromPrevShort + ' to ' + c.funnel.biggest.short + ',',
          text: 'About ' + n0(c.funnel.biggest.dropN) + ' young people are lost at this step, or ' + pct(c.funnel.biggest.dropPct) +
            ' in every 100 who reached the preceding stage. ' + stageAdvice(c.funnel.biggest.key)
        }
        : null,
      {
        type: 'caption',
        text: c.state.funnelSource === 'observed'
          ? 'Figures entered as observed counts from service records.'
          : 'The first three stages are derived from the preference model. The later stages apply planning assumptions, because a preference survey cannot measure attendance or completion.'
      },

      { type: 'h1', text: '6. Stepped support' },
      {
        type: 'notice',
        title: 'Clinical decisions are not modelled',
        text: 'Whether a young person requires more than low-intensity support is determined by clinical assessment conducted by a qualified practitioner. The proportion below is a workforce planning assumption entered by the user. It is not a prediction about any young person and it must not be used to direct care.'
      },
      {
        type: 'table',
        head: ['Scenario', 'Young people', 'Hours each year', 'FTE', 'Annual cost'],
        widths: [3070, 1600, 1800, 1200, 1400],
        numeric: [1, 2, 3, 4],
        rows: [
          ['Low-intensity support only', n0(c.stepped.low.starters), n0(c.stepped.low.annualHours), n2(c.stepped.low.fte), aud(c.stepped.low.annualCost)],
          ['With added support for ' + pct(c.stepped.addedShare) + ' in 100', n0(c.stepped.peopleStepped) + ' step up', n0(c.stepped.totalHours), n2(c.stepped.totalFte), aud(c.stepped.totalCost)],
          ['**Difference**', '**' + n0(c.stepped.peopleStepped) + '**', '**+' + n0(c.stepped.extraHours) + '**', '**+' + n2(c.stepped.totalFte - c.stepped.low.fte) + '**', '**+' + aud(c.stepped.extraCost) + '**']
        ]
      },

      { type: 'h1', text: '7. Results by population group' },
      c.equity ? { type: 'p', text: 'Results below are disaggregated by ' + c.equity.group.label.toLowerCase() + '. An estimate is withheld where the group contains fewer than ' + c.equity.rules.min_n + ' respondents, or where the interval spans more than ' + Math.round(c.equity.rules.max_ci_width * 100) + ' percentage points. Reporting an unreliable subgroup estimate is more damaging than reporting none.' } : null,
      c.equity ? {
        type: 'table',
        head: ['Group', 'Respondents', 'Young people', 'Parents and carers'],
        widths: [2900, 1500, 2335, 2335],
        numeric: [1],
        rows: equityRows
      } : null,
      suppressed.length ? {
        type: 'notice',
        title: (suppressed.length === 1 ? 'One group is' : suppressed.length + ' groups are') + ' not reported',
        text: suppressed.map(function (r) { return r.label + ' (' + n0(r.n) + ' respondents): ' + r.reason; }).join(' ')
      } : null,
      c.equity && c.equity.comparisons.filter(function (x) { return x.reliable; }).length
        ? {
          type: 'bullets',
          items: c.equity.comparisons.filter(function (x) { return x.reliable; }).map(function (cmp) {
            var d = Math.abs(Math.round(cmp.difference * 100));
            var higher = cmp.difference > 0 ? cmp.a : cmp.b;
            var lower = cmp.difference > 0 ? cmp.b : cmp.a;
            return 'Predicted youth take-up is about ' + d + ' in 100 higher for ' + higher + ' than for ' + lower +
              '. A difference of this size usually calls for the configuration to be adapted for that group rather than changed for everyone.';
          })
        }
        : { type: 'p', text: 'No reliable differences were detected between the groups that could be reported. This does not establish that the groups are equivalent, only that the available data cannot demonstrate a difference.' },

      { type: 'h1', text: '8. What this analysis cannot establish' },
      {
        type: 'bullets', items: [
          'Clinical effectiveness. The model describes whether an offer would be accepted, not whether it helps.',
          'Individual need. Nothing here describes any particular young person or family.',
          'Actual behaviour. Stated preference and observed attendance differ, sometimes substantially. Section 5 flags which figures are which.',
          'Causal effect of a feature change. Effects are model predictions under a specific functional form, not the results of an experiment that varied that feature.',
          'Anything at all, at present. Every figure derives from simulated data generated to build and test this tool.'
        ]
      }
    ].filter(Boolean);

    return {
      kicker: 'Service planning report',
      title: 'Early anxiety support pathway: planning analysis',
      subtitle: 'Uptake, workforce, cost, engagement and equity for one service configuration',
      author: 'TAYA-STEPS',
      footer: 'TAYA-STEPS service planning report',
      filename: 'TAYA-STEPS-service-planning-report',
      meta: standardMeta(c, 'Operational planning record for the service and its partners'),
      blocks: blocks
    };
  }

  function combineLabel(k) {
    if (k === 'both') return 'both young person and parent must agree';
    if (k === 'lower') return 'whichever group is lower';
    return 'young people only';
  }

  function stageAdvice(key) {
    var advice = {
      offered: 'Losses at this step concern reach. Examine identification and referral, and whether some young people never receive an offer.',
      accepted: 'Losses at this step concern the offer itself, which is the part the preference model addresses. Waiting time, contact mode and family cost are the levers.',
      commenced: 'Losses at this step concern the gap between agreeing and attending. Examine booking practice, reminders, transport and the real interval before the first appointment.',
      engaged: 'Losses at this step concern retention. Examine whether contacts are useful, well timed and easy to attend.',
      reviewed: 'Losses at this step concern closing the loop. Examine whether reviews are scheduled at the first contact rather than arranged later.'
    };
    return advice[key] || '';
  }

  /* ======================================================================
     3. Policy brief
     ====================================================================== */
  function policyBrief() {
    var c = context();
    var s = c.state.service;
    var res = c.res;
    var lowCost = c.picks.filter(function (p) { return p.id === 'cost'; })[0];
    var lowWorkforce = c.picks.filter(function (p) { return p.id === 'workforce'; })[0];
    var bestYouth = c.picks.filter(function (p) { return p.id === 'youth'; })[0];

    var spread = Math.round((bestYouth.row.youth - c.pred.youth.p) * 100);

    return {
      kicker: 'Policy brief',
      title: 'Designing early anxiety support that young people will actually accept',
      subtitle: 'How service design choices change uptake, workforce demand and cost for ages 12 to 15',
      author: 'TAYA-STEPS',
      footer: 'TAYA-STEPS policy brief',
      filename: 'TAYA-STEPS-policy-brief',
      meta: standardMeta(c, 'Brief for policy and commissioning audiences'),
      blocks: [
        { type: 'lead', text: 'Services for young people with emerging anxiety are commonly designed around what is easiest to deliver. The features that determine whether a young person accepts an offer are rarely the features that shape the roster. This brief quantifies that gap for one configuration.' },
        PROTOTYPE_NOTICE,

        { type: 'h1', text: 'The problem' },
        { type: 'p', text: 'Early anxiety support only works if young people take it up and stay involved. Two design decisions determine most of that: how long someone waits, and what the family pays. Both are commonly settled on operational grounds without an estimate of what they cost in uptake.' },
        { type: 'p', text: 'A second problem sits alongside the first. Young people and their parents do not always want the same thing, particularly on how much a parent is involved and what is shared. A service designed around what parents endorse can be one that young people decline.' },

        { type: 'h1', text: 'What the analysis shows' },
        {
          type: 'table',
          head: ['Finding', 'Figure'],
          widths: [6070, 3000],
          numeric: [1],
          rows: [
            ['Predicted youth take-up for the configuration examined', pct(c.pred.youth.p) + ' in 100'],
            ['Predicted parent endorsement for the same configuration', pct(c.pred.parent.p) + ' in 100'],
            ['Range across all configurations, young people',
              pct(Math.min.apply(null, c.rows.map(function (r) { return r.youth; }))) + ' to ' +
              pct(Math.max.apply(null, c.rows.map(function (r) { return r.youth; }))) + ' in 100'],
            ['Additional uptake available by changing configuration alone', spread > 0 ? '+' + spread + ' in 100' : 'none'],
            ['Workforce range across all configurations',
              n2(Math.min.apply(null, c.rows.map(function (r) { return r.res.fte; }))) + ' to ' +
              n2(Math.max.apply(null, c.rows.map(function (r) { return r.res.fte; }))) + ' FTE']
          ]
        },
        {
          type: 'bullets', items: [
            'Configuration matters as much as capacity. Moving between configurations shifts predicted uptake by ' + spread + ' in 100 without changing the underlying intervention.',
            'The cheapest configuration to run is not the least effective. The lowest-cost option reaches ' + pct(lowCost.row.youth) + ' in 100 at ' + aud(lowCost.row.res.annualCost) + ' each year.',
            'The lightest workforce option requires ' + n2(lowWorkforce.row.res.fte) + ' FTE and reaches ' + pct(lowWorkforce.row.youth) + ' in 100.',
            'Some configurations cannot be reliably separated from one another. Where that is the case, commissioning should rest on cost and workforce rather than on marginal differences in predicted uptake.'
          ]
        },

        { type: 'h1', text: 'What this means for commissioning' },
        {
          type: 'numbers', items: [
            'Specify waiting time as a service standard rather than an outcome. It is the strongest single lever on uptake and it is within a commissioner\u2019s control.',
            'Treat out-of-pocket cost as a design parameter. Charging families reduces uptake in a way that is measurable and predictable, and it falls hardest where financial strain already exists.',
            'Commission for the pathway, not the session. The largest losses in this analysis occur after acceptance, at the point of attendance and retention, where funding models rarely reach.',
            'Require disaggregated reporting. A configuration that performs well on average can perform poorly for particular groups, and small subgroups are precisely where estimates become unreliable.',
            'Fund the evaluation alongside the service. Stated preference establishes what would be accepted. Only observed delivery establishes what happens.'
          ]
        },

        { type: 'h1', text: 'What would strengthen the evidence' },
        {
          type: 'bullets', items: [
            'A national preference survey of matched adolescent and parent pairs, so uptake estimates are representative rather than local.',
            'A prospective feasibility study recording actual acceptance, attendance, retention, fidelity, professional time, cost and safety.',
            'Explicit separation of the two. A small feasibility sample should not be used to recalibrate a national estimate, because it substitutes one setting\u2019s characteristics for a national picture.'
          ]
        },

        {
          type: 'callout',
          title: 'How to read the figures',
          text: 'Predicted uptake describes what people say they would choose when presented with a described service. It is a reasonable guide to demand and a poor guide to clinical benefit. Every estimate carries a range, and where ranges overlap the analysis reports that configurations cannot be separated rather than ranking them.'
        }
      ]
    };
  }

  /* ======================================================================
     4. Technical methods note
     ====================================================================== */
  function methodsNote() {
    var c = context();
    var m = T.model.meta;
    var s = c.state.service;

    return {
      kicker: 'Technical note',
      title: 'TAYA-STEPS: model specification and costing method',
      subtitle: 'Estimation, uncertainty, disaggregation and the treatment of observed feasibility data',
      author: 'TAYA-STEPS',
      footer: 'TAYA-STEPS technical note',
      filename: 'TAYA-STEPS-technical-note',
      meta: [
        { label: 'Prepared', value: today() },
        { label: 'Purpose', value: 'Methodological reference for reviewers and collaborators' },
        { label: 'Prototype version', value: m.version },
        { label: 'Simulated design', value: m.dyads + ' adolescent and parent pairs, ' + m.tasks_per_person + ' choice tasks each, seed ' + m.seed },
        { label: 'Status', value: m.status }
      ],
      blocks: [
        PROTOTYPE_NOTICE,

        { type: 'h1', text: '1. Preference model' },
        { type: 'p', text: 'Choices are modelled as a binary logit. For a configuration described by the six varying features, the linear index comprises an intercept, waiting time expressed in weeks, family out-of-pocket cost expressed in units of twenty five dollars, and dummy variables for contact mode, provider type, parent involvement and number of check-in contacts.' },
        { type: 'p', text: 'Reference levels are telephone contact, a trained youth or mental health support worker, young person and provider agree what is shared, and no additional check-in contacts. Predicted take-up is the logistic transform of the linear index.' },
        { type: 'p', text: 'Youth and parent models are estimated separately on the same design. They are not constrained to share parameters, and differences between them therefore combine two independent sources of sampling variation.' },

        { type: 'h1', text: '2. Uncertainty' },
        { type: 'p', text: 'The standard error of the linear index is obtained as the quadratic form of the design vector against the estimated parameter covariance matrix. Intervals are constructed on the index scale at 1.96 standard errors and transformed, which keeps them within the unit interval and avoids symmetric intervals that would otherwise cross zero or one near the bounds.' },
        { type: 'p', text: 'Differences between two configurations use the contrast of their design vectors against the same covariance matrix. This is important: shared parameters cancel, so the variance of a difference is smaller than the sum of the two individual variances would imply. Where the absolute difference in the index does not exceed 1.96 standard errors of that contrast, the interface reports that the configurations cannot be reliably distinguished rather than ranking them.' },
        { type: 'p', text: 'Differences between the youth and parent models are treated as independent, so variances add.' },

        { type: 'h1', text: '3. Disaggregation and suppression' },
        { type: 'p', text: 'Subgroup estimates apply a group-specific shift to the intercept, waiting time, cost, contact mode and parent involvement parameters. The standard error is inflated by the square root of the ratio of total sample to subgroup sample, reflecting the reduced information available within the group.' },
        {
          type: 'bullets', items: [
            'An estimate is suppressed where the subgroup contains fewer than 120 respondents.',
            'An estimate is suppressed where the resulting interval spans more than 22 percentage points.',
            'Suppressed cells are labelled with the reason. They are not replaced with an imputed value and they are not omitted silently.',
            'Comparisons between groups are described only where the contrast exceeds 1.96 standard errors.'
          ]
        },

        { type: 'h1', text: '4. Costing method' },
        { type: 'p', text: 'Professional minutes per young person are the sum of first contact minutes, check-in minutes multiplied by the number of check-ins, and review minutes. Two optional additions apply: set-up and travel time varying by contact mode, and parent or carer contact time varying by involvement level. A non-contact loading is then applied for documentation, coordination and supervision.' },
        {
          type: 'table',
          head: ['Parameter', 'Value applied'],
          widths: [5570, 3500],
          numeric: [1],
          rows: [
            ['First contact', n0(s.firstMinutes) + ' minutes'],
            ['Each check-in contact', n0(s.checkMinutes) + ' minutes'],
            ['Review contact', n0(s.reviewMinutes) + ' minutes'],
            ['Non-contact loading', s.adminLoad + ' per cent'],
            ['Hourly rate', aud(c.res.hourlyRate) + (s.hourlyOverride > 0 ? ' (user specified)' : ' (standard rate for provider type)')],
            ['Non-labour cost per young person', aud(s.nonLabour)],
            ['Available hours per FTE each year', n0(s.fteHours)]
          ]
        },
        { type: 'p', text: 'Annual professional hours are the number of young people commencing multiplied by hours per young person. Full-time equivalent staff is annual hours divided by hours available per FTE each year. Annual cost is annual hours multiplied by the hourly rate, plus the per-person non-labour amount.' },
        {
          type: 'callout',
          title: 'Family out-of-pocket cost',
          text: 'Family cost enters the preference model, because it changes whether an offer is accepted. It is excluded from the cost of delivering the service, because it is a transfer from families rather than a resource the service consumes. Reporting the two together would double count.'
        },

        { type: 'h1', text: '5. Combining youth and parent responses' },
        { type: 'p', text: 'Three rules are available for converting the two predicted shares into a single take-up rate for costing: young people alone, the lower of the two, or the product of the two. The default is young people alone, because it makes the fewest assumptions about how agreement is reached within a family.' },
        { type: 'p', text: 'The product rule assumes independence between the young person\u2019s decision and the parent\u2019s decision. That assumption is unlikely to hold and will generally understate take-up. It is offered as a conservative bound rather than as a preferred specification. The rule in force is stated on every costing output.' },

        { type: 'h1', text: '6. Relationship between the national survey and the feasibility study' },
        { type: 'p', text: 'The national survey yields predicted uptake under described configurations. The feasibility study yields observed acceptance, commencement, engagement, fidelity, professional time, cost and safety events in a single setting with a small sample.' },
        {
          type: 'notice',
          title: 'The feasibility study does not recalibrate the national model',
          text: 'Updating national parameters from a small single-site sample would propagate that site\u2019s referral pathway, workforce mix and catchment into every other setting the model is applied to. The two sources are reported side by side. Agreement increases confidence in the prediction. Divergence identifies a question for investigation. Neither is treated as a correction to apply.'
        },

        { type: 'h1', text: '7. Known limitations' },
        {
          type: 'bullets', items: [
            'Stated preference measures intention under a described scenario. It systematically overstates take-up relative to observed behaviour, and the size of that gap is not estimated here.',
            'The binary logit specification assumes the linear index is additive across features. Interactions between features, for example between waiting time and contact mode, are not estimated.',
            'The model contains no clinical severity information. It cannot and does not indicate what level of care any young person requires.',
            'Later engagement stages apply fixed planning assumptions rather than estimated parameters, and are labelled as such wherever they appear.',
            'All figures currently derive from simulated data. Replacing the coefficient block with estimates from the national survey does not require any other change to the tool.'
          ]
        }
      ]
    };
  }

  /* ======================================================================
     5. Feasibility study site note
     ====================================================================== */
  function siteNote() {
    var c = context();
    var res = c.res;

    return {
      kicker: 'Feasibility study',
      title: 'Feasibility site profile: University of Newcastle Psychology Clinic',
      subtitle: 'Setting characteristics and how they constrain the configurations available for prospective testing',
      author: 'TAYA-STEPS',
      footer: 'TAYA-STEPS feasibility site profile',
      filename: 'TAYA-STEPS-feasibility-site-profile',
      meta: [
        { label: 'Prepared', value: today() },
        { label: 'Purpose', value: 'Site reference for the prospective feasibility study' },
        { label: 'Site', value: SITE.name },
        { label: 'Location', value: SITE.address },
        { label: 'Source', value: 'Publicly available clinic information, retrieved ' + SITE.retrieved }
      ],
      blocks: [
        { type: 'lead', text: 'The prospective feasibility study is planned at the University of Newcastle Psychology Clinic. The clinic\u2019s operating model constrains which configurations can realistically be tested, and those constraints are set out here so that planning figures are anchored to the setting rather than to an abstraction.' },

        { type: 'h1', text: '1. The setting' },
        { type: 'p', text: SITE.description },
        {
          type: 'table',
          head: ['Characteristic', 'Detail'],
          widths: [2900, 6170],
          rows: [
            ['Location', SITE.address],
            ['Opening hours', SITE.hours],
            ['Contact', SITE.phone + ', ' + SITE.email],
            ['Workforce', SITE.workforce],
            ['Supervision', SITE.supervision],
            ['Referral routes', SITE.referral],
            ['Session format', SITE.sessionFormat],
            ['Funding of client fees', SITE.funding]
          ]
        },

        { type: 'h1', text: '2. Why this site suits the study' },
        {
          type: 'bullets', items: [
            'The clinic already treats the presentations in scope, including generalised anxiety disorder, social phobia, specific phobias, and panic disorder with agoraphobia.',
            'Its existing group anxiety programme for children runs to age 12. Young people aged 12 to 15 sit immediately above that threshold, which is the gap this pathway addresses.',
            'The workforce is composed of provisionally and fully registered psychologists under close supervision by experienced clinical psychologists, which corresponds directly to two of the provider levels the preference model varies.',
            'Fees are low and published, at ' + SITE.feeRegular + ' for a standard individual session and ' + SITE.feeLow + ' for clients holding a health care card. This maps onto the lower family cost levels in the model and allows the cost lever to be examined at a realistic point.',
            'Clear published exclusion criteria mean that escalation and deflection pathways are already defined, which is a precondition for testing a low-intensity offer safely.'
          ]
        },

        { type: 'h1', text: '3. Constraints the site places on the design' },
        {
          type: 'table',
          head: ['Constraint', 'Consequence for the study'],
          widths: [3400, 5670],
          rows: [
            ['Clinic operates four days each week', 'Available appointment slots are limited. Short waiting time targets are harder to meet than in a five-day service, and the waiting time lever should be tested at achievable levels.'],
            ['Training clinic with supervised students', 'Provider type is largely fixed at provisional psychologist under supervision. Configurations specifying a trained support worker or a fully registered clinician cannot be tested here without additional arrangements.'],
            ['Published exclusions for risk of harm, active psychosis and current legal proceedings', 'Young people meeting these criteria are outside the low-intensity pathway. Deflection to appropriate services must be documented as part of the safety data.'],
            ['Services are not claimable through Medicare or private health insurance', 'Family out-of-pocket cost is the only cost families face, which makes the cost lever unusually clean to observe.'],
            ['Single site with a defined catchment', 'Observed results describe this setting. They are reported alongside national predictions and are not used to recalibrate them.']
          ]
        },

        { type: 'h1', text: '4. Planning figures for this site' },
        { type: 'p', text: 'The figures below apply the current tool settings. They should be revised once the clinic confirms its available intake and staffing for the study period.' },
        {
          type: 'table',
          head: ['Planning measure', 'Value'],
          widths: [5570, 3500],
          numeric: [1],
          rows: [
            ['Configuration under consideration', describePathway(c.pathway)],
            ['Predicted youth take-up', pct(c.pred.youth.p) + ' in 100'],
            ['Professional minutes per young person', n0(res.hoursEach * 60)],
            ['Professional hours for the planned intake', n0(res.annualHours)],
            ['Workforce required', n2(res.fte) + ' FTE'],
            ['Delivery cost for the planned intake', aud(res.annualCost)],
            ['Out-of-pocket cost per family', aud(res.familyCost)]
          ]
        },

        { type: 'h1', text: '5. What the feasibility study will record' },
        {
          type: 'bullets', items: [
            'Acceptance: how many young people offered the pathway agree to it.',
            'Commencement: how many attend a first contact after agreeing.',
            'Engagement: how many complete the planned sequence of contacts.',
            'Review: how many reach the scheduled review point.',
            'Fidelity: whether contacts were delivered as designed.',
            'Professional time: actual minutes per young person, including documentation and supervision.',
            'Cost: actual delivered cost per young person.',
            'Safety: adverse events, and every instance of deflection or escalation with its reason.'
          ]
        },
        {
          type: 'notice',
          title: 'Governance',
          text: 'The study requires human research ethics approval and site governance authorisation before any participant is approached. Consent arrangements for young people aged 12 to 15 and for their parents or carers must be settled with the ethics committee, including the circumstances in which a young person may consent independently. This document is a planning aid and does not constitute approval.'
        },

        {
          type: 'callout',
          title: 'Source',
          text: 'Site characteristics are drawn from publicly available clinic information at ' + SITE.url + ', retrieved ' + SITE.retrieved +
            '. Details should be confirmed directly with the clinic before the protocol is finalised, as fees, hours and programme availability change.'
        }
      ]
    };
  }

  /* ---------------- registry ---------------- */
  var REPORTS = [
    {
      id: 'executive', name: 'Executive summary',
      audience: 'Executives, funders, review panels',
      length: 'About 2 pages',
      description: 'A short account of what this configuration would achieve, what it would require, and what remains uncertain. Written to be read in full before a meeting.',
      build: executiveSummary
    },
    {
      id: 'service', name: 'Service planning report',
      audience: 'Service managers, clinical leads, planners',
      length: 'About 6 pages',
      description: 'The full planning record: uptake and what drives it, the resource requirement in detail, alternative configurations, the engagement pathway, stepped support and results by population group.',
      build: serviceReport
    },
    {
      id: 'policy', name: 'Policy brief',
      audience: 'Commissioners, policy officers, advisers',
      length: 'About 3 pages',
      description: 'The commissioning argument: how much uptake depends on design choices that sit within a commissioner\u2019s control, and what should follow from that.',
      build: policyBrief
    },
    {
      id: 'methods', name: 'Technical note',
      audience: 'Methodologists, peer reviewers, collaborators',
      length: 'About 4 pages',
      description: 'Model specification, construction of intervals and contrasts, suppression rules, the costing method, and why observed feasibility data does not recalibrate the national model.',
      build: methodsNote
    },
    {
      id: 'site', name: 'Feasibility site profile',
      audience: 'Study team, site governance, ethics committee',
      length: 'About 4 pages',
      description: 'The University of Newcastle Psychology Clinic as the prospective feasibility setting: what suits it to the study, what it constrains, and what will be recorded.',
      build: siteNote
    }
  ];

  global.TAYA_REPORTS = {
    list: REPORTS,
    byId: function (id) {
      for (var i = 0; i < REPORTS.length; i++) if (REPORTS[i].id === id) return REPORTS[i];
      return REPORTS[0];
    },
    context: context,
    describePathway: describePathway,
    today: today
  };
})(window);
