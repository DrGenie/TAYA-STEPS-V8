# Changelog

## 8.0.0

TAYA-STEPS becomes a two-level decision-support platform. The service planning tool is unchanged in
purpose. A new individual-facing component, the Personalised Support Navigator, is added alongside it
and shares the same set of service features.

### The Personalised Support Navigator

New page, `navigator.html`, implementing twelve steps in a fixed order.

- **Clinical suitability gate first.** Four statements a practitioner must confirm before anything
  else happens. The tool receives eligibility only, never clinical detail, and cannot be advanced
  until all four are confirmed. This places the clinical decision outside the preference model
  entirely.
- **Service feasibility second.** The service records which levels it can currently deliver. Nothing
  outside that set is scored or offered. Where fewer than three arrangements can be assembled the
  tool declines to continue and says why.
- **Adaptive elicitation third.** Four to six choice tasks, each selected for expected reduction in
  posterior entropy rather than drawn from a fixed sequence. Elicitation covers the full attribute
  space; availability is applied at scoring.
- **Individual posterior profile.** Latent class probabilities are computed and retained but never
  shown. The profile is translated into plain sentences, and only attributes the answers actually
  support are listed.
- **Scoring restricted to feasible configurations.** Posterior-weighted part-worths across all
  classes, with a softmax across the feasible set. The resulting share is retained for research and
  never displayed, because a percentage match implies precision the method does not have.
- **Three distinct options,** guaranteed to differ on at least two features, labelled best fit,
  another good fit and also available, each with reasons it fits and what to consider.
- **What-if screen.** Change one feature and see how the ranking moves, with what changed named
  explicitly.
- **Independent parent or carer module.** Answered separately, with the reason for separation stated.
- **Concordance screen.** The two profiles side by side, banded by importance, with agreements and
  points for discussion identified. The two are never averaged.
- **Shared decision screen.** Each side's ranking of the same options, a practitioner summary with a
  generated discussion prompt, and fields recording the agreed arrangement and the reason.
- **Support plan.** A document the young person keeps, downloadable as Word or PDF.
- **Implementation data.** Task counts, elicitation time, stop reason, feasible arrangement count,
  whether two or more options were produced, whether the first-ranked was available, whether a
  decision and reason were recorded, and what-if usage.

### Preference model

- New latent class model with realistic attributes and concrete levels: time until the first session,
  how sessions happen, who you work with, seeing the same person, parent or carer involvement, how
  often and for how long, support between sessions, and cost to the family. 49,152 configurations in
  the full space.
- Four youth classes and three parent classes, with distinct trade-off patterns. Classes are not
  given interpretive names anywhere in the interface, because naming them would assert something
  Study 2 has not yet established.
- Cost levels span the University of Newcastle Psychology Clinic's published fees, so the cost lever
  can be examined at realistic points.

### Validation

- Recovery accuracy tested against known classes with simulated respondents answering under logit
  error, 600 per condition. At six maximum tasks the algorithm identifies the correct class 74 per
  cent of the time and selects the same top configuration as the true class 78 per cent of the time,
  using 4.83 tasks on average.
- Raising the ceiling to eight tasks changes nothing, because the stopping rule binds first.
- Restricting elicitation to currently available levels was tested and performed worse, at 61 per
  cent against 71 per cent class accuracy at five tasks. Full-range elicitation was adopted.
- Results and their limits are documented in the About section and the README.

### Service planning tool

- Home page now opens with the two-level architecture, the twelve-step sequence and an explicit
  statement of what the preference model is not used for.
- New technical section covering the personalisation method and the recovery accuracy results.
- Navigator reachable from the header and from the home page.

### Accessibility

- Zero axe-core WCAG 2.2 AA violations across all twelve Navigator steps and every service tool
  section. No horizontal scroll at 320 pixels.
- Progress is exposed as a progress bar with an accessible name. Focus moves to the step heading on
  each transition.

## 7.0.0

### Reports

- New Reports section producing five documents, each written for a different reader: executive
  summary, service planning report, policy brief, technical note and feasibility site profile.
- Every report carries the current configuration and costing assumptions into its text, tables and
  narrative, so it describes the user's service rather than a generic one.
- Word export writes a valid Office Open XML package in the browser with no external library.
  Output has a title block, styled headings, real bulleted and numbered lists, bordered tables with
  header repeat, callout panels and a page-numbered footer.
- PDF export uses the browser print dialogue against a dedicated print stylesheet with A4 page
  setup, page-break control on headings, tables and lists, and colour retention for table headers.
- Plain text export copies the whole report to the clipboard.
- On-screen preview renders each report as a page, so the user sees the document before exporting.

### Assistant hand-off

- New assistant section composing a self-contained prompt carrying the configuration, predicted
  uptake, resource requirement, engagement pathway and constraints on interpretation.
- Seven tasks: explain the results, draft a policy brief, draft a business case section, challenge
  the assumptions, prepare talking points, draft an implementation plan, examine equity implications.
- Five assistants: ChatGPT, Claude, Microsoft Copilot, Google Gemini and Perplexity. The prompt is
  filled in where the assistant supports it, and placed on the clipboard in every case.
- The full prompt is shown before sending. The prompt states that figures are simulated and
  instructs the assistant not to present them as findings.
- A warning asks the user to check organisational rules on external assistants before using them.

### Feasibility study site

- New site page for the University of Newcastle Psychology Clinic, recording location, hours,
  workforce, supervision, referral routes and published fees.
