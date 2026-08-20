# TAYA-STEPS v8.0

A browser-based tool that supports **service design and implementation planning** for early anxiety
support for young people aged 12 to 15. It is not a treatment, and it makes no clinical
recommendations.

The tool answers three questions on one screen:

1. how many young people would take up a given service configuration,
2. how many parents and carers would endorse it,
3. how much professional time and money it would require.

It then produces the documents needed to take that analysis to a manager, a commissioner or a
funding panel.

---

## Status of the figures

Every model coefficient in `assets/js/model-data.js` is simulated. The national preference survey
has not been conducted. These figures demonstrate what the tool reports and how outputs are
structured. They are not research findings and must not be used to make service or funding
decisions. The prototype notice appears in the header, below the navigation, on every report and in
the footer.

**To load real estimates:** replace the `models.youth` and `models.parent` blocks in
`assets/js/model-data.js` (`terms`, `beta`, `se`, `covariance`, `n`) and update `meta.status`.
Provided the term names are unchanged, no other file needs editing.

---

## Two levels

TAYA-STEPS works at the level of the service and at the level of the individual young person. Both
levels share one preference model and one set of service features, so what a service decides it can
offer is exactly what an individual can be offered.

| Level | Page | For | Purpose |
|---|---|---|---|
| Service | `index.html` | Managers, clinical leads, commissioners | What a configuration achieves across a caseload, what it costs, where people are lost |
| Individual | `navigator.html` | One young person and their parent or carer, with a practitioner | Which of the arrangements the service can currently provide best matches what matters to each of them |

---

## The Personalised Support Navigator

### What it does not do

It does not diagnose anxiety, and it does not determine whether a young person needs a higher level
of care. Both are clinical judgements made before the Navigator opens. The preference model is never
used to select a treatment. It identifies the most preference-concordant way of delivering support
that has already been judged clinically appropriate, from among the arrangements the service can
actually provide.

### Sequence

The order is deliberate and load-bearing.

1. **Clinical suitability gate.** A practitioner confirms that assessment is complete, that the young
   person is suitable for the early support pathway, that risk has been reviewed with no exclusion
   applying, and that consent arrangements are in place. The tool receives eligibility only. It
   cannot be advanced until all four are confirmed.
2. **Service feasibility.** The service records which levels of each feature it can currently
   deliver. Nothing outside this set is ever scored or offered. If fewer than three arrangements can
   be assembled, the tool says so and declines to continue, because a decision aid without genuine
   alternatives is not one.
3. **Orientation.** Plain explanation of what happens and why, including that the choice pairs are
   examples rather than offers.
4. **Adaptive elicitation.** Four to six choice tasks. Each pair is selected for expected information
   gain against the current posterior.
5. **Individual preference profile.** Translated into plain sentences. Latent class probabilities are
   never shown. Only attributes the answers actually support are listed.
6. **Scoring of feasible configurations only.** Three distinct options with reasons and trade-offs.
   Ranked as best fit, another good fit, also available. No percentage match is displayed.
7. **What if.** Change one feature and see how the options move.
8. **Parent or carer orientation.** Answered separately, without seeing the young person's answers.
9. **Parent or carer elicitation.** The same adaptive procedure against the parent model.
10. **Concordance.** The two profiles side by side. Never averaged.
11. **Shared decision.** Each side's ranking of the same options, a practitioner summary with a
    discussion prompt, and fields to record what was agreed and why.
12. **Support plan.** A document the young person keeps, downloadable as Word or PDF, plus the
    implementation data the study needs.

### Attributes and levels

Eight features, drawn from what an early anxiety service for ages 12 to 15 can actually vary:
time until the first session, how sessions happen, who you work with, seeing the same person,
parent or carer involvement, how often and for how long, support between sessions, and cost to the
family. Levels are concrete, not placeholders: for example the cost levels are no cost, $15, $25 and
$40 a session, spanning the University of Newcastle Psychology Clinic's published fees.

Full attribute space: 49,152 configurations. The clinic example availability set yields 576.

### Method

The national survey is modelled as a latent class logit. Class shares form the prior for an
individual. After each answer the posterior over classes is revised by Bayes rule, and the next pair
is the one from a bank of 420 candidates that maximises expected reduction in posterior entropy.
Elicitation stops when the leading class reaches 72 per cent posterior probability, when a further
question would reduce entropy by less than 0.02 nats, or at six tasks, with a minimum of four.

