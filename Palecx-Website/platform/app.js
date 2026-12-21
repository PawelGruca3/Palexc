/* Demo platform: screens only. No server, no accounts. State lives in this browser's localStorage so the demo survives a reload. */
(() => {
  const D = window.PF;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (n) => '€' + Number(n).toFixed(2);
  const fdate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const ageDays = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  const dur = (m) => (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60 ? (m % 60) + 'm' : (m >= 60 ? '' : '0m'));
  const todayISO = () => new Date().toISOString().slice(0, 10);

  /* ---------- state ---------- */
  const KEY = 'palecx-demo-v2';
  function fresh() {
    const S = { persona: 'drafter', stage: 1, p: {} };
    ['drafter', 'solver', 'expert'].forEach((id) => {
      const tx = D.TX[id].map((t, i) => ({ id: id + 't' + i, ...t, date: D.day(t.age) }));
      const paid = tx.filter((t) => t.status === 'paid').reduce((a, t) => a + t.amount, 0);
      S.p[id] = {
        projects: { ...D.WORKERS[id].projects }, quals: D.QUALS[id].map((q) => ({ ...q })),
        inbox: D.INBOX[id].map((m) => ({ ...m, date: D.day(m.age) })), tx,
        payouts: [{ date: D.day(5), amount: paid }], time: [], surveys: {}, timer: null, solveIdx: 0,
      };
    });
    S.p.applicant = { inbox: D.INBOX.applicant.map((m) => ({ ...m, date: D.day(m.age) })) };
    S.p.company = {
      inbox: D.INBOX.company.map((m) => ({ ...m, date: D.day(m.age) })),
      briefs: D.BRIEFS.map((b) => ({ ...b, progress: [...b.progress], findings: { ...b.findings } })),
      wiz: null,
    };
    return S;
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  if (!S || !S.p || !S.p.drafter) S = fresh();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  const me = () => S.p[S.persona];
  const persona = () => D.PERSONAS[S.persona];
  const isWorker = () => persona().kind === 'worker';

  /* ---------- helpers ---------- */
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 3200);
  }
  const go = (path) => { if (location.hash === '#' + path) render(); else location.hash = path; };
  function addMsg(p, from, subject, body) {
    p.inbox.unshift({ id: 'n' + Date.now() + Math.floor(Math.random() * 99), from, subject, preview: body, body, date: new Date().toISOString(), unread: true });
  }
  function addTx(p, desc, type, amount) {
    p.tx.unshift({ id: 'x' + Date.now() + Math.floor(Math.random() * 99), desc, type, amount, status: 'pending', date: new Date().toISOString() });
  }
  const sum = (arr) => arr.reduce((a, t) => a + t.amount, 0);
  const balances = (p) => ({ pending: sum(p.tx.filter((t) => t.status === 'pending')), available: sum(p.tx.filter((t) => t.status === 'available')), paid: sum(p.tx.filter((t) => t.status === 'paid')) });
  const weekSum = (p) => sum(p.tx.filter((t) => ageDays(t.date) <= 6));
  const unread = (p) => p.inbox.filter((m) => m.unread).length;
  const tag = (t) => `<span class="tag t-label">${esc(t)}</span>`;
  const status = (txt, cls = '') => `<span class="pf-status t-label ${cls}">${esc(txt)}</span>`;
  const head = (label, title, sub = '', right = '') => `<div class="pf-head"><div><p class="t-label muted">${esc(label)}</p><h1 class="t-headline">${esc(title)}</h1>${sub ? `<p class="t-body muted pf-sub">${sub}</p>` : ''}</div>${right}</div>`;
  const back = (href, txt) => `<a class="pf-crumb t-label" href="#${href}">&larr; ${esc(txt)}</a>`;

  /* ---------- shell ---------- */
  function shell(view) {
    const pr = persona(), p = me(), n = unread(p), cur = location.hash.slice(2).split('/')[0] || '';
    const seg = Object.values(D.PERSONAS).map((x) => `<button class="t-label" type="button" data-act="persona" data-id="${x.id}" aria-pressed="${x.id === S.persona}">${esc(x.short)}</button>`).join('');
    const demoAct = pr.kind === 'applicant' ? ['advance', 'Next review step'] : pr.kind === 'company' ? ['advance-brief', 'Advance a brief'] : ['approve', 'Approve pending'];
    let tabs;
    const cur1 = (k) => (cur === k || (k === 'projects' && ['project', 'task'].includes(cur)) || (k === 'briefs' && cur === 'brief') ? ' aria-current="page"' : '');
    const inboxTab = `<a class="t-label" href="#/inbox"${cur1('inbox')}>Inbox${n ? `<span class="pf-count">${n}</span>` : ''}</a>`;
    if (pr.kind === 'company') tabs = `<a class="t-label" href="#/briefs"${cur1('briefs')}>Briefs</a>${inboxTab}`;
    else if (pr.kind === 'applicant') tabs = `<a class="t-label" href="#/status"${cur1('status')}>Status</a><span class="t-label is-locked">Projects</span><span class="t-label is-locked">Earnings</span>${inboxTab}`;
    else tabs = `<a class="t-label" href="#/projects"${cur1('projects')}>Projects</a><a class="t-label" href="#/earnings"${cur1('earnings')}>Earnings</a>${inboxTab}`;
    return `
      <div class="pf-demo"><span class="pf-demo__label t-label">Demo · view as</span><div class="pf-demo__seg">${seg}</div><span class="pf-demo__sp"></span>
        <button class="pf-demo__act t-label" type="button" data-act="${demoAct[0]}">${demoAct[1]}</button>
        <button class="pf-demo__act t-label" type="button" data-act="reset">Reset demo</button></div>
      <header class="pf-top"><div class="pf-top__in">
        <a class="pf-brand" href="#/"><img src="assets/logo.png" alt="PALECX" width="32" height="32"><span class="t-label">PALECX</span></a>
        <nav class="pf-tabs" aria-label="Main">${tabs}</nav>
        <div class="pf-me"><button class="pf-me__btn" type="button" data-act="menu" aria-haspopup="menu" aria-expanded="false"><span class="pf-av t-label">${esc(pr.initials)}</span><span class="t-label">${esc(pr.name.split(' ')[0])}</span></button>
          <div class="pf-menu glass" id="menu" role="menu" hidden>
            <div class="pf-menu__who"><div class="t-body">${esc(pr.name)}</div><div class="t-label muted">${esc(pr.role)}</div></div>
            <a class="t-body" href="#/profile" role="menuitem">Profile</a><a class="t-body" href="#/conduct" role="menuitem">Code of conduct</a>
            <a class="t-body" href="datenschutz.html" target="_blank" rel="noopener" role="menuitem">Privacy policy</a>
            <a class="t-body" href="#/support" role="menuitem">Support</a><a class="t-body" href="#/faq" role="menuitem">FAQ</a><hr>
            <a class="t-body" href="signin.html" role="menuitem">Log out</a></div></div>
      </div></header>
      <main class="pf-main" id="view" tabindex="-1">${view}</main>`;
  }

  /* ---------- applicant: exam review ---------- */
  const STAGES = [
    ['Exam submitted', 'We have your answers.'],
    ['Automatic checks', 'We check that every part is complete and run integrity checks.'],
    ['Expert review', 'A qualified person reads your answers.'],
    ['Qualification check', 'We confirm you fit the field you chose: ID, university or licence.'],
    ['Decision', 'You get the result here and by email.'],
  ];
  function vStatus() {
    const st = S.stage, done = st >= 5, pct = [20, 40, 60, 80, 90, 100][Math.min(st, 5)];
    const rows = STAGES.map((s, i) => {
      const cls = i < st ? 'is-done' : i === st ? 'is-now' : '';
      return `<li class="${cls}"><span class="pf-dot">${i < st ? '' : i + 1}</span><div><div class="t-title">${s[0]}</div><div class="t-body muted">${s[1]}</div></div></li>`;
    }).join('');
    return `${head('Your application', done ? 'You are approved' : 'We are reviewing your exam', done ? 'Your qualifications are ready. Pick a project and start.' : 'This usually takes two to three working days. You can leave this page; we will write to you in your inbox.')}
      <div class="pf-grid pf-grid--2" style="grid-template-columns:minmax(0,7fr) minmax(0,5fr)">
        <div class="pf-card"><div class="pf-card__top"><span class="t-label muted">Progress</span><span class="t-label">${pct}%</span></div><div class="pf-bar"><i style="width:${pct}%"></i></div><ol class="pf-track">${rows}</ol></div>
        <div class="pf-card"><p class="t-label muted">You applied for</p>
          <ul class="pf-list"><li><span class="t-body">Security testing (basics)</span>${done ? status('Approved', 'is-ok') : status('In review', 'is-warn')}</li><li><span class="t-body">Product testing (basics)</span>${done ? status('Approved', 'is-ok') : status('In review', 'is-warn')}</li></ul>
          ${done ? '<a class="btn btn--ring btn--sm t-label" href="#/projects" data-act="enter">Go to projects</a>' : `<p class="t-label muted pf-note">While you wait</p><div class="pf-row"><a class="btn btn--line t-label" href="#/conduct">Code of conduct</a><a class="btn btn--line t-label" href="#/faq">FAQ</a></div>`}
        </div></div>`;
  }

  /* ---------- worker: projects ---------- */
  function projCard(id, st) {
    const pr = D.PROJECTS[id], rate = persona().rate;
    const pay = pr.kind === 'hourly' ? `${eur(rate)} per hour` : pr.pay;
    const stTxt = { active: ['Active', 'is-ok'], open: ['Open', ''], applied: ['Applied', 'is-warn'], locked: ['Locked', ''] }[st];
    return `<a class="pf-card ${st === 'locked' ? 'is-locked' : ''}" href="#/project/${id}"><div class="pf-card__top"><span class="t-label muted">${pr.kind === 'hourly' ? 'Hourly' : 'Per item'}</span>${tag(pr.field)}</div>
      <h3 class="t-title">${esc(pr.title)}</h3><p class="t-body muted">${esc(pr.blurb)}</p>
      <div class="pf-card__foot"><span class="t-label pf-pay">${esc(pay)}</span>${status(stTxt[0], stTxt[1])}</div></a>`;
  }
  function vProjects(sub = 'projects') {
    const p = me(), pr = persona(), b = balances(p), wk = weekSum(p), pos = D.PATH[S.persona];
    const tabs = [['projects', 'Projects'], ['qualifications', 'Qualifications'], ['surveys', 'Surveys'], ['time', 'Report time']].map(([k, l]) => `<a class="t-label" href="#/projects/${k}"${k === sub ? ' aria-current="page"' : ''}>${l}</a>`).join('');
    const stats = `<div class="pf-grid" style="margin-bottom:var(--s4)">
      <div class="pf-card pf-stat"><span class="t-label muted">This week</span><div class="t-headline">${eur(wk)}</div><div class="pf-bar"><i style="width:${Math.min(100, wk / pr.goal * 100)}%"></i></div><span class="t-label muted">Goal ${eur(pr.goal)}</span></div>
      <div class="pf-card pf-stat"><span class="t-label muted">${esc(pr.quality.label)}</span><div class="t-headline">${esc(pr.quality.value)}</div><span class="t-label muted">${esc(pr.quality.note)}</span></div>
      <div class="pf-card pf-stat"><span class="t-label muted">Your path</span><div class="t-headline">${['Drafter', 'Blind solver', 'Certifier'][pos - 1]}</div><div class="pf-bar"><i style="width:${pos / 3 * 100}%"></i></div><span class="t-label muted">Drafter, blind solver, certifier</span></div></div>`;
    let body = '';
    if (sub === 'projects') {
      const by = (st) => Object.entries(p.projects).filter(([, s]) => s === st);
      const grp = (title, list) => list.length ? `<section class="pf-sec" style="margin-top:var(--s3)"><h2 class="t-title">${title}</h2><div class="pf-grid">${list.map(([id, s]) => projCard(id, s)).join('')}</div></section>` : '';
      body = grp('Your projects', by('active').concat(by('applied'))) + grp('Open to you', by('open')) + grp('Locked', by('locked'));
    } else if (sub === 'qualifications') {
      const path = ['Drafter', 'Blind solver', 'Certifier'].map((l, i) => `<li class="${i + 1 < pos ? 'is-done' : i + 1 === pos ? 'is-now' : ''}"><span class="pf-dot">${i + 1 < pos ? '' : i + 1}</span><div class="t-title">${l}</div></li>`).join('');
      body = `<div class="pf-card" style="margin-bottom:var(--s3)"><p class="t-label muted">Path</p><p class="t-body muted">Each step unlocks better paid work. You move up by qualifying, not by waiting.</p><ol class="pf-track">${path}</ol></div>
        <div class="pf-grid">${p.quals.map((q) => {
          const act = q.status === 'open' ? `<button class="btn btn--line btn--sm t-label" type="button" data-act="apply-qual" data-id="${q.id}">Apply</button>` : status({ qualified: 'Qualified', review: 'In review', locked: 'Not available yet' }[q.status], q.status === 'qualified' ? 'is-ok' : q.status === 'review' ? 'is-warn' : '');
          return `<div class="pf-card ${q.status === 'locked' ? 'is-locked' : ''}"><div class="pf-card__top"><h3 class="t-title">${esc(q.title)}</h3>${tag(q.field)}</div><p class="t-body muted">${esc(q.note)}</p><div class="pf-card__foot">${act}</div></div>`;
        }).join('')}</div>`;
    } else if (sub === 'surveys') {
      body = `<div class="pf-grid">${D.SURVEYS.map((s) => {
        const done = p.surveys[s.id];
        return `<div class="pf-card"><div class="pf-card__top"><span class="t-label muted">${s.time}</span>${tag(s.free ? 'Free' : 'Paid')}</div><h3 class="t-title">${esc(s.title)}</h3><p class="t-body muted">${esc(s.blurb)}</p>
          <div class="pf-card__foot"><span class="t-label pf-pay">${s.free ? 'No payment' : eur(s.pay)}</span>${done ? status('Done', 'is-ok') : `<button class="btn btn--line btn--sm t-label" type="button" data-act="survey" data-id="${s.id}">Start</button>`}</div></div>`;
      }).join('')}</div>`;
    } else body = vTimePanel(null, true);
    return `${head('Projects', `Hello, ${pr.name.split(' ')[0]}`, 'Projects, qualifications, surveys and your time, in one place.')}${stats}<nav class="pf-seg" aria-label="Projects sections">${tabs}</nav>${body}`;
  }

  /* ---------- time ---------- */
  function vTimePanel(projectId, full) {
    const p = me(), tm = p.timer, rate = persona().rate;
    const act = Object.entries(p.projects).filter(([id, s]) => D.PROJECTS[id].kind === 'hourly' && s === 'active');
    const log = p.time.filter((e) => !projectId || e.projectId === projectId);
    const tot = log.reduce((a, e) => a + e.minutes, 0);
    if (!act.length) return `<div class="pf-card"><h3 class="t-title">Report time</h3><p class="t-body muted">Join an hourly project first, then report your time here.</p><div class="pf-card__foot"><a class="btn btn--line btn--sm t-label" href="#/projects/projects">See projects</a></div></div>`;
    const sel = projectId ? `<input type="hidden" name="project" value="${projectId}">` : `<label class="t-label muted"><span>Project</span><select class="t-body" name="project">${act.map(([id]) => `<option value="${id}">${esc(D.PROJECTS[id].title)}</option>`).join('')}</select></label>`;
    const timerPid = tm ? tm.projectId : (projectId || act[0][0]);
    return `<div class="pf-grid pf-grid--2" style="grid-template-columns:minmax(0,5fr) minmax(0,7fr)">
      <div class="pf-card"><span class="t-label muted">Timer</span><div class="pf-timer" id="clock">${tm ? clockTxt(tm.start) : '00:00:00'}</div>
        <p class="t-body muted">${tm ? esc(D.PROJECTS[tm.projectId].title) : 'Start the timer while you work. We round up to the next minute.'}</p>
        <div class="pf-row">${tm ? `<button class="btn btn--ring btn--sm t-label" type="button" data-act="timer-stop">Stop and save</button>` : `<button class="btn btn--ring btn--sm t-label" type="button" data-act="timer-start" data-id="${timerPid}">Start timer</button>`}</div>
        <hr style="border:0;border-top:1px solid var(--line);width:100%;margin:var(--s2) 0">
        <span class="t-label muted">Or add time by hand</span>
        <form class="pf-form" data-form="time" novalidate>${sel}<div class="pf-2"><label class="t-label muted"><span>Date</span><input class="t-body" type="date" name="date" value="${todayISO()}" max="${todayISO()}"></label><label class="t-label muted"><span>Hours</span><input class="t-body" type="number" name="hours" min="0.25" max="12" step="0.25" placeholder="1.5"></label></div>
        <label class="t-label muted"><span>What did you work on?</span><textarea class="t-body" name="note" rows="2" placeholder="Short note for the reviewer"></textarea></label>
        <button class="btn btn--line t-label" type="submit">Report time</button></form></div>
      <div class="pf-card"><div class="pf-card__top"><h3 class="t-title">Time log</h3><span class="t-label muted">${dur(tot)} · ${eur(tot / 60 * rate)} at ${eur(rate)}/h</span></div>
        ${log.length ? `<ul class="pf-list">${log.map((e) => `<li><div><div class="t-body">${esc(D.PROJECTS[e.projectId].title)}</div><div class="t-label muted">${fdate(e.date)} · ${dur(e.minutes)}${e.note ? ' · ' + esc(e.note) : ''}</div></div>${status(e.status === 'approved' ? 'Approved' : 'Pending review', e.status === 'approved' ? 'is-ok' : 'is-warn')}</li>`).join('')}</ul>` : '<p class="t-body muted">No time reported yet.</p>'}
        <p class="t-label muted pf-note">Reported time is checked by a reviewer. Approved time moves to Available in Earnings.</p></div></div>`;
  }
  const clockTxt = (start) => { const s = Math.floor((Date.now() - start) / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
  setInterval(() => { const c = $('#clock'), t = me() && me().timer; if (c && t) c.textContent = clockTxt(t.start); }, 1000);
  function logTime(projectId, minutes, dateISO, note) {
    const p = me(), pr = D.PROJECTS[projectId];
    p.time.unshift({ id: 'e' + Date.now(), projectId, minutes, date: dateISO, note, status: 'pending' });
    addTx(p, `Time: ${pr.title}`, 'Time', minutes / 60 * persona().rate);
    addMsg(p, 'Payments', 'We received your time', `You reported ${dur(minutes)} on ${pr.title}. A reviewer will check it against your work, then it moves to Available.`);
    save(); toast(`Time reported: ${dur(minutes)}. It is pending review.`);
  }

  /* ---------- worker: project page ---------- */
  function vProject(id) {
    const pr = D.PROJECTS[id], p = me(), st = p.projects[id];
    if (!pr || !st) return vProjects();
    const rate = persona().rate, hourly = pr.kind === 'hourly';
    const pay = hourly ? `${eur(rate)} per hour` : pr.pay;
    const needsDone = pr.needs.map((n) => `<li class="${p.quals.some((q) => q.title === n.replace(' qualification', '') && q.status === 'qualified') ? 'is-done' : ''}">${esc(n)}</li>`).join('');
    const action = st === 'open' ? `<button class="btn btn--ring btn--sm t-label" type="button" data-act="join" data-id="${id}">Join project</button>`
      : st === 'locked' ? `<a class="btn btn--line btn--sm t-label" href="#/projects/qualifications">See qualifications</a>`
      : pr.work ? `<a class="btn btn--ring btn--sm t-label" href="#/task/${id}">Open workspace</a>` : status('You are on this project', 'is-ok');
    const scope = pr.scope ? `<div class="pf-card"><h3 class="t-title">Scope</h3><div class="pf-grid pf-grid--2" style="gap:var(--s3)"><div><p class="t-label muted">In scope</p><ul class="pf-check" style="margin-top:var(--s1)">${pr.scope.inn.map((x) => `<li class="is-done t-body">${esc(x)}</li>`).join('')}</ul></div><div><p class="t-label muted">Out of scope</p><ul class="pf-check" style="margin-top:var(--s1)">${pr.scope.out.map((x) => `<li class="t-body">${esc(x)}</li>`).join('')}</ul></div></div></div>` : '';
    const rules = pr.rules ? `<div class="pf-card"><h3 class="t-title">Rules</h3><ul class="pf-check">${pr.rules.map((x) => `<li class="is-done t-body">${esc(x)}</li>`).join('')}</ul></div>` : '';
    const side = `<div class="pf-card"><span class="t-label muted">Pay</span><div class="t-title">${esc(pay)}</div><span class="t-label muted">${esc(pr.est)}</span>${pr.client ? `<span class="t-label muted">Client: ${esc(pr.client)}</span>` : ''}<div class="pf-card__foot">${action}</div></div>
      <div class="pf-card"><h3 class="t-title">Requirements</h3><ul class="pf-check">${needsDone}</ul></div>
      <div class="pf-card"><h3 class="t-title">How you are paid</h3><p class="t-body muted">${hourly ? 'You report your time. A reviewer approves it, then it shows as Available and goes out with your next payout.' : 'Each item is paid once it is accepted. Pending items show in Earnings until they are reviewed.'}</p></div>`;
    return `${back('/projects', 'Projects')}${head(pr.field, pr.title, esc(pr.blurb))}
      <div class="pf-work"><div class="pf-form" style="gap:var(--s3)">
        <div class="pf-card"><h3 class="t-title">What you will do</h3><ol class="pf-steps">${pr.steps.map((s) => `<li class="t-body">${esc(s)}</li>`).join('')}</ol>${pr.deliverable ? `<p class="t-label muted pf-note">Deliverable</p><p class="t-body">${esc(pr.deliverable)}</p>` : ''}</div>
        ${scope}${rules}
        ${hourly && st === 'active' ? `<div><h2 class="t-title" style="margin-bottom:var(--s2)">Report time</h2>${vTimePanel(id)}</div>` : ''}
      </div><aside class="pf-form" style="gap:var(--s3)">${side}</aside></div>`;
  }

  /* ---------- worker: workspaces ---------- */
  function vTask(id) {
    const pr = D.PROJECTS[id], p = me();
    if (!pr || p.projects[id] !== 'active' || !pr.work) return vProjects();
    const wrap = (inner, side) => `${back('/project/' + id, pr.title)}${head(pr.field, pr.work === 'draft' ? 'Draft an item' : pr.work === 'solve' ? 'Solve blind' : 'Certify an item', '')}<div class="pf-work"><div>${inner}</div><aside class="pf-form" style="gap:var(--s3)">${side}</aside></div>`;
    if (pr.work === 'draft') return wrap(`<form class="pf-form" data-form="draft" novalidate>
        <label class="t-label muted"><span>Question</span><textarea class="t-body" name="q" placeholder="A question that needs reasoning, not a quick search"></textarea></label>
        <label class="t-label muted"><span>Answer</span><textarea class="t-body" name="a" placeholder="The answer, in your own words"></textarea></label>
        <label class="t-label muted"><span>Source</span><input class="t-body" name="s" placeholder="Statute, section or book"></label>
        <label class="pf-opt t-body" style="cursor:pointer"><input type="checkbox" name="c"> I checked that a quick web search does not answer it</label>
        <div class="pf-row"><button class="btn btn--ring t-label" type="submit" data-submit disabled>Submit for blind solve</button><span class="t-label muted">Pays ${eur(9)} once accepted</span></div></form>`,
      `<div class="pf-card"><h3 class="t-title">Before you submit</h3><ul class="pf-check" id="draft-checks"><li class="t-body" data-c="q">The question is specific and complete</li><li class="t-body" data-c="a">The answer is clear</li><li class="t-body" data-c="s">The source is cited</li><li class="t-body" data-c="c">It cannot be answered by a quick search</li></ul></div>
       <div class="pf-card"><h3 class="t-title">A strong item</h3><p class="t-body muted">One clear question, one defensible answer, and a source a certifier can check in two minutes.</p></div>`);
    if (pr.work === 'solve') {
      const it = D.SOLVE_ITEMS[p.solveIdx % D.SOLVE_ITEMS.length];
      return wrap(`<div class="pf-quote"><span class="t-label muted">${esc(it.field)}</span><p class="t-title" style="margin-top:var(--s1)">${esc(it.q)}</p></div>
        <div class="pf-hidden t-label" style="margin:var(--s2) 0">The author’s answer is hidden until you submit.</div>
        <form class="pf-form" data-form="solve" novalidate><label class="t-label muted"><span>Your answer</span><textarea class="t-body" name="a" placeholder="Answer in your own words"></textarea></label>
        <label class="t-label muted"><span>Source</span><input class="t-body" name="s" placeholder="Where does this come from?"></label>
        <div class="pf-opts">${['Not sure', 'Fairly sure', 'Very sure'].map((c, i) => `<label class="pf-opt t-body"><input type="radio" name="conf" value="${c}"${i === 1 ? ' checked' : ''}> ${c}</label>`).join('')}</div>
        <div class="pf-row"><button class="btn btn--ring t-label" type="submit">Submit solve</button><span class="t-label muted">Pays ${eur(4.5)}</span></div></form>`,
        `<div class="pf-card"><h3 class="t-title">How blind solving works</h3><p class="t-body muted">You never see the author’s answer. We compare your answer with theirs, and a certifier decides.</p></div><div class="pf-card"><span class="t-label muted">Today</span><div class="t-headline">${p.solveIdx}</div><span class="t-label muted">items solved in this demo</span></div>`);
    }
    const c = D.CERT_ITEM;
    return wrap(`<div class="pf-quote"><span class="t-label muted">${esc(c.field)}</span><p class="t-title" style="margin-top:var(--s1)">${esc(c.q)}</p></div>
      <div class="pf-diff" style="margin:var(--s2) 0"><div class="pf-card"><span class="t-label muted">Author’s answer</span><p class="t-body">${esc(c.author)}</p></div><div class="pf-card"><span class="t-label muted">Blind solver’s answer</span><p class="t-body">${esc(c.solver)}</p></div></div>
      <div class="pf-card" style="margin-bottom:var(--s2)"><div class="pf-card__top"><span class="t-label muted">Agreement between the two answers</span><span class="t-label">${c.match}%</span></div><div class="pf-bar"><i style="width:${c.match}%"></i></div><p class="t-body muted">Source given: ${esc(c.source)}</p></div>
      <form class="pf-form" data-form="certify" novalidate><div class="pf-opts">${['Certify as correct', 'Send back with changes', 'Reject'].map((v, i) => `<label class="pf-opt t-body"><input type="radio" name="verdict" value="${v}"${i === 0 ? ' checked' : ''}> ${v}</label>`).join('')}</div>
      <label class="t-label muted"><span>Notes for the author</span><textarea class="t-body" name="n" rows="3" placeholder="What should they know?"></textarea></label>
      <div class="pf-row"><button class="btn btn--ring t-label" type="submit">Submit verdict</button><span class="t-label muted">Pays ${eur(14)}</span></div></form>`,
      `<div class="pf-card"><h3 class="t-title">Your checks</h3><ul class="pf-check"><li class="is-done t-body">The source exists</li><li class="is-done t-body">The two answers point the same way</li><li class="t-body">The reasoning holds in this jurisdiction</li></ul></div>`);
  }

  /* ---------- earnings ---------- */
  function vEarnings() {
    const p = me(), b = balances(p), weeks = [];
    for (let w = 7; w >= 0; w--) weeks.push(sum(p.tx.filter((t) => { const a = ageDays(t.date); return a >= w * 7 && a < w * 7 + 7; })));
    const max = Math.max(1, ...weeks);
    const chart = weeks.map((v, i) => `<div><i style="height:${Math.max(2, v / max * 100)}%" title="${eur(v)}"></i><span class="t-label">${i === 7 ? 'Now' : '−' + (7 - i) + 'w'}</span></div>`).join('');
    const st = { pending: ['Pending review', 'is-warn'], available: ['Available', 'is-ok'], paid: ['Paid out', ''] };
    return `${head('Earnings', eur(b.available + b.pending + b.paid), 'Everything you have earned, and where each euro is in the process.', `<button class="btn btn--ring btn--sm t-label" type="button" data-act="payout"${b.available <= 0 ? ' disabled' : ''}>Request payout</button>`)}
      <div class="pf-grid" style="margin-bottom:var(--s3)"><div class="pf-card pf-stat"><span class="t-label muted">Available</span><div class="t-headline">${eur(b.available)}</div><span class="t-label muted">Goes out with your next payout</span></div>
        <div class="pf-card pf-stat"><span class="t-label muted">Pending review</span><div class="t-headline">${eur(b.pending)}</div><span class="t-label muted">Waiting for a reviewer</span></div>
        <div class="pf-card pf-stat"><span class="t-label muted">Paid out</span><div class="t-headline">${eur(b.paid)}</div><span class="t-label muted">Sent to your bank account</span></div></div>
      <div class="pf-grid pf-grid--2" style="grid-template-columns:minmax(0,7fr) minmax(0,5fr)"><div class="pf-card"><h3 class="t-title">Last eight weeks</h3><div class="pf-chart">${chart}</div></div>
        <div class="pf-card"><h3 class="t-title">Payout details</h3><p class="t-body muted">Bank account ending 4821 (demo)</p><p class="t-label muted">Payouts go out on Fridays. Approved money is sent with the next one.</p>
          <ul class="pf-list">${p.payouts.slice(0, 3).map((x) => `<li><span class="t-body">${fdate(x.date)}</span><span class="t-body">${eur(x.amount)}</span></li>`).join('')}</ul></div></div>
      <section class="pf-sec"><h2 class="t-title">Activity</h2><div class="pf-card"><ul class="pf-list">${p.tx.map((t) => `<li><div><div class="t-body">${esc(t.desc)}</div><div class="t-label muted">${fdate(t.date)} · ${esc(t.type)}</div></div><div style="text-align:right"><div class="t-body">${eur(t.amount)}</div>${status(st[t.status][0], st[t.status][1])}</div></li>`).join('')}</ul></div></section>`;
  }

  /* ---------- inbox ---------- */
  function vInbox(sel) {
    const p = me(); const m = p.inbox.find((x) => x.id === sel) || p.inbox[0];
    if (m && m.unread) { m.unread = false; save(); }
    const list = p.inbox.map((x) => `<button class="pf-msg ${x.unread ? 'is-unread' : ''}" type="button" data-act="open-msg" data-id="${x.id}"${m && x.id === m.id ? ' aria-current="true"' : ''}><div class="pf-msg__top"><span class="t-label muted">${x.unread ? '<span class="pf-unread"></span>' : ''}${esc(x.from)}</span><span class="t-label muted">${fdate(x.date)}</span></div><div class="t-title">${esc(x.subject)}</div><div class="t-body muted">${esc(x.preview)}</div></button>`).join('');
    return `${head('Inbox', 'Messages', 'Feedback, approvals and updates from the review team.', `<button class="btn btn--line btn--sm t-label" type="button" data-act="read-all">Mark all as read</button>`)}
      <div class="pf-inbox"><div class="pf-msgs">${list || '<p class="t-body muted" style="padding:var(--s3)">Nothing here yet.</p>'}</div>
      <div class="pf-card">${m ? `<span class="t-label muted">${esc(m.from)} · ${fdate(m.date)}</span><h2 class="t-title">${esc(m.subject)}</h2><p class="t-body" style="max-width:60ch">${esc(m.body)}</p>` : ''}</div></div>`;
  }

  /* ---------- company ---------- */
  const BSTATUS = { scoping: ['Scoping', 'is-warn'], running: ['Running', 'is-ok'], delivered: ['Delivered', ''] };
  const briefPct = (b) => Math.round(b.progress.reduce((a, x) => a + x, 0) / b.progress.length);
  function vBriefs() {
    const bs = me().briefs;
    return `${head('Briefs', 'Your briefs', 'Tell us what you need. We split it into tasks and qualified people get to work.', '<a class="btn btn--ring btn--sm t-label" href="#/brief/new">New brief</a>')}
      <div class="pf-grid">${bs.map((b) => `<a class="pf-card" href="#/brief/${b.id}"><div class="pf-card__top"><span class="t-label muted">${esc(D.BRIEF_TYPES[b.type].title)}</span>${status(BSTATUS[b.status][0], BSTATUS[b.status][1])}</div><h3 class="t-title">${esc(b.title)}</h3><p class="t-body muted">${esc(b.goal)}</p>
        <div class="pf-card__foot" style="flex-direction:column;align-items:stretch"><div class="pf-bar"><i style="width:${b.status === 'scoping' ? 8 : briefPct(b)}%"></i></div><span class="t-label muted">${b.status === 'scoping' ? 'Plan ready for your approval' : briefPct(b) + '% complete'}</span></div></a>`).join('')}</div>`;
  }
  function vBriefNew() {
    const c = me(); if (!c.wiz) c.wiz = { step: 1, type: 'security', title: '', desc: '', deadline: '30 days', target: '', out: '', budget: 'Not sure yet', auth: false };
    const w = c.wiz, bar = [1, 2, 3, 4].map((i) => `<i class="${i <= w.step ? 'is-on' : ''}"></i>`).join('');
    const titles = ['What do you need?', 'Tell us about it', 'Scope and budget', 'Review and send'];
    let body = '';
    if (w.step === 1) body = `<div class="pf-opts">${Object.entries(D.BRIEF_TYPES).map(([k, t]) => `<label class="pf-opt t-body"><input type="radio" name="type" value="${k}"${w.type === k ? ' checked' : ''}><span><span class="t-title" style="display:block">${t.title}</span><span class="t-body muted">${t.blurb}</span></span></label>`).join('')}</div>`;
    if (w.step === 2) body = `<div class="pf-form"><label class="t-label muted"><span>Brief title</span><input class="t-body" name="title" value="${esc(w.title)}" placeholder="For example: Login review for our app"></label>
      <label class="t-label muted"><span>What should we find out?</span><textarea class="t-body" name="desc" placeholder="Describe the goal in a few sentences">${esc(w.desc)}</textarea></label>
      <label class="t-label muted"><span>When do you need results?</span><select class="t-body" name="deadline">${['2 weeks', '30 days', '60 days', 'No rush'].map((o) => `<option${w.deadline === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
      <div class="pf-drop t-body"><span class="t-title">Add files</span>Drop a spec, test plan or access notes here (demo: nothing is uploaded)</div></div>`;
    if (w.step === 3) body = `<div class="pf-form"><label class="t-label muted"><span>What should be tested? Link or name</span><input class="t-body" name="target" value="${esc(w.target)}" placeholder="staging.yourapp.example"></label>
      <label class="t-label muted"><span>What is off limits?</span><textarea class="t-body" name="out" rows="3" placeholder="Production data, other customers, anything that could take it down">${esc(w.out)}</textarea></label>
      <label class="t-label muted"><span>Budget range</span><select class="t-body" name="budget">${['Not sure yet', 'Under €2,000', '€2,000 to €5,000', 'Over €5,000'].map((o) => `<option${w.budget === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
      <label class="pf-opt t-body"><input type="checkbox" name="auth"${w.auth ? ' checked' : ''}> We own this, or we are allowed to have it tested, and we approve the scope above</label></div>`;
    if (w.step === 4) body = `<div class="pf-card"><ul class="pf-list"><li><span class="t-label muted">Type</span><span class="t-body">${D.BRIEF_TYPES[w.type].title}</span></li><li><span class="t-label muted">Title</span><span class="t-body">${esc(w.title || 'Untitled brief')}</span></li><li><span class="t-label muted">Results in</span><span class="t-body">${esc(w.deadline)}</span></li><li><span class="t-label muted">Target</span><span class="t-body">${esc(w.target || 'Not given')}</span></li><li><span class="t-label muted">Budget</span><span class="t-body">${esc(w.budget)}</span></li></ul></div><p class="t-body muted pf-note">Next we split your brief into tasks and show you the plan. You approve it before anyone starts.</p>`;
    return `${back('/briefs', 'Briefs')}${head('New brief', titles[w.step - 1], `Step ${w.step} of 4`)}
      <div style="max-width:720px"><div class="pf-wiz">${bar}</div><div data-form="wiz">${body}</div><p class="t-label muted auth__err" id="wiz-err" style="margin-top:var(--s2)"></p>
      <div class="pf-row" style="margin-top:var(--s3)">${w.step > 1 ? '<button class="btn btn--line t-label" type="button" data-act="wiz-back">Back</button>' : ''}<button class="btn btn--ring t-label" type="button" data-act="wiz-next">${w.step === 4 ? 'Send brief' : 'Continue'}</button></div></div>`;
  }
  const FINDINGS = [['High', 'Password reset link stays valid after use', 'Reproduced by two reviewers'], ['High', 'Session is not invalidated on logout', 'Reproduced, certified'], ['Medium', 'No rate limit on login attempts', 'Reproduced'], ['Low', 'Verbose error message reveals which emails exist', 'Awaiting reproduction']];
  function vBrief(id) {
    const b = me().briefs.find((x) => x.id === id); if (!b) return vBriefs();
    const t = D.BRIEF_TYPES[b.type], tasks = t.tasks;
    const steps = ['Brief sent', 'Plan prepared', 'Plan approved', 'Running', 'Delivered'], at = { scoping: 1, running: 3, delivered: 4 }[b.status];
    const rail = steps.map((s, i) => `<li class="${i <= at - (b.status === 'scoping' ? 1 : 0) && !(b.status === 'scoping' && i === 1) ? 'is-done' : i === at ? 'is-now' : ''}"><span class="pf-dot">${i < at || b.status === 'delivered' ? '' : i + 1}</span><div class="t-body">${s}</div></li>`).join('');
    const hrs = tasks.reduce((a, x) => a + x.n * x.h, 0), ppl = tasks.reduce((a, x) => a + x.n, 0);
    const rows = tasks.map((x, i) => `<div class="pf-tree__row"><span class="t-body">${esc(x.t)}</span><span class="t-label muted">${esc(x.who)}</span><span class="t-body">${x.n}</span><span class="t-body">${x.n * x.h}h</span><div>${b.status === 'scoping' ? '<span class="t-label muted">Not started</span>' : `<div class="pf-bar"><i style="width:${b.progress[i] ?? 0}%"></i></div>`}</div></div>`).join('');
    const f = b.findings;
    const results = b.status !== 'scoping' && f ? `<section class="pf-sec"><h2 class="t-title">Findings so far</h2><div class="pf-grid" style="margin-bottom:var(--s2)">${[['High', f.high], ['Medium', f.medium], ['Low', f.low]].map(([l, n]) => `<div class="pf-card pf-stat"><span class="t-label muted">${l}</span><div class="t-headline">${n}</div></div>`).join('')}</div>
      <div class="pf-card"><ul class="pf-list">${FINDINGS.map((x) => `<li><div><div class="t-body">${x[1]}</div><div class="t-label muted">${x[2]}</div></div>${tag(x[0])}</li>`).join('')}</ul></div></section>` : '';
    const act = b.status === 'scoping' ? '<button class="btn btn--ring btn--sm t-label" type="button" data-act="approve-plan" data-id="' + b.id + '">Approve plan</button>' : b.status === 'delivered' ? '<span class="t-label muted">Final report ready (demo)</span>' : status('In progress', 'is-ok');
    return `${back('/briefs', 'Briefs')}${head(t.title, b.title, esc(b.goal), act)}
      <div class="pf-work"><div><h2 class="t-title" style="margin-bottom:var(--s1)">How we split your brief</h2><p class="t-body muted" style="margin-bottom:var(--s2)">${ppl} people, about ${hrs} hours of work in ${tasks.length} tasks. Each task goes to people who hold the right qualification.</p>
        <div class="pf-tree"><div class="pf-tree__row is-head t-label"><span>Task</span><span>Who</span><span>People</span><span>Effort</span><span>Progress</span></div>${rows}</div>
        <p class="t-label muted pf-note">${b.status === 'scoping' ? 'Quote: confirmed when you approve the plan (demo).' : 'Plan approved.'}</p>${results}</div>
        <aside><div class="pf-card"><h3 class="t-title">Status</h3><ol class="pf-track">${rail}</ol></div><div class="pf-card" style="margin-top:var(--s3)"><span class="t-label muted">Results in</span><div class="t-title">${esc(b.deadline)}</div></div></aside></div>`;
  }

  /* ---------- static pages ---------- */
  function vProfile() {
    const pr = persona(), p = me();
    const q = p.quals ? p.quals.filter((x) => x.status === 'qualified') : [];
    return `${head('Profile', pr.name, esc(pr.role))}
      <div class="pf-grid pf-grid--2"><div class="pf-card"><h3 class="t-title">Details</h3><ul class="pf-list"><li><span class="t-label muted">Name</span><span class="t-body">${esc(pr.name)}</span></li><li><span class="t-label muted">Email</span><span class="t-body">name@example.com</span></li><li><span class="t-label muted">Language</span><span class="t-body">English</span></li><li><span class="t-label muted">Payout</span><span class="t-body">Bank account ending 4821</span></li></ul></div>
      <div class="pf-card"><h3 class="t-title">Qualifications</h3>${q.length ? `<ul class="pf-list">${q.map((x) => `<li><span class="t-body">${esc(x.title)}</span>${status('Qualified', 'is-ok')}</li>`).join('')}</ul>` : '<p class="t-body muted">Qualifications appear here once you are approved.</p>'}</div></div>`;
  }
  const vConduct = () => `${head('Code of conduct', 'How we work together', 'Short and plain. Demo text, to be finalised.')}<div class="pf-card" style="max-width:760px"><ul class="pf-steps">${['Do the work yourself. Do not pass tasks to others, and do not paste in text you did not write unless a project says you can.', 'Keep task content confidential. What you see in a project stays in the project.', 'Only test what is in scope. If you reach personal data or something outside the scope, stop and tell us.', 'Be honest about your time and your expertise.', 'Treat reviewers and other members with respect. Feedback is there to help.'].map((x) => `<li class="t-body">${x}</li>`).join('')}</ul></div>`;
  const vFaq = () => `${head('FAQ', 'Questions people ask', 'Demo answers, to be finalised.')}<div style="max-width:760px">${D.FAQ.map(([q, a]) => `<details><summary class="t-title">${esc(q)}</summary><p class="t-body">${esc(a)}</p></details>`).join('')}</div>`;
  const vSupport = () => `${head('Support', 'We are here to help', 'Send us a question and we will answer in your inbox.')}<div class="pf-grid pf-grid--2" style="grid-template-columns:minmax(0,7fr) minmax(0,5fr)"><form class="pf-form pf-card" data-form="support" novalidate><label class="t-label muted"><span>Topic</span><select class="t-body" name="topic"><option>Payments</option><option>My application</option><option>A project</option><option>Something else</option></select></label><label class="t-label muted"><span>Message</span><textarea class="t-body" name="m" rows="5" placeholder="How can we help?"></textarea></label><button class="btn btn--ring t-label" type="submit">Send message</button></form>
    <div class="pf-card"><h3 class="t-title">Quick answers</h3><p class="t-body muted">Most questions are answered in the FAQ: payments, review times and qualifications.</p><div class="pf-card__foot"><a class="btn btn--line btn--sm t-label" href="#/faq">Open FAQ</a></div></div></div>`;

  /* ---------- router ---------- */
  function defaultRoute() { const k = persona().kind; return k === 'company' ? '/briefs' : k === 'applicant' ? '/status' : '/projects'; }
  function view() {
    const [a, b] = (location.hash.slice(2) || '').split('/'), k = persona().kind;
    const W = ['projects', 'project', 'task', 'earnings'], C = ['briefs', 'brief'];
    if (!a) return go(defaultRoute()), '';
    if (k === 'applicant' && (W.includes(a) || C.includes(a))) { toast('Available once your application is approved.'); location.replace('#/status'); return vStatus(); }
    if (k === 'company' && (W.includes(a) || a === 'status')) { location.replace('#/briefs'); return vBriefs(); }
    if (k === 'worker' && (C.includes(a) || a === 'status')) { location.replace('#/projects'); return vProjects(); }
    switch (a) {
      case 'status': return vStatus();
      case 'projects': return vProjects(b || 'projects');
      case 'project': return vProject(b);
      case 'task': return vTask(b);
      case 'earnings': return vEarnings();
      case 'inbox': return vInbox(b);
      case 'briefs': return vBriefs();
      case 'brief': return b === 'new' ? vBriefNew() : vBrief(b);
      case 'profile': return vProfile();
      case 'conduct': return vConduct();
      case 'faq': return vFaq();
      case 'support': return vSupport();
      default: return vProjects();
    }
  }
  function render() {
    const v = view(); if (v === '') return;
    $('#app').innerHTML = shell(v);
    document.title = 'Demo platform — PALECX';
  }
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });

  /* ---------- actions ---------- */
  function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="pf-modal__box" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; const f = $('input,textarea,button', m); if (f) f.focus(); }
  const closeModal = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
  function approveAll() {
    const p = me(); let n = 0;
    (p.tx || []).forEach((t) => { if (t.status === 'pending') { t.status = 'available'; n++; } });
    (p.time || []).forEach((e) => { e.status = 'approved'; });
    (p.quals || []).forEach((q) => { if (q.status === 'review') { q.status = 'qualified'; n++; if (q.title === 'Medicine drafter' && p.projects['med-draft'] === 'locked') p.projects['med-draft'] = 'open'; } });
    if (n) addMsg(p, 'Review team', 'Your pending work was approved', 'A reviewer approved your pending items. The money now shows as Available in Earnings.');
    save(); toast(n ? 'Pending work approved.' : 'Nothing pending right now.'); render();
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.pf-me')) { const m = $('#menu'); if (m && !m.hidden) { m.hidden = true; $('[data-act=menu]').setAttribute('aria-expanded', 'false'); } }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, id = el.dataset.id, p = me();
    switch (act) {
      case 'menu': { const m = $('#menu'); m.hidden = !m.hidden; el.setAttribute('aria-expanded', String(!m.hidden)); break; }
      case 'persona': S.persona = id; save(); location.hash = defaultRoute(); render(); scrollTo(0, 0); break;
      case 'reset': S = fresh(); save(); location.hash = defaultRoute(); render(); toast('Demo reset.'); break;
      case 'approve': approveAll(); break;
      case 'advance': if (S.stage < 5) { S.stage++; const done = S.stage >= 5; addMsg(S.p.applicant, 'PALECX', done ? 'You are approved' : 'Review update: ' + STAGES[S.stage - 1][0], done ? 'Your exam passed review and your qualifications are approved. You can now open the platform and pick a project.' : 'Your application moved to the next step: ' + STAGES[S.stage - 1][0] + '.'); save(); render(); } else toast('Already approved.'); break;
      case 'enter': S.persona = 'drafter'; save(); break;
      case 'advance-brief': { const b = S.p.company.briefs.find((x) => x.status === 'scoping') || S.p.company.briefs.find((x) => x.status === 'running'); if (!b) { toast('All briefs are delivered.'); break; }
        if (b.status === 'scoping') { b.status = 'running'; b.progress = D.BRIEF_TYPES[b.type].tasks.map(() => 0); b.findings = { high: 0, medium: 0, low: 0 }; } else { b.progress = b.progress.map((x) => Math.min(100, x + 35)); b.findings = { high: b.findings.high + 1, medium: b.findings.medium + 2, low: b.findings.low + 2 }; if (b.progress.every((x) => x >= 100)) { b.status = 'delivered'; addMsg(S.p.company, 'PALECX', `${b.title}: final report ready`, 'All tasks are done and every finding was reproduced and certified. Your report is ready.'); } }
        save(); render(); break; }
      case 'join': p.projects[id] = 'active'; addMsg(p, 'Projects', 'You joined ' + D.PROJECTS[id].title, 'Welcome to the project. Open it under Projects to read the brief' + (D.PROJECTS[id].kind === 'hourly' ? ' and report your time as you work.' : ' and start working.')); save(); toast('You joined the project.'); render(); break;
      case 'apply-qual': { const q = p.quals.find((x) => x.id === id); q.status = 'review'; q.note = 'Submitted, in review'; addMsg(p, 'Review team', 'We got your application: ' + q.title, 'We will review it and write back here. Use Approve pending in the demo bar to see the next step.'); save(); toast('Application sent.'); render(); break; }
      case 'survey': { const s = D.SURVEYS.find((x) => x.id === id); modal(`<form class="pf-form" data-form="survey" data-id="${id}" novalidate><h2 class="t-title">${esc(s.title)}</h2><p class="t-label muted">${s.time} · ${s.free ? 'Free' : eur(s.pay)}</p>
        <div class="pf-opts"><span class="t-label muted">How often do you work on tasks like this?</span>${['Daily', 'Weekly', 'Now and then'].map((o, i) => `<label class="pf-opt t-body"><input type="radio" name="o" value="${o}"${i === 1 ? ' checked' : ''}> ${o}</label>`).join('')}</div>
        <label class="t-label muted"><span>Anything we should know?</span><textarea class="t-body" name="t" rows="3"></textarea></label><div class="pf-row"><button class="btn btn--ring t-label" type="submit">Send answers</button><button class="btn btn--line t-label" type="button" data-act="close">Cancel</button></div></form>`); break; }
      case 'close': closeModal(); break;
      case 'timer-start': p.timer = { start: Date.now(), projectId: id }; save(); render(); break;
      case 'timer-stop': { const m = Math.max(1, Math.ceil((Date.now() - p.timer.start) / 60000)); const pid = p.timer.projectId; p.timer = null; logTime(pid, m, new Date().toISOString(), 'Timer'); render(); break; }
      case 'payout': { const b = balances(p); p.tx.forEach((t) => { if (t.status === 'available') t.status = 'paid'; }); p.payouts.unshift({ date: new Date().toISOString(), amount: b.available }); addMsg(p, 'Payments', 'Payout on its way', `We are sending ${eur(b.available)} to your bank account. It can take one to three working days to arrive.`); save(); toast(`Payout of ${eur(b.available)} requested.`); render(); break; }
      case 'open-msg': go('/inbox/' + id); break;
      case 'read-all': p.inbox.forEach((m) => { m.unread = false; }); save(); render(); break;
      case 'wiz-back': p.wiz.step--; save(); render(); break;
      case 'wiz-next': wizNext(); break;
      case 'approve-plan': { const b = p.briefs.find((x) => x.id === id); b.status = 'running'; b.progress = D.BRIEF_TYPES[b.type].tasks.map(() => 0); b.findings = { high: 0, medium: 0, low: 0 }; addMsg(p, 'PALECX', 'Plan approved: ' + b.title, 'Thanks. Qualified people are being matched to your tasks and work starts now.'); save(); toast('Plan approved. Work is starting.'); render(); break; }
    }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); const m = $('#menu'); if (m) m.hidden = true; } });
  $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') closeModal(); });

  function wizSync() {
    const w = me().wiz, f = $('[data-form=wiz]'); if (!f) return;
    $$('input,textarea,select', f).forEach((el) => { if (el.type === 'radio') { if (el.checked) w[el.name] = el.value; } else if (el.type === 'checkbox') w[el.name] = el.checked; else w[el.name] = el.value; });
    save();
  }
  function wizNext() {
    const p = me(), w = p.wiz; wizSync();
    const err = $('#wiz-err');
    if (w.step === 2 && !w.title.trim()) return fail(err, 'Give your brief a title.');
    if (w.step === 3 && !w.auth) return fail(err, 'Please confirm that you own or may test this.');
    if (w.step < 4) { w.step++; save(); render(); return; }
    const t = D.BRIEF_TYPES[w.type];
    const b = { id: 'b' + Date.now(), title: w.title.trim(), type: w.type, status: 'scoping', created: 0, deadline: w.deadline, goal: w.desc.trim() || t.blurb, progress: t.tasks.map(() => 0), findings: null };
    p.briefs.unshift(b); p.wiz = null;
    addMsg(p, 'PALECX', 'We got your brief: ' + b.title, 'Thanks. We split your brief into tasks and prepared a plan. Open the brief to review and approve it.');
    save(); toast('Brief sent. Your plan is ready.'); location.hash = '/brief/' + b.id;
  }
  function fail(el, msg) { el.textContent = msg; }

  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form]'); if (!f) return;
    e.preventDefault();
    const fd = new FormData(f), p = me(), kind = f.dataset.form;
    if (kind === 'time') {
      const h = parseFloat(fd.get('hours'));
      if (!h || h <= 0) { const i = f.elements.hours; i.setAttribute('aria-invalid', 'true'); i.focus(); return; }
      logTime(fd.get('project'), Math.round(h * 60), new Date(fd.get('date') || Date.now()).toISOString(), String(fd.get('note') || '').slice(0, 120));
      render();
    } else if (kind === 'draft') {
      addTx(p, 'Law draft: new item', 'Item', 9); addMsg(p, 'Review team', 'Draft received', 'Your draft is in the queue for a blind solve. We will tell you when it is accepted.');
      save(); toast('Submitted for blind solve. ' + eur(9) + ' pending.'); render();
    } else if (kind === 'solve') {
      if (!String(fd.get('a')).trim()) { f.elements.a.setAttribute('aria-invalid', 'true'); f.elements.a.focus(); return; }
      addTx(p, 'Blind solve: law item', 'Item', 4.5); p.solveIdx++; save(); toast('Solve submitted. ' + eur(4.5) + ' pending.'); render();
    } else if (kind === 'certify') {
      addTx(p, 'Certified: law item', 'Item', 14); save(); toast('Verdict submitted. ' + eur(14) + ' pending.'); render();
    } else if (kind === 'survey') {
      const s = D.SURVEYS.find((x) => x.id === f.dataset.id); p.surveys[s.id] = true;
      if (!s.free) addTx(p, 'Survey: ' + s.title, 'Survey', s.pay);
      addMsg(p, 'Projects', 'Thanks for the survey', s.free ? 'Your answers help us choose better projects for you.' : 'Thanks. Once we have read your answers the payment moves to Available.');
      closeModal(); save(); toast('Thanks for your answers.'); render();
    } else if (kind === 'support') {
      if (!String(fd.get('m')).trim()) { f.elements.m.setAttribute('aria-invalid', 'true'); f.elements.m.focus(); return; }
      addMsg(p, 'Support', 'We got your message', 'Thanks for writing. We will reply here as soon as we can.'); save(); toast('Message sent.'); f.reset();
    }
  });
  document.addEventListener('input', (e) => {
    e.target.removeAttribute && e.target.removeAttribute('aria-invalid');
    const f = e.target.closest('[data-form]'); if (!f) return;
    if (f.dataset.form === 'draft') {
      const v = (n) => f.elements[n].value.trim(), ok = { q: v('q').length >= 30, a: v('a').length >= 20, s: v('s').length >= 3, c: f.elements.c.checked };
      $$('#draft-checks li').forEach((li) => li.classList.toggle('is-done', ok[li.dataset.c]));
      $('[data-submit]', f).disabled = !(ok.q && ok.a && ok.s && ok.c);
    }
    if (f.dataset.form === 'wiz') wizSync();
  });
  document.addEventListener('change', (e) => { const f = e.target.closest('[data-form=wiz]'); if (f) wizSync(); });

  if (!location.hash) location.replace('#' + defaultRoute());
  render();
})();