- Records what suits the site to this study, including that its existing group anxiety programme
  runs to age 12, leaving ages 12 to 15 as the gap this pathway addresses.
- Records what the site constrains: four operating days, a fixed provider type, published exclusion
  criteria, and the absence of Medicare or private insurance claiming.
- A Load the clinic settings button applies configuration and costing values matched to the site.
- Governance note stating that ethics approval and site authorisation precede any participant
  contact.

### Navigation and structure

- Reduced the top-level navigation from eight items to eight with clearer grouping. Fairness check
  and Family view merged into Equity and families with sub-navigation. About gained sub-navigation
  covering How to use, Where the numbers come from, The feasibility study, and Method and glossary.
- The How to use this tool button in the header now opens the How to use section. Previously it
  returned to the home page, which was not what the label promised.
- New How to use section with a five step route through the tool and eight common questions.
- Terminology unified on "configuration" throughout, replacing mixed use of "set-up".

### Presentation and content

- Removed the footer line referring to the design system.
- Rewrote the home page around the problem the tool addresses rather than a feature list.
- Reworded engagement stage prose so stage names read as noun phrases in running text.
- Corrected sentence casing where configuration level names appeared mid-sentence.
- Right-aligned numeric column headers in Word tables to match their columns.
- Removed manual page breaks from the service planning report, which produced near-empty pages when
  content length varied. Headings now carry keep-with-next and Word flows the document.

### Accessibility

- Scrollable table regions are now keyboard focusable, resolving the one violation that appeared at
  320 pixels.
- Zero axe-core WCAG 2.2 AA violations across all sections, all sub-sections and interactive states.

## 6.0.0

Full redesign for lay users. The tool is now presented as support for service design and
implementation, rather than as the support itself.

### Structure

- Replaced the six-step wizard with eight named sections reachable at any time: Start here,
  Explore options, Compare pathways, Plan a service, Follow-through, Fairness check, Family view,
  About the numbers.
- Each section ends with a "What next" block naming the two most useful next actions.
- Landing page now states in plain words what the tool is, what it is not, and what each section
  answers.

### Explore options

- Six service features are now collapsed one-line rows showing the current answer, opened one at a
  time with a **Change** button. Choosing an option closes the row.
- Added a sticky live bar showing youth take-up, parent endorsement, staff needed and annual cost,
  with the movement since the last change.
- Added "Why is this result higher or lower?" written as sentences about choices, not coefficients.
- Added "What could I change?" listing single changes ranked by gain, each with its staff-time and
  cost consequence and a one-click apply.
- Youth and parent results are shown as separate cards with a hundred-square graphic, a prediction
  interval, and the difference between the two groups stated with its own range.

### Compare pathways

- Six named shortlists, each describing the goal it serves and its trade-off. No pathway is labelled
  best.
- Each shortlist entry now reports whether it can be reliably told apart from the current set-up.
- Capacity filtering across all 4,096 configurations by waiting time, workforce, budget, minimum
  take-up and family cost.
- When nothing fits, the tool now names which single limit to relax and how many options that opens.

### Plan a service

- Costing inputs grouped into three labelled steps, all pre-filled with starting values.
- Outputs: young people who would start, professional hours, full-time equivalent staff, annual
  cost, plus a breakdown of how the time per young person is built up.
- Capacity verdict states plainly whether the plan fits the workforce and budget entered.
- Added a gain-for-resources table showing cost per additional young person reached.
- Stepped-support comparison added, behind an explicit statement that escalation is a clinical
  judgement and not a preference-model output.
- Family out-of-pocket cost is reported separately and never counted as service cost.

### Follow-through

- Six-stage engagement pathway: eligible, offered, accepted, commenced, engaged, reviewed.
- Toggle between predicted numbers and observed numbers entered by the user.
- Largest single loss highlighted in the chart and named in words, with the three largest losses
  ranked and matched to what to investigate.

### Fairness check

- Subgroup results by remoteness, financial strain, gender, language at home, First Nations status
  and previous contact with support.
- Estimates suppressed when the subgroup has fewer than 120 respondents or the interval spans more
  than 22 percentage points, with the reason stated.
- Differences between reported groups are only described when they are statistically reliable.

### Family view

- New section showing where young people and parents pull in the same or different directions on
  each feature, with a conversation prompt for each.
- Marked as a planned future view. It makes no decisions and describes no individual.

### About the numbers

- Study 2 predictions and Study 3 observed outcomes presented side by side and never merged.
- States why a small feasibility sample does not recalibrate the national model.
- Technical detail on the model and on the costing method placed behind disclosure buttons.
- Plain-English glossary added.

### Presentation

- Rebuilt on the Australian Government Health Design System: published HDS colour tokens, GOLD
  system font stack and font grid, pillar strip, navy navigation, bands, cards, callouts, page
  alerts, buttons, tables and footer.
- Split the single 75 KB HTML file into `index.html` plus a stylesheet and five scripts.

### Accessibility

- Zero axe-core WCAG 2.2 AA violations across all eight sections and in interactive states.
- No horizontal scroll at 320 pixels.
- Navigation now uses `aria-current` on a plain list, replacing an incorrectly nested tablist.
- Every chart has an equivalent data table.
- `prefers-reduced-motion` respected.

## 5.0.0

Previous prototype: single-file six-step wizard with separate results, compare and about screens.