Scoring uses posterior-weighted part-worths across all classes, not the single most likely class:
`V_is = sum_c P(c | Y_i) * beta_c' x_s`, with a softmax across the feasible set. That share is
retained for research and never displayed, because a percentage match implies precision the method
does not have.

### Recovery accuracy against respondent burden

Simulated respondents drawn from each known class, answering with logit error, 600 per condition.

| Maximum tasks | Mean tasks used | Correct class identified | Same top configuration as the true class |
|---|---|---|---|
| 4 | 4.00 | 67% | 68% |
| 5 | 4.52 | 71% | 75% |
| 6 | 4.83 | 74% | 78% |
| 8 | 4.83 | 74% | 78% |

Eight tasks changes nothing because the stopping rule binds first, so six is the right ceiling. The
configuration match rate exceeds class accuracy because classes that are hard to separate tend to
prefer similar arrangements, so misclassification often costs nothing in practice.

Elicitation runs across the full attribute space rather than only the levels currently offered.
Restricting tasks to available levels was tested and recovered preferences less accurately (61 per
cent against 71 per cent class accuracy at five tasks), and would conceal the case where a young
person strongly wants something the service does not yet provide. Availability is applied when
configurations are scored, not when preferences are elicited.

These figures establish that the algorithm behaves as intended. They do not establish how it will
perform on real adolescents. That is what Study 2 validation on held-out respondents is for.

### Why youth and parent preferences are never averaged

Combining the two into a single score would conceal the disagreement that matters most for a shared
decision, and would amount to the tool deciding quietly whose preferences count more. The two
profiles are kept separate throughout, and disagreement is presented as information for the
conversation rather than as a problem to resolve arithmetically.

### Implementation data captured

Choice tasks completed and elicitation time for each party, stop reason, number of feasible
arrangements at the time of use, whether two or more feasible options were produced, whether the
first-ranked arrangement was available, whether a decision was recorded, the reason recorded, and
the number of what-if explorations. Nothing identifies anyone, and nothing leaves the browser.


---

## Deploying to GitHub Pages

### From the repository root
1. Copy the contents of this folder into your repository root.
2. Settings, then Pages.
3. Source: Deploy from a branch. Branch `main`, folder `/ (root)`. Save.

### From `/docs`
A complete identical copy is in `/docs`. Select branch `main`, folder `/docs`.

`.nojekyll` is included so Pages serves `assets` without running Jekyll.

### Locally
No build step. Open `index.html`, or serve the folder with `python3 -m http.server 8000`.

---

## File structure

```
.
├── index.html                    service planning tool, eight sections
├── navigator.html                Personalised Support Navigator, twelve steps
├── .nojekyll
├── README.md
├── CHANGELOG.md
└── assets/
    ├── css/styles.css            design tokens, components, document and print styles
    └── js/
        ├── model-data.js         simulated coefficients, covariance, subgroup shifts
        ├── navigator-model.js    simulated latent-class part-worths, attributes and levels
        ├── navigator-engine.js   adaptive design, Bayesian updating, feasibility filter, scoring
        ├── navigator-ui.js       the twelve-step wizard
        ├── site-data.js          feasibility site details
        ├── engine.js             prediction, contrasts, costing, enumeration, equity, funnel
        ├── docx.js               Word writer: ZIP and Office Open XML, no dependencies
        ├── app.js                utilities, navigation, SVG charts
        ├── panels.js             Explore options, Compare pathways, Plan a service
        ├── panels2.js            Follow-through, Equity and families, About, start-up
        ├── reports.js            the five report content models
        ├── assistant.js          prompt composition and assistant hand-off
        └── panels3.js            Reports panel: preview, Word, PDF, assistant
```

Scripts must load in the order given in `index.html`.

---

## Sections

| Section | Question it answers |
|---|---|
| Start here | What is this, and which part do I need? |
| Explore options | If I change one feature, what happens to uptake, staff time and cost? |
| Compare pathways | Which configurations are worth considering, and which fit my constraints? |
| Plan a service | What would a year of this require in hours, staff and money? |
| Follow-through | Where between eligibility and review are young people lost? |
| Equity and families | Does this work as well for every group, and where might families disagree? |
| Reports | How do I turn this into a document I can send? |
| About | How do I use it, where do figures come from, and what is the feasibility study? |

---

## Reports

Five reports, each written for a different reader. All carry the current configuration and costing
assumptions into the text, so they describe your service rather than a generic one.

