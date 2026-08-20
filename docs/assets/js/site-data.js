/* ==========================================================================
   Feasibility study site: University of Newcastle Psychology Clinic.
   Drawn from publicly available clinic information. Confirm directly with the
   clinic before finalising a protocol, since fees, hours and programme
   availability change.
   ========================================================================== */
window.TAYA_SITE = {
  name: 'University of Newcastle Psychology Clinic',
  url: 'https://www.newcastle.edu.au/engage/school-and-community-programs/clinics/psychology-clinic',
  retrieved: 'August 2026',
  address: 'Industry Development Centre (IDC), ground floor, room IDC109, University Drive, Callaghan NSW 2308',
  hours: 'Monday, Tuesday, Thursday and Friday, 9am to 5pm',
  daysPerWeek: 4,
  phone: '(02) 4921 5075',
  email: 'psychology-clinic@newcastle.edu.au',
  description:
    'The Psychology Clinic serves the community and trains postgraduate students in the School of Psychological Sciences. ' +
    'It offers assessments and structured psychological interventions to adults, families, children and adolescents. ' +
    'Programmes are delivered by staff and by postgraduate students working towards a Master of Clinical Psychology or ' +
    'a Master of Professional Psychology, under close supervision.',
  workforce:
    'Staff and postgraduate students, all holding provisional or full registration as psychologists with the Australian ' +
    'Health Practitioner Regulation Agency',
  supervision: 'Close supervision by experienced clinical psychologists',
  referral: 'Referrals from health and education professionals, and self-referral by clients',
  sessionFormat: 'Individual and group programmes, generally one hour per week',
  funding: 'Fees are set by the clinic and cannot be claimed through Medicare or private health funds',
  feeRegular: '$25',
  feeLow: '$15',
  feeNote: 'Reduced fee available to clients holding a current health care card',
  existingAnxietyProgram: {
    name: 'Cool Kids',
    detail: 'A ten-session group cognitive behavioural programme for children with anxiety and their parents',
    ages: '8 to 12 years, school years 3 to 6',
    fee: '$50 workbook for child and parent, plus $10 for each of ten sessions'
  },
  inScopePresentations: [
    'Generalised anxiety disorder',
    'Social phobia',
    'Specific phobias',
    'Panic disorder and agoraphobia',
    'Managing challenging life events',
    'Stress'
  ],
  exclusions: [
    'Significant risk of harm to self or others',
    'Symptoms of active psychosis',
    'Current or anticipated legal proceedings, including criminal, family court and compensation matters',
    'Assessment for autism spectrum disorder'
  ],
  exclusionNote:
    'Where a referral cannot be accepted, the clinic seeks to identify services able to meet the need. ' +
    'For a low-intensity pathway this matters: deflection routes must be defined before the pathway is offered.',
  suggestedSettings: {
    eligible: 120,
    offerRate: 90,
    availableFte: 0.4,
    budget: 60000,
    fteHours: 1200,
    provider: 'Provisional psychologist under supervision',
    cost: '25',
    wait: '2 weeks',
    mode: 'Choice of video or face-to-face',
    parent: 'Parent joins first contact and receives agreed summary',
    contacts: '2'
  }
};
