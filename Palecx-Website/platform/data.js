/* Demo platform data. Everything here is made up: names, projects, rates and amounts are placeholders. */
(() => {
  const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.toISOString(); };

  /* ---------- people you can view the platform as ---------- */
  const PERSONAS = {
    applicant: { id: 'applicant', name: 'Leo Martin', initials: 'LM', role: 'New applicant', short: 'New applicant', kind: 'applicant', rate: 0 },
    drafter: { id: 'drafter', name: 'Nora Weiss', initials: 'NW', role: 'Drafter · Law student', short: 'Drafter', kind: 'worker', rate: 32, goal: 150,
      quality: { label: 'Accepted rate', value: '92%', note: '23 of 25 drafts accepted' } },
    solver: { id: 'solver', name: 'Jonas Keller', initials: 'JK', role: 'Blind solver · Student', short: 'Blind solver', kind: 'worker', rate: 28, goal: 120,
      quality: { label: 'Agreement rate', value: '88%', note: 'Your solves match the certified answer' } },
    expert: { id: 'expert', name: 'Dr. Amira Hadad', initials: 'AH', role: 'Certifier · Qualified lawyer', short: 'Expert', kind: 'worker', rate: 48, goal: 300,
      quality: { label: 'Certification accuracy', value: '97%', note: 'Verdicts upheld on audit' } },
    company: { id: 'company', name: 'Mara Schulz', initials: 'MS', role: 'Acme Notes GmbH', short: 'Company', kind: 'company', rate: 0 },
  };

  /* ---------- projects workers can see ---------- */
  const PROJECTS = {
    'law-draft': { title: 'Law question drafting', field: 'Law', kind: 'item', pay: '€9.00 per accepted item', est: 'About 20 min per item', blurb: 'Write hard law questions with an answer and a source. Each one goes to a blind solve, then a certifier.',
      steps: ['Pick a topic you know well', 'Write a question that needs real reasoning', 'Write the answer and cite a source', 'Submit it for a blind solve'],
      needs: ['Law drafter qualification'], work: 'draft' },
    'med-draft': { title: 'Medicine question drafting', field: 'Medicine', kind: 'item', pay: '€9.00 per accepted item', est: 'About 20 min per item', blurb: 'Write hard medicine questions with a sourced answer.',
      steps: ['Pick a topic', 'Write the question', 'Write a sourced answer', 'Submit for a blind solve'], needs: ['Medicine drafter qualification'], work: 'draft', lockedFor: ['drafter'] },
    'law-solve': { title: 'Blind solve: Law batch 12', field: 'Law', kind: 'item', pay: '€4.50 per solved item', est: 'About 10 min per item', blurb: 'Answer law questions without seeing the author’s answer. Your answer is compared with theirs.',
      steps: ['Read the question', 'Answer it in your own words', 'Add your source and how sure you are', 'Submit'], needs: ['Blind solver qualification'], work: 'solve' },
    'law-cert': { title: 'Certify: Law items', field: 'Law', kind: 'item', pay: '€14.00 per certified item', est: 'About 15 min per item', blurb: 'Compare the author’s answer with the blind solve, check the source and give a verdict.',
      steps: ['Read the question and both answers', 'Check the source', 'Give a verdict with notes', 'Submit'], needs: ['Certifier qualification'], work: 'certify' },
    'cyber-demo': { title: 'Harden a notes app: login flow review', field: 'Cybersecurity', kind: 'hourly', pay: 'Hourly', est: '6 to 10 hours in total', client: 'Demo client',
      blurb: 'Review the login and password-reset flow of a small notes app and suggest practical improvements. A short written report at the end.',
      steps: ['Read the scope and rules below', 'Review the flows on the staging site', 'Report your time as you work', 'Send a short report: finding, steps, impact, fix'],
      needs: ['Security testing (basics)'], scope: { inn: ['Login and sign-up on the staging site', 'Password reset', 'Session handling'], out: ['The live product', 'Other people’s accounts', 'Social engineering', 'Anything that could take the site down'] },
      rules: ['Only test what is in scope.', 'If you reach real personal data, stop and tell us.', 'Keep everything you find confidential until the client says otherwise.'], deliverable: 'A one to two page report. For each finding: what you found, how to reproduce it, the impact and a suggested fix.' },
    'prod-test': { title: 'Usability and bug test: mobile banking app', field: 'Product testing', kind: 'hourly', pay: 'Hourly', est: '4 to 6 hours in total', client: 'Demo client',
      blurb: 'Use a demo banking app the way a real customer would and report what is confusing or broken.',
      steps: ['Read the test plan', 'Work through the core flows', 'Report your time as you work', 'Write up what failed, with steps to reproduce'],
      needs: ['Product testing (basics)'], rules: ['Use only the test accounts we give you.', 'Describe each problem so someone else can reproduce it.'], deliverable: 'A list of problems, each with steps to reproduce, what you expected and what happened.' },
  };

  /* ---------- what each worker sees ---------- */
  const WORKERS = {
    drafter: { projects: { 'law-draft': 'active', 'cyber-demo': 'open', 'prod-test': 'open', 'med-draft': 'locked' } },
    solver: { projects: { 'law-solve': 'active', 'cyber-demo': 'open', 'prod-test': 'open' } },
    expert: { projects: { 'law-cert': 'active', 'cyber-demo': 'open', 'prod-test': 'open' } },
  };

  const QUALS = {
    drafter: [
      { id: 'q1', title: 'Law drafter', field: 'Law', status: 'qualified', note: 'Qualified since March' },
      { id: 'q2', title: 'Security testing (basics)', field: 'Cybersecurity', status: 'qualified', note: 'Passed the short assessment' },
      { id: 'q3', title: 'Product testing (basics)', field: 'Product testing', status: 'qualified', note: 'Passed the short assessment' },
      { id: 'q4', title: 'Medicine drafter', field: 'Medicine', status: 'open', note: 'Needs a medicine assessment' },
      { id: 'q5', title: 'Finance drafter', field: 'Finance', status: 'review', note: 'Submitted, in review' },
      { id: 'q6', title: 'Blind solver', field: 'Law', status: 'open', note: 'Unlocks solving work' },
    ],
    solver: [
      { id: 'q1', title: 'Blind solver', field: 'Law', status: 'qualified', note: 'Qualified since February' },
      { id: 'q2', title: 'Security testing (basics)', field: 'Cybersecurity', status: 'qualified', note: 'Passed the short assessment' },
      { id: 'q3', title: 'Product testing (basics)', field: 'Product testing', status: 'qualified', note: 'Passed the short assessment' },
      { id: 'q4', title: 'Law drafter', field: 'Law', status: 'open', note: 'Write two sample items to qualify' },
      { id: 'q5', title: 'Certifier', field: 'Law', status: 'locked', note: 'Needs a professional qualification' },
    ],
    expert: [
      { id: 'q1', title: 'Certifier', field: 'Law', status: 'qualified', note: 'Licence verified' },
      { id: 'q2', title: 'Security testing (basics)', field: 'Cybersecurity', status: 'qualified', note: 'Passed the short assessment' },
      { id: 'q3', title: 'Product testing (basics)', field: 'Product testing', status: 'qualified', note: 'Passed the short assessment' },
      { id: 'q4', title: 'Lead reviewer: security reports', field: 'Cybersecurity', status: 'open', note: 'Review other testers’ reports' },
    ],
  };

  const PATH = { drafter: 1, solver: 2, expert: 3 }; // position on Drafter > Blind solver > Certifier

  const SURVEYS = [
    { id: 's1', title: 'How do you test software today?', time: '4 min', pay: 0, free: true, blurb: 'Helps us pick the right projects for you.' },
    { id: 's2', title: 'Paid survey: what makes a task worth your time?', time: '8 min', pay: 3, free: false, blurb: 'Paid once we have read your answers.' },
    { id: 's3', title: 'Tell us about your weekly availability', time: '2 min', pay: 0, free: true, blurb: 'So we can match you with hourly work.' },
  ];

  /* ---------- sample items for the work screens ---------- */
  const SOLVE_ITEMS = [
    { q: 'A tenant sublets a flat without the landlord’s permission and the landlord learns about it two years later. Can the landlord still terminate the lease, and what is the strongest argument against it?', field: 'Law · Tenancy' },
    { q: 'An employee signs a non-compete with no compensation. Is it enforceable, and what would change that?', field: 'Law · Employment' },
    { q: 'A seller knows a car has a hidden defect and stays silent. How does that change the buyer’s remedies?', field: 'Law · Sale of goods' },
  ];
  const CERT_ITEM = {
    field: 'Law · Tenancy',
    q: 'A tenant sublets a flat without the landlord’s permission and the landlord learns about it two years later. Can the landlord still terminate the lease, and what is the strongest argument against it?',
    author: 'Yes in principle, because unauthorised subletting is a breach. The strongest counter is forfeiture of the right to terminate: by waiting two years the landlord can no longer rely on it.',
    solver: 'Termination is possible only after a warning, and a delay of two years weakens it. The tenant’s best argument is that the landlord accepted the situation by waiting.',
    source: 'BGB § 543 and § 573, commentary',
    match: 78,
  };

  /* ---------- inbox seeds (ref says which project, brief or page a message belongs to) ---------- */
  const INBOX = {
    applicant: [
      { id: 'm1', from: 'PALECX', subject: 'We have your exam', body: 'Thanks for finishing the exam. Review has started and usually takes two to three working days. You will see each step on your status page, and we will write to you here when there is a decision.', age: 0, unread: true, ref: 'status' },
    ],
    drafter: [
      { id: 'm1', from: 'Review team', subject: 'Feedback on your draft: tenancy question', body: 'Your tenancy draft was accepted. One note: cite the section number and not only the statute name. That makes the certifier’s check much faster.', age: 1, unread: true, ref: 'project:law-draft' },
      { id: 'm2', from: 'Projects', subject: 'New project: Harden a notes app', body: 'A new hourly project is open: review the login flow of a small notes app. You already hold the qualification. Open it under Projects and join when you are ready.', age: 2, unread: true, ref: 'project:cyber-demo' },
      { id: 'm3', from: 'Payments', subject: 'Payout sent', body: 'Your last payout was sent. It can take one to three working days to show up in your account.', age: 9, unread: false, ref: 'earnings' },
      { id: 'm4', from: 'Review team', subject: 'Draft received: tenancy question', body: 'Your tenancy draft is in the queue for a blind solve. We will write when it has a result.', age: 4, unread: false, ref: 'project:law-draft' },
      { id: 'm5', from: 'Projects', subject: 'Scope notes for the notes app', body: 'The staging site is live. Read the scope and rules on the project page before you start.', age: 1, unread: false, ref: 'project:cyber-demo' },
    ],
    solver: [
      { id: 'm1', from: 'Review team', subject: 'Your last batch', body: 'Nine of your last ten solves matched the certified answer. Nice work. The one that did not match is explained below the item in your history.', age: 1, unread: true, ref: 'project:law-solve' },
      { id: 'm2', from: 'Projects', subject: 'New project: Harden a notes app', body: 'A new hourly project is open: review the login flow of a small notes app. You already hold the qualification.', age: 3, unread: true, ref: 'project:cyber-demo' },
      { id: 'm3', from: 'Projects', subject: 'Batch 12 is open', body: 'A new batch of law items is ready. Answer without looking at the author’s answer.', age: 4, unread: false, ref: 'project:law-solve' },
    ],
    expert: [
      { id: 'm1', from: 'Review team', subject: 'Three items waiting for you', body: 'Three law items passed the blind solve and are ready for your verdict.', age: 0, unread: true, ref: 'project:law-cert' },
      { id: 'm2', from: 'Projects', subject: 'Lead reviewer for security reports', body: 'We are looking for qualified people to review other testers’ security reports. You can apply under Projects, Qualifications.', age: 2, unread: false, ref: 'quals' },
      { id: 'm3', from: 'Review team', subject: 'Certification guidelines updated', body: 'A source is now required for every verdict. The checklist is on the workspace page.', age: 4, unread: false, ref: 'project:law-cert' },
    ],
    company: [
      { id: 'm1', from: 'PALECX', subject: 'Acme Notes: week one update', body: 'Week one is done. Testers found eleven issues, two of them high severity. Reproduction is under way and a certifier will confirm each one before it reaches your report.', age: 1, unread: true, ref: 'brief:b-acme' },
      { id: 'm2', from: 'PALECX', subject: 'Welcome to PALECX', body: 'Send us a brief, we split it into tasks, you approve the plan, and qualified people get to work. You see progress here and in your brief.', age: 12, unread: false },
      { id: 'm3', from: 'PALECX', subject: 'Plan approved: Acme Notes', body: 'Qualified people are matched to your tasks. Work has started.', age: 13, unread: false, ref: 'brief:b-acme' },
    ],
  };

  /* ---------- earnings seeds (age in days, amount in euro) ---------- */
  const TX = {
    drafter: [
      { age: 2, desc: 'Law draft: tenancy question', type: 'Item', amount: 9, status: 'available' },
      { age: 3, desc: 'Law draft: employment question', type: 'Item', amount: 9, status: 'available' },
      { age: 6, desc: 'Law draft: sale of goods question', type: 'Item', amount: 9, status: 'paid' },
      { age: 8, desc: 'Law draft: contract formation', type: 'Item', amount: 9, status: 'paid' },
      { age: 12, desc: 'Law draft: tort question', type: 'Item', amount: 9, status: 'paid' },
      { age: 15, desc: 'Survey: tooling', type: 'Survey', amount: 3, status: 'paid' },
      { age: 19, desc: 'Law draft: property question', type: 'Item', amount: 9, status: 'paid' },
      { age: 24, desc: 'Law draft: family law question', type: 'Item', amount: 18, status: 'paid' },
      { age: 31, desc: 'Law draft: contract question', type: 'Item', amount: 27, status: 'paid' },
      { age: 38, desc: 'Law draft: criminal law question', type: 'Item', amount: 18, status: 'paid' },
      { age: 45, desc: 'Law draft: first accepted item', type: 'Item', amount: 9, status: 'paid' },
    ],
    solver: [
      { age: 1, desc: 'Blind solve: batch 11', type: 'Item', amount: 22.5, status: 'available' },
      { age: 5, desc: 'Blind solve: batch 10', type: 'Item', amount: 22.5, status: 'paid' },
      { age: 11, desc: 'Blind solve: batch 9', type: 'Item', amount: 18, status: 'paid' },
      { age: 17, desc: 'Blind solve: batch 8', type: 'Item', amount: 22.5, status: 'paid' },
      { age: 26, desc: 'Blind solve: batch 7', type: 'Item', amount: 18, status: 'paid' },
      { age: 40, desc: 'Blind solve: batch 6', type: 'Item', amount: 13.5, status: 'paid' },
    ],
    expert: [
      { age: 1, desc: 'Certified: 6 law items', type: 'Item', amount: 84, status: 'available' },
      { age: 4, desc: 'Certified: 8 law items', type: 'Item', amount: 112, status: 'paid' },
      { age: 10, desc: 'Certified: 5 law items', type: 'Item', amount: 70, status: 'paid' },
      { age: 16, desc: 'Certified: 7 law items', type: 'Item', amount: 98, status: 'paid' },
      { age: 23, desc: 'Certified: 9 law items', type: 'Item', amount: 126, status: 'paid' },
      { age: 37, desc: 'Certified: 4 law items', type: 'Item', amount: 56, status: 'paid' },
    ],
  };

  /* ---------- company side ---------- */
  const BRIEF_TYPES = {
    security: { title: 'Security review', blurb: 'Find weaknesses in a login, an API or a small app.',
      tasks: [
        { t: 'Scope and threat model', who: 'Certifier', n: 1, h: 4 },
        { t: 'Login and session testing', who: 'Tester', n: 2, h: 8 },
        { t: 'Input and API testing', who: 'Tester', n: 2, h: 8 },
        { t: 'Independent reproduction', who: 'Reviewer', n: 1, h: 6 },
        { t: 'Certification and report', who: 'Certifier', n: 1, h: 5 },
      ] },
    product: { title: 'Product test', blurb: 'Real people use your product and report what fails or confuses.',
      tasks: [
        { t: 'Test plan', who: 'Certifier', n: 1, h: 3 },
        { t: 'Core flows', who: 'Tester', n: 3, h: 6 },
        { t: 'Edge cases and devices', who: 'Tester', n: 2, h: 6 },
        { t: 'Independent reproduction', who: 'Reviewer', n: 1, h: 4 },
        { t: 'Findings report', who: 'Certifier', n: 1, h: 3 },
      ] },
    ai: { title: 'AI system evaluation', blurb: 'Hard, verified questions in a field to measure how an AI performs.',
      tasks: [
        { t: 'Draft hard questions', who: 'Drafter', n: 4, h: 6 },
        { t: 'Blind solve', who: 'Blind solver', n: 4, h: 4 },
        { t: 'Expert certification', who: 'Certifier', n: 2, h: 5 },
        { t: 'Scoring and report', who: 'Certifier', n: 1, h: 3 },
      ] },
  };

  const BRIEFS = [
    { id: 'b-acme', title: 'Acme Notes: login and session review', type: 'security', status: 'running', created: 14, deadline: '30 days',
      goal: 'Find weaknesses in the login, password reset and session handling of our notes app before launch.',
      progress: [100, 70, 55, 30, 0], findings: { high: 2, medium: 4, low: 5 } },
    { id: 'b-pay', title: 'Pay app: onboarding usability test', type: 'product', status: 'delivered', created: 60, deadline: 'Done',
      goal: 'Check whether new users can open an account without help.', progress: [100, 100, 100, 100, 100], findings: { high: 1, medium: 6, low: 9 } },
  ];

  const FAQ = [
    ['How is my exam reviewed?', 'Automatic checks run first, then a qualified person reads your answers and checks that you fit the field you chose. You can follow each step on your status page.'],
    ['How long does review take?', 'Usually two to three working days. If we need more from you we write to you in your inbox.'],
    ['How am I paid?', 'Item work is paid per accepted item. Hourly work is paid for the hours we approve. Approved money shows as Available in Earnings and goes out with your next payout.'],
    ['What happens when I report time?', 'Your entry shows as Pending. A reviewer checks it against your work, then it becomes Available.'],
    ['What if my work is rejected?', 'You get feedback in your inbox. Rejected items are not paid, and the notes tell you what to fix next time.'],
    ['Can I do more than one project?', 'Yes, as long as you hold the qualification for each. Hourly projects can run alongside item work.'],
    ['What are qualifications?', 'Each one unlocks a type of work. You earn them by passing a short assessment or having a professional licence checked.'],
  ];

  window.PF = { PERSONAS, PROJECTS, WORKERS, QUALS, PATH, SURVEYS, SOLVE_ITEMS, CERT_ITEM, INBOX, TX, BRIEF_TYPES, BRIEFS, FAQ, day };
})();