| Report | Reader | Length |
|---|---|---|
| Executive summary | Executives, funders, review panels | About 2 pages |
| Service planning report | Service managers, clinical leads, planners | About 5 pages |
| Policy brief | Commissioners, policy officers, advisers | About 3 pages |
| Technical note | Methodologists, peer reviewers, collaborators | About 4 pages |
| Feasibility site profile | Study team, site governance, ethics committee | About 4 pages |

**Word output.** `assets/js/docx.js` writes a valid Office Open XML package in the browser with no
external library. It produces A4 documents with a title block, styled headings, real bulleted and
numbered lists, bordered tables with header repeat, callout panels and a page-numbered footer. Files
open in Word, Pages and Google Docs and are fully editable.

**PDF output.** Uses the browser print dialogue with a dedicated print stylesheet: A4 page setup,
page-break control on headings, tables and lists, and colour retention for table headers and
callouts. Choose Save as PDF as the destination.

**Plain text.** Copies the whole report to the clipboard for pasting into email or a wiki.

---

## Assistant hand-off

The Reports section composes a self-contained prompt carrying the current configuration, predicted
uptake, resource requirement, engagement pathway and constraints on interpretation, then opens it in
the assistant you choose.

Seven tasks are available: explain the results in plain English, draft a policy brief, draft a
business case section, challenge the assumptions, prepare talking points, draft an implementation
plan, and examine the equity implications.

Five assistants are supported: ChatGPT, Claude, Microsoft Copilot, Google Gemini and Perplexity.
Where the assistant accepts a query in the address, the prompt is filled in and you press enter.
Where it does not, or where the prompt exceeds a safe address length, the assistant opens and the
prompt is on your clipboard to paste. The full prompt is always visible before you send it.

The prompt states that figures are simulated and instructs the assistant not to present them as
findings or add citations. It contains no information about any individual. A warning above the
buttons asks you to check your organisation's rules on external assistants before using them.

---

## Feasibility study site

The prospective feasibility study is planned at the **University of Newcastle Psychology Clinic**,
Industry Development Centre, room IDC109, University Drive, Callaghan NSW 2308.

The site page in About records what suits the clinic to this study and what it constrains. Two
points shape the design directly. The clinic's existing group anxiety programme runs to age 12, so
young people aged 12 to 15 sit immediately above that threshold, which is the gap this pathway
addresses. The clinic operates four days a week with provisionally registered psychologists under
supervision, which fixes provider type and limits how short a waiting time target can realistically
be.

A **Load the clinic settings** button applies configuration and costing values matched to the site.

Site details were taken from publicly available clinic information in August 2026. Confirm fees,
hours and programme availability with the clinic before finalising a protocol.

---

## Design decisions

**Progressive disclosure.** Each of the six service features is a collapsed row showing the current
setting. Selecting Change opens four large option buttons; choosing one closes the row. A sticky bar
keeps uptake, workforce and cost on screen at all times, with the movement since the last change.

**Plain-English results.** Predictions read as "63 out of 100". Explanations describe choices, not
coefficients. Uncertainty is described as the range an estimate could fall in.

**No automatic best.** The shortlist names each configuration by the objective it serves, states the
trade-off, and reports whether it can actually be distinguished from the current configuration.

**Suppression over false precision.** Subgroup estimates are withheld where the group has fewer than
120 respondents or the interval spans more than 22 percentage points, with the reason stated.

**Study 3 does not recalibrate the national model.** Observed feasibility outcomes sit beside
predictions and are never merged into them. The reasoning is stated in the technical note.

**Clinical escalation is not modelled.** The stepped-support comparison sizes a workforce against a
planning assumption, and states that the decision belongs to a qualified practitioner.

---

## Accessibility

Built to WCAG 2.2 level AA. Verified with axe-core across all eight sections, every sub-section, and
interactive states including expanded rows, applied filters, the report preview and the prompt box:
zero violations. Verified at 320 pixels with no horizontal scroll. Keyboard operable throughout,
with visible focus indicators, focusable scrollable tables, live regions on results, and
`prefers-reduced-motion` respected.

Charts are inline SVG with `role="img"`, a title and a description. Every chart is accompanied by an
equivalent data table, so no information exists only in a graphic.

---

## Privacy

All calculation happens in the browser. Nothing is sent to a server and nothing is stored. The one
exception is the assistant hand-off, which opens an external service in a new tab only when you
choose it, showing you the exact text first. Do not enter identifiable information about any
individual young person.
