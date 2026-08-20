/* ==========================================================================
   Assistant hand-off.
   Composes a self-contained prompt carrying the current settings and results,
   then opens it in the chosen assistant. Where the assistant accepts a query
   in the address, the prompt is passed directly. Otherwise the prompt is
   placed on the clipboard and the user pastes it.
   ========================================================================== */
(function (global) {
  'use strict';

  var T = global.TAYA;
  var U = global.__TAYA_UI;
  var R = global.TAYA_REPORTS;

  function pct(x) { return Math.round(x * 100); }
  function n0(x) { return Number(x).toLocaleString('en-AU', { maximumFractionDigits: 0 }); }
  function n2(x) { return Number(x).toLocaleString('en-AU', { maximumFractionDigits: 2, minimumFractionDigits: 2 }); }
  function aud(x) { return Number(x).toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }); }

  /* ---------------- the shared factual block ---------------- */
  function facts() {
    var c = R.context();
    var s = c.state.service;
    var res = c.res;
    var lines = [];

    lines.push('CONTEXT');
    lines.push('I am planning an early anxiety support pathway for young people aged 12 to 15. I used a tool called TAYA-STEPS to model one configuration of that pathway. The figures below are the tool output.');
    lines.push('');
    lines.push('IMPORTANT: these figures come from a prototype running on simulated data. The underlying national survey has not been conducted. Treat them as illustrative structure, not as evidence. Do not present them as research findings and do not add citations to support them.');
    lines.push('');

    lines.push('SERVICE CONFIGURATION');
    T.ATTRIBUTES.forEach(function (a) {
      lines.push('- ' + a.short + ': ' + T.levelLabel(a.key, c.pathway[a.key]));
    });
    lines.push('');

    lines.push('PREDICTED UPTAKE');
    lines.push('- Young people who would take up this offer: ' + pct(c.pred.youth.p) + ' in 100 (range ' + pct(c.pred.youth.lo) + ' to ' + pct(c.pred.youth.hi) + ')');
    lines.push('- Parents and carers who would endorse it: ' + pct(c.pred.parent.p) + ' in 100 (range ' + pct(c.pred.parent.lo) + ' to ' + pct(c.pred.parent.hi) + ')');
    lines.push('- Difference between the two groups: ' + Math.abs(Math.round((c.pred.youth.p - c.pred.parent.p) * 100)) + ' in 100, ' +
      (c.pred.gapReliable ? 'which exceeds sampling variation' : 'which is within sampling variation and should be treated as no reliable difference'));
    lines.push('');

    lines.push('RESOURCE REQUIREMENT');
    lines.push('- Eligible population each year: ' + n0(s.eligible));
    lines.push('- Young people commencing each year: ' + n0(res.starters));
    lines.push('- Professional minutes per young person: ' + n0(res.hoursEach * 60));
    lines.push('- Professional hours each year: ' + n0(res.annualHours));
    lines.push('- Workforce required: ' + n2(res.fte) + ' full-time equivalent, against ' + n2(s.availableFte) + ' available');
    lines.push('- Cost to deliver each year: ' + aud(res.annualCost) + ', against a budget of ' + aud(s.budget));
    lines.push('- Cost per young person: ' + aud(res.costEach));
    lines.push('- Out-of-pocket cost per family: ' + aud(res.familyCost) + ' (a transfer from families, not a service cost)');
    lines.push('');

    var biggest = c.funnel.biggest;
    if (biggest && biggest.dropN > 0) {
      lines.push('ENGAGEMENT PATHWAY');
      c.funnel.stages.forEach(function (st) {
        lines.push('- ' + st.label + ': ' + n0(st.n) + (st.fromPrev ? ' (' + n0(st.dropN) + ' lost since the previous stage)' : ''));
      });
      lines.push('- Largest single loss: between ' + biggest.fromPrevShort + ' and ' + biggest.short + ', about ' + n0(biggest.dropN) + ' young people');
      lines.push('');
    }

    var top = c.improve.filter(function (x) { return x.mainChange > 0.004; }).slice(0, 3);
    if (top.length) {
      lines.push('SINGLE CHANGES THAT WOULD RAISE UPTAKE');
      top.forEach(function (g) {
        lines.push('- ' + g.attribute + ' from ' + g.from + ' to ' + g.to + ': youth uptake ' +
          (g.youthChange >= 0 ? '+' : '') + Math.round(g.youthChange * 100) + ' in 100, annual cost ' +
          (g.costChange >= 0 ? '+' : '-') + aud(Math.abs(g.costChange)) + ', workforce ' +
          (g.fteChange >= 0 ? '+' : '-') + n2(Math.abs(g.fteChange)) + ' FTE');
      });
      lines.push('');
    }

    lines.push('CONSTRAINTS ON INTERPRETATION');
    lines.push('- Predicted uptake describes what people say they would choose. It is not clinical benefit and not observed behaviour.');
    lines.push('- Whether a young person needs more than low-intensity support is a clinical judgement made after assessment. It is not modelled here.');
    lines.push('- Where estimates have overlapping ranges, the correct statement is that configurations cannot be reliably distinguished, not that one is better.');
    lines.push('- Family out-of-pocket cost affects uptake but is never counted as a cost of running the service.');

    return lines.join('\n');
  }

  /* ---------------- tasks ---------------- */
  var TASKS = [
    {
      id: 'explain',
      name: 'Explain these results in plain English',
      blurb: 'Produces an explanation a non-technical colleague can follow, with the trade-offs made explicit.',
      instruction:
        'TASK\n' +
        'Explain these results to someone with no background in health economics, preference research or workforce planning.\n\n' +
        'Requirements:\n' +
        '1. Open with what this configuration would achieve and what it would cost, in two sentences.\n' +
        '2. Explain what is driving the uptake figure, referring to the configuration settings rather than to statistics.\n' +
        '3. State the main trade-off the service faces, in concrete terms.\n' +
        '4. State plainly what these figures cannot tell anyone.\n' +
        '5. Use short paragraphs. Avoid jargon. Do not use bullet points for more than one section. Do not use em dashes.\n' +
        '6. Do not invent any figure that is not given above.'
    },
    {
      id: 'brief',
      name: 'Draft a policy brief',
      blurb: 'Produces a commissioning-facing brief with a problem statement, findings and recommendations.',
      instruction:
        'TASK\n' +
        'Draft a policy brief of about 800 words for commissioners and policy officers in an Australian health context.\n\n' +
        'Structure:\n' +
        '1. Problem statement: why uptake and follow-through matter for early anxiety support at ages 12 to 15.\n' +
        '2. What the analysis shows, using only the figures given above.\n' +
        '3. Three to five recommendations that follow from those figures, each one actionable by a commissioner.\n' +
        '4. What would strengthen the evidence base.\n' +
        '5. A short paragraph on how to read the figures, including their prototype status.\n\n' +
        'Style: formal, plain, Australian English. No em dashes. No promotional language. Do not cite sources, because the figures are simulated.'
    },
    {
      id: 'business',
      name: 'Draft a business case section',
      blurb: 'Produces the investment logic and resourcing sections of a business case.',
      instruction:
        'TASK\n' +
        'Draft the investment logic and resourcing sections of a business case for funding this pathway.\n\n' +
        'Cover:\n' +
        '1. The problem the investment addresses and who it affects.\n' +
        '2. What is proposed, described operationally.\n' +
        '3. The resource requirement, using the figures above, with the assumptions stated.\n' +
        '4. What the service would get for the money, expressed as young people reached rather than as abstract benefit.\n' +
        '5. Key risks and how each would be managed, including the risk that stated preference overstates actual uptake.\n' +
        '6. What would need to be true for the case to hold.\n\n' +
        'Style: formal, plain, Australian English. No em dashes. Be explicit about uncertainty rather than confident.'
    },
    {
      id: 'critique',
      name: 'Challenge the assumptions',
      blurb: 'Produces a critical review of the analysis, written as a sceptical reviewer would.',
      instruction:
        'TASK\n' +
        'Review this analysis as a sceptical peer reviewer or funding panel member would.\n\n' +
        'Address:\n' +
        '1. Which assumptions carry the most weight in the conclusions, and what happens if each is wrong.\n' +
        '2. Where stated preference is likely to diverge from observed behaviour, and in which direction.\n' +
        '3. Whether the costing omits anything material.\n' +
        '4. What the analysis claims that it cannot support.\n' +
        '5. The three questions you would ask the authors before accepting the numbers.\n\n' +
        'Be direct and specific. Do not soften the critique. No em dashes.'
    },
    {
      id: 'stakeholder',
      name: 'Prepare talking points',
      blurb: 'Produces talking points for a meeting, with likely questions and answers.',
      instruction:
        'TASK\n' +
        'Prepare talking points for a 20 minute meeting with clinical and executive stakeholders.\n\n' +
        'Produce:\n' +
        '1. A one sentence opening that states what is being proposed and what it would take.\n' +
        '2. Four talking points, each one sentence, each carrying a specific figure.\n' +
        '3. The five questions most likely to be asked, with a short honest answer to each, including where the answer is that we do not know.\n' +
        '4. One sentence to close, stating what decision is being sought.\n\n' +
        'Style: spoken register, plain, Australian English. No em dashes. Do not overclaim.'
    },
    {
      id: 'implementation',
      name: 'Draft an implementation plan',
      blurb: 'Produces a staged plan covering workforce, referral, data and safety.',
      instruction:
        'TASK\n' +
        'Draft a staged implementation plan for delivering this configuration in a single service.\n\n' +
        'Cover:\n' +
        '1. What must be in place before the first young person is offered the pathway, including safety and escalation routes.\n' +
        '2. Workforce: who delivers it, what supervision is required, and how the hours above translate into a roster.\n' +
        '3. Referral and identification: how young people reach the pathway.\n' +
        '4. Data: what must be recorded at each stage of the engagement pathway, and by whom.\n' +
        '5. Review points and what would trigger a change to the configuration.\n\n' +
        'Be operational and specific. State where a decision is required rather than assuming one. No em dashes.'
    },
    {
      id: 'equity',
      name: 'Examine the equity implications',
      blurb: 'Produces an analysis of who this configuration works less well for, and what to do about it.',
      instruction:
        'TASK\n' +
        'Analyse the equity implications of this configuration.\n\n' +
        'Address:\n' +
        '1. Which groups of young people are likely to face the greatest barriers under this configuration, and why, reasoning from the settings above.\n' +
        '2. How out-of-pocket cost and waiting time interact with financial strain and with distance from services.\n' +
        '3. What adapting the configuration for a particular group would involve, as distinct from changing it for everyone.\n' +
        '4. What should be monitored, and the risk of reporting subgroup estimates that are too uncertain to be reliable.\n\n' +
        'Reason from the configuration and from general knowledge of access barriers in Australia. Do not invent subgroup figures. No em dashes.'
    }
  ];

  /* ---------------- assistants ---------------- */
  var ASSISTANTS = [
    {
      id: 'chatgpt', name: 'ChatGPT', vendor: 'OpenAI',
      build: function (prompt) { return 'https://chatgpt.com/?q=' + encodeURIComponent(prompt); },
      direct: true, limit: 6000
    },
    {
      id: 'claude', name: 'Claude', vendor: 'Anthropic',
      build: function (prompt) { return 'https://claude.ai/new?q=' + encodeURIComponent(prompt); },
      direct: true, limit: 6000
    },
    {
      id: 'copilot', name: 'Microsoft Copilot', vendor: 'Microsoft',
      build: function (prompt) { return 'https://copilot.microsoft.com/?q=' + encodeURIComponent(prompt); },
      direct: true, limit: 4000
    },
    {
      id: 'gemini', name: 'Google Gemini', vendor: 'Google',
      build: function () { return 'https://gemini.google.com/app'; },
      direct: false, limit: 0
    },
    {
      id: 'perplexity', name: 'Perplexity', vendor: 'Perplexity',
      build: function (prompt) { return 'https://www.perplexity.ai/search?q=' + encodeURIComponent(prompt); },
      direct: true, limit: 4000
    }
  ];

  function compose(taskId) {
    var task = TASKS.filter(function (t) { return t.id === taskId; })[0] || TASKS[0];
    return task.instruction + '\n\n' + facts();
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return Promise.reject(new Error('clipboard unavailable'));
  }

  /**
   * Opens the assistant. The prompt goes on the clipboard first so it is
   * available whichever route the assistant takes.
   */
  function send(assistantId, taskId) {
    var a = ASSISTANTS.filter(function (x) { return x.id === assistantId; })[0];
    var prompt = compose(taskId);
    var url = a.build(prompt);
    var tooLong = a.direct && url.length > a.limit;

    function open(finalUrl, message, detail) {
      var w = global.open(finalUrl, '_blank', 'noopener');
      if (!w) {
        U.toast('Pop-up blocked', 'Allow pop-ups for this page, or copy the prompt and open ' + a.name + ' yourself.');
        return;
      }
      U.toast(message, detail);
    }

    copy(prompt).then(function () {
      if (a.direct && !tooLong) {
        open(url, 'Opening ' + a.name, 'The prompt has been placed in the message box. Press enter to send it. It is also on your clipboard.');
      } else {
        open(a.build(''), 'Opening ' + a.name, 'The prompt is on your clipboard. Paste it into the message box and press enter.');
      }
    }, function () {
      if (a.direct && !tooLong) {
        open(url, 'Opening ' + a.name, 'The prompt has been placed in the message box. Press enter to send it.');
      } else {
        open(a.build(''), 'Opening ' + a.name, 'Copy the prompt from the box below, then paste it into ' + a.name + '.');
      }
    });
  }

  global.TAYA_ASSIST = {
    tasks: TASKS,
    assistants: ASSISTANTS,
    compose: compose,
    facts: facts,
    send: send,
    copy: copy
  };
})(window);
