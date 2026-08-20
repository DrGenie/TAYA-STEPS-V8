/* ==========================================================================
   TAYA-STEPS reports panel.
   Renders the document model as an on-screen page, as a Word file and through
   the print dialogue as PDF. Also composes prompts for external assistants.
   ========================================================================== */
(function () {
  'use strict';

  var T = window.TAYA;
  var U = window.__TAYA_UI;
  var R = window.TAYA_REPORTS;
  var A = window.TAYA_ASSIST;
  var $ = U.$, $$ = U.$$, esc = U.esc, state = U.state;

  state.reportId = 'executive';
  state.taskId = 'explain';

  /* ---------------- document model to HTML ---------------- */
  function inline(text) {
    return esc(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }

  function renderTable(b) {
    var numeric = b.numeric || [];
    var html = '<div class="doc-table" tabindex="0"><table>';
    if (b.head) {
      html += '<thead><tr>' + b.head.map(function (h, i) {
        return '<th scope="col"' + (numeric.indexOf(i) >= 0 ? ' class="num"' : '') + '>' + inline(h) + '</th>';
      }).join('') + '</tr></thead>';
    }
    html += '<tbody>' + b.rows.map(function (row) {
      return '<tr>' + row.map(function (c, i) {
        var cls = numeric.indexOf(i) >= 0 ? ' class="num"' : '';
        return i === 0 && b.labelColumn !== false
          ? '<th scope="row"' + cls + '>' + inline(c) + '</th>'
          : '<td' + cls + '>' + inline(c) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
    return html;
  }

  function renderDocument(doc) {
    var html = '<article class="doc-page">';
    html += '<header class="doc-head">';
    if (doc.kicker) html += '<p class="doc-kicker">' + esc(doc.kicker) + '</p>';
    html += '<h1 class="doc-title">' + esc(doc.title) + '</h1>';
    if (doc.subtitle) html += '<p class="doc-subtitle">' + esc(doc.subtitle) + '</p>';
    if (doc.meta && doc.meta.length) {
      html += '<dl class="doc-meta">' + doc.meta.map(function (m) {
        return '<dt>' + esc(m.label) + '</dt><dd>' + esc(m.value) + '</dd>';
      }).join('') + '</dl>';
    }
    html += '</header>';

    doc.blocks.forEach(function (b) {
      if (!b) return;
      switch (b.type) {
        case 'h1': html += '<h2 class="doc-h1">' + inline(b.text) + '</h2>'; break;
        case 'h2': html += '<h3 class="doc-h2">' + inline(b.text) + '</h3>'; break;
        case 'h3': html += '<h4 class="doc-h3">' + inline(b.text) + '</h4>'; break;
        case 'p': html += '<p>' + inline(b.text) + '</p>'; break;
        case 'lead': html += '<p class="doc-lead">' + inline(b.text) + '</p>'; break;
        case 'caption': html += '<p class="doc-caption">' + inline(b.text) + '</p>'; break;
        case 'bullets': html += '<ul>' + b.items.map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</ul>'; break;
        case 'numbers': html += '<ol>' + b.items.map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</ol>'; break;
        case 'callout':
          html += '<aside class="doc-callout">' + (b.title ? '<p class="doc-callout__title">' + inline(b.title) + '</p>' : '') +
            '<p>' + inline(b.text) + '</p></aside>';
          break;
        case 'notice':
          html += '<aside class="doc-notice">' + (b.title ? '<p class="doc-callout__title">' + inline(b.title) + '</p>' : '') +
            '<p>' + inline(b.text) + '</p></aside>';
          break;
        case 'table': html += renderTable(b); break;
        case 'rule': html += '<hr class="doc-rule">'; break;
        case 'pagebreak': html += '<div class="doc-break" aria-hidden="true"></div>'; break;
      }
    });

    html += '<footer class="doc-foot"><p>' + esc(doc.footer || doc.title) + '. Prepared ' + esc(R.today()) +
      '. Figures generated from simulated data by the TAYA-STEPS prototype and are not research findings.</p></footer>';
    return html + '</article>';
  }

  /* ---------------- plain text version ---------------- */
  function documentToText(doc) {
    var out = [];
    if (doc.kicker) out.push(doc.kicker.toUpperCase());
    out.push(doc.title);
    if (doc.subtitle) out.push(doc.subtitle);
    out.push('');
    (doc.meta || []).forEach(function (m) { out.push(m.label + ': ' + m.value); });
    out.push('');
    function clean(s) { return String(s).replace(/\*\*/g, ''); }
    doc.blocks.forEach(function (b) {
      if (!b) return;
      if (b.type === 'h1') { out.push(''); out.push(clean(b.text).toUpperCase()); out.push(''); }
      else if (b.type === 'h2' || b.type === 'h3') { out.push(''); out.push(clean(b.text)); out.push(''); }
      else if (b.type === 'p' || b.type === 'lead' || b.type === 'caption') { out.push(clean(b.text)); out.push(''); }
      else if (b.type === 'bullets') { b.items.forEach(function (i) { out.push('- ' + clean(i)); }); out.push(''); }
      else if (b.type === 'numbers') { b.items.forEach(function (i, n) { out.push((n + 1) + '. ' + clean(i)); }); out.push(''); }
      else if (b.type === 'callout' || b.type === 'notice') {
        if (b.title) out.push(clean(b.title).toUpperCase());
        out.push(clean(b.text)); out.push('');
      } else if (b.type === 'table') {
        if (b.head) out.push(b.head.map(clean).join(' | '));
        b.rows.forEach(function (r) { out.push(r.map(clean).join(' | ')); });
        out.push('');
      }
    });
    return out.join('\n');
  }

  /* ---------------- panel ---------------- */
  function renderReports() {
    var chooser = $('#reportChooser');
    chooser.innerHTML = R.list.map(function (r) {
      var on = state.reportId === r.id;
      return '<button type="button" class="option" data-report="' + r.id + '" aria-pressed="' + on + '">' +
        '<span class="option__label">' + esc(r.name) + '</span>' +
        '<span class="option__desc">' + esc(r.description) + '</span>' +
        '<span class="option__meta">' + esc(r.audience) + '. ' + esc(r.length) + '.</span>' +
        '</button>';
    }).join('');

    $$('[data-report]', chooser).forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.reportId = btn.dataset.report;
        renderReports();
        var preview = $('#reportPreviewWrap');
        window.scrollTo({ top: preview.offsetTop - 90, behavior: 'smooth' });
      });
    });

    buildPreview();
    renderAssistant();
  }

  function currentDoc() {
    return R.byId(state.reportId).build();
  }

  function buildPreview() {
    var def = R.byId(state.reportId);
    var doc = currentDoc();

    $('#reportActions').innerHTML =
      '<div class="btn-row">' +
      '<button type="button" class="btn" id="btnDocx">Download as Word document</button>' +
      '<button type="button" class="btn btn--secondary" id="btnPdf">Save as PDF</button>' +
      '<button type="button" class="btn btn--secondary" id="btnCopyDoc">Copy as plain text</button>' +
      '</div>' +
      '<p class="mini-note" style="margin-top:.75rem">The Word file opens in Word, Pages or Google Docs and can be edited. ' +
      'Save as PDF uses your browser print dialogue: choose <strong>Save as PDF</strong> as the destination.</p>';

    $('#reportPreview').innerHTML = renderDocument(doc);
    $('#reportPreviewTitle').textContent = def.name + ' preview';

    $('#btnDocx').addEventListener('click', function () {
      try {
        var blob = window.DocxWriter.build(doc);
        window.DocxWriter.download(blob, doc.filename + '-' + stamp() + '.docx');
        U.toast('Word document downloaded', doc.filename + '-' + stamp() + '.docx is in your downloads folder.');
      } catch (e) {
        U.toast('Could not create the file', 'Your browser blocked the download. Try the plain text option instead.');
      }
    });

    $('#btnPdf').addEventListener('click', function () {
      printDocument(doc);
    });

    $('#btnCopyDoc').addEventListener('click', function () {
      A.copy(documentToText(doc)).then(function () {
        U.toast('Copied', 'The full report is on your clipboard as plain text.');
      }, function () {
        U.toast('Could not copy', 'Your browser blocked clipboard access.');
      });
    });
  }

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  }

  /** Renders the document alone into a print container, then opens the dialogue. */
  function printDocument(doc) {
    var host = $('#printHost');
    host.innerHTML = renderDocument(doc);
    document.body.classList.add('printing-doc');
    var prevTitle = document.title;
    document.title = doc.filename;

    function cleanup() {
      document.body.classList.remove('printing-doc');
      document.title = prevTitle;
      host.innerHTML = '';
      window.removeEventListener('afterprint', cleanup);
    }
    window.addEventListener('afterprint', cleanup);
    setTimeout(function () {
      window.print();
      setTimeout(cleanup, 1500);
    }, 120);
  }

  /* ---------------- assistant ---------------- */
  function renderAssistant() {
    var host = $('#assistantArea');

    host.innerHTML =
      '<h2>Take this further with an assistant</h2>' +
      '<p class="measure">The tool can write a prompt containing your settings and results, then open it in an assistant. ' +
      'Choose what you want written, choose an assistant, and the prompt arrives ready to send.</p>' +

      '<h3>1. What do you want written?</h3>' +
      '<div class="options options--2" role="group" aria-label="Choose what you want written">' +
      A.tasks.map(function (t) {
        return '<button type="button" class="option" data-task="' + t.id + '" aria-pressed="' + (state.taskId === t.id) + '">' +
          '<span class="option__label">' + esc(t.name) + '</span>' +
          '<span class="option__desc">' + esc(t.blurb) + '</span></button>';
      }).join('') +
      '</div>' +

      '<h3>2. Which assistant?</h3>' +
      '<div class="assistant-row">' +
      A.assistants.map(function (a) {
        return '<button type="button" class="assistant-btn" data-assist="' + a.id + '">' +
          '<span class="assistant-btn__name">' + esc(a.name) + '</span>' +
          '<span class="assistant-btn__vendor">' + esc(a.vendor) + '</span>' +
          '<span class="assistant-btn__how">' + (a.direct ? 'Prompt is filled in for you' : 'Paste the prompt when it opens') + '</span>' +
          '</button>';
      }).join('') +
      '</div>' +
      '<p class="mini-note">Each opens in a new tab. The prompt is copied to your clipboard either way, so you can paste it if anything is missed. ' +
      'You will need to be signed in to the assistant you choose. Nothing is sent anywhere until you press enter in that tab.</p>' +

      '<div class="alert alert--warning" style="margin-top:1.25rem">' +
      '<span class="alert__title">Before you send anything to an assistant</span>' +
      '<p>The prompt contains your service settings and the tool output. It contains no information about any individual. ' +
      'Check your organisation\u2019s rules on using external assistants with work material, and do not add identifiable details. ' +
      'The prompt tells the assistant that the figures are simulated, but you should check any text it produces before using it.</p>' +
      '</div>' +

      U.disclosure('promptBox', 'Show the exact prompt that will be sent',
        '<p class="mini-note">This is the full text. Nothing is hidden from you.</p>' +
        '<textarea id="promptText" class="prompt-text" rows="18" readonly aria-label="The prompt that will be sent"></textarea>' +
        '<div class="btn-row" style="margin-top:.75rem">' +
        '<button type="button" class="btn btn--secondary btn--small" id="btnCopyPrompt">Copy the prompt</button>' +
        '</div>');

    $$('[data-task]', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.taskId = btn.dataset.task;
        renderAssistant();
      });
    });

    $$('[data-assist]', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        A.send(btn.dataset.assist, state.taskId);
      });
    });

    U.bindDisclosures(host);
    $('#promptText').value = A.compose(state.taskId);
    $('#btnCopyPrompt').addEventListener('click', function () {
      A.copy($('#promptText').value).then(function () {
        U.toast('Copied', 'The prompt is on your clipboard.');
      }, function () {
        $('#promptText').select();
        U.toast('Select and copy', 'The prompt is selected. Use your keyboard to copy it.');
      });
    });
  }

  U.panels.reports = renderReports;
  U.renderDocument = renderDocument;
  U.documentToText = documentToText;
})();
