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
  const KEY = 'palecx-demo-v3';
  function fresh() {
    const S = { persona: 'drafter', stage: 1, p: {} };
    ['drafter', 'solver', 'expert'].forEach((id) => {
      const tx = D.TX[id].map((t, i) => ({ id: id + 't' + i, ...t, date: D.day(t.age) }));
      const paid = tx.filter((t) => t.status === 'paid').reduce((a, t) => a + t.amount, 0);
      S.p[id] = {
        projects: { ...D.WORKERS[id].projects }, quals: D.QUALS[id].map((q) => ({ ...q })),
        inbox: D.INBOX[id].map((m) => ({ ...m, date: D.day(m.age) })), tx,
        payouts: [{ date: D.day(5), amount: paid }], time: [], surveys: {}, timer: null, solveIdx: 0,
        pinned: Object.fromEntries(Object.entries(D.WORKERS[id].projects).filter(([, s]) => s === 'active').map(([k]) => [k, true])),
      };
    });
    S.p.applicant = { inbox: D.INBOX.applicant.map((m) => ({ ...m, date: D.day(m.age) })) };
    S.p.company = {
      inbox: D.INBOX.company.map((m) => ({ ...m, date: D.day(m.age) })),
      briefs: D.BRIEFS.map((b) => ({ ...b, progress: [...b.progress], findings: b.findings ? { ...b.findings } : null })),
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

  /* ---------- helpers ---------- */
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 3000);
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
  const ST = { active: ['Active', 'st-ok'], open: ['Open', ''], applied: ['Applied', 'st-mute'], locked: ['Locked', 'st-mute'], qualified: ['Qualified', 'st-ok'], review: ['In review', 'st-mute'], pending: ['Pending', 'st-mute'], available: ['Available', ''], paid: ['Paid', 'st-mute'], approved: ['Approved', 'st-ok'], done: ['Done', 'st-ok'] };
  const st = (k) => `<span class="t-body ${ST[k][1]}">${ST[k][0]}</span>`;
  const h1 = (title, right = '') => `<header class="pf-h"><h1 class="t-headline">${esc(title)}</h1>${right ? `<div class="pf-actions">${right}</div>` : ''}</header>`;
  const back = (href, txt) => `<a class="pf-back t-body" href="#${href}">&larr; ${esc(txt)}</a>`;
  const btn = (txt, act, id = '', cls = '') => `<button class="pf-btn ${cls}" type="button" data-act="${act}"${id ? ` data-id="${id}"` : ''}>${txt}</button>`;
  const head = (cols, cls = '') => `<div class="pf-r is-head t-label ${cls}">${cols.map((c) => `<span>${c}</span>`).join('')}</div>`;

  /* ---------- shell ---------- */
  function shell(view) {
    const pr = persona(), p = me(), n = unread(p), cur = location.hash.slice(2).split('/')[0] || '';
    const seg = Object.values(D.PERSONAS).map((x) => `<button class="t-body" type="button" role="menuitemradio" data-act="persona" data-id="${x.id}" aria-pressed="${x.id === S.persona}">${esc(x.short)}</button>`).join('');
    const demoAct = pr.kind === 'applicant' ? ['advance', 'Next review step'] : pr.kind === 'company' ? ['advance-brief', 'Advance a brief'] : ['approve', 'Approve pending'];
    const cur1 = (k) => (cur === k || (k === 'projects' && ['project', 'task'].includes(cur)) || (k === 'briefs' && cur === 'brief') ? ' aria-current="page"' : '');
    const inbox = `<a class="t-body" href="#/inbox"${cur1('inbox')}>Inbox${n ? `<span class="pf-n pf-num">${n}</span>` : ''}</a>`;
    const nav = pr.kind === 'company' ? `<a class="t-body" href="#/briefs"${cur1('briefs')}>Briefs</a>${inbox}`
      : pr.kind === 'applicant' ? `<a class="t-body" href="#/status"${cur1('status')}>Status</a><span class="t-body is-locked">Projects</span><span class="t-body is-locked">Earnings</span>${inbox}`
      : `<a class="t-body" href="#/projects"${cur1('projects')}>Projects</a><a class="t-body" href="#/earnings"${cur1('earnings')}>Earnings</a>${inbox}`;
    return `
      <div class="pf-dm"><button class="pf-dm__btn t-body" type="button" data-act="demo-menu" aria-haspopup="menu" aria-expanded="false">Demo</button>
        <div class="pf-dm__menu" id="dm" role="menu" hidden><p class="t-label">View as</p>${seg}<hr>
          <button class="t-body" type="button" data-act="${demoAct[0]}">${demoAct[1]}</button><button class="t-body" type="button" data-act="reset">Reset demo</button></div></div>
      <aside class="pf-side">
        <a class="pf-brand" href="#/"><img src="assets/logo.png" alt="PALECX" width="28" height="28"><span class="t-label">PALECX</span></a>
        <nav class="pf-nav" aria-label="Main">${nav}</nav>
        <div class="pf-me"><button class="pf-me__btn" type="button" data-act="menu" aria-haspopup="menu" aria-expanded="false"><span class="pf-av">${esc(pr.initials)}</span><span class="pf-me__t"><span class="t-body">${esc(pr.name)}</span><span class="t-label muted">${esc(pr.short)}</span></span></button>
          <div class="pf-menu" id="menu" role="menu" hidden>
            <a class="t-body" href="#/profile" role="menuitem">Profile</a><a class="t-body" href="#/conduct" role="menuitem">Code of conduct</a>
            <a class="t-body" href="datenschutz.html" target="_blank" rel="noopener" role="menuitem">Privacy policy</a>
            <a class="t-body" href="#/support" role="menuitem">Support</a><a class="t-body" href="#/faq" role="menuitem">FAQ</a><hr>
            <a class="t-body" href="signin.html" role="menuitem">Log out</a></div></div>
      </aside>
      <main class="pf-main" id="view" tabindex="-1">${view}</main>`;
  }

  /* ---------- applicant ---------- */
  const STAGES = ['Exam submitted', 'Automatic checks', 'Expert review', 'Qualification check', 'Decision'];
  const STAGE_NOTE = ['Received', 'Checking answers for completeness and format', 'A reviewer is reading your answers', 'Matching your results to qualifications', 'Final sign-off'];
  function vStatus() {
    const s = S.stage, done = s >= 5, pct = [20, 40, 60, 80, 90, 100][Math.min(s, 5)];
    const ring = STAGES.map((l, i) => `<circle class="pf-seg ${i < s ? 'is-done' : i === s ? 'is-now' : ''}" cx="100" cy="100" r="86" pathLength="360" stroke-dasharray="64 296" transform="rotate(${-90 + 72 * i + 4} 100 100)" style="--i:${i}"/>`).join('');
    const by = new Date(Date.now() + 3 * 864e5).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const centre = done
      ? `<svg class="pf-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span class="t-label muted">Approved</span>`
      : `<span class="pf-gauge__n">${pct}<small>%</small></span><span class="t-label muted">${esc(STAGES[s])}</span>`;
    const nodes = STAGES.map((l, i) => {
      const k = i < s ? 'is-done' : i === s ? 'is-now' : '';
      return `<li class="${k}"><span class="pf-node" aria-hidden="true"></span><div><div class="pf-pipe__t"><span class="t-body">${l}</span><span class="t-body ${i < s ? 'st-ok' : 'st-mute'}">${i < s ? 'Done' : i === s ? 'In progress' : 'Waiting'}</span></div>${i === s ? `<p class="t-body pf-sub">${STAGE_NOTE[i]}</p><span class="pf-scan" aria-hidden="true"></span>` : ''}</div></li>`;
    }).join('');
    const unlocked = done ? `<div class="pf-sec"><p class="t-label muted" style="margin-bottom:var(--s2)">Unlocked</p><ul class="pf-ul"><li class="is-done t-body">Security testing (basics)</li><li class="is-done t-body">Product testing (basics)</li></ul></div>` : '';
    return `${h1(done ? 'You are approved' : 'Reviewing your exam', done ? '<a class="pf-btn" href="#/projects" data-act="enter">Go to projects</a>' : '')}
      <p class="pf-meta t-body">${done ? 'Your qualifications are unlocked and projects are open to you.' : `Result expected by ${by}`}</p>
      <div class="pf-status">
        <div class="pf-gauge${done ? ' is-done' : ''}"><svg viewBox="0 0 200 200" aria-hidden="true">${done ? '' : '<circle class="pf-sweep" cx="100" cy="100" r="96" pathLength="360" stroke-dasharray="18 342"/>'}<circle class="pf-track0" cx="100" cy="100" r="86"/>${ring}</svg>
          <div class="pf-gauge__c" role="img" aria-label="${pct} percent, ${done ? 'approved' : STAGES[s]}">${centre}</div></div>
        <div><ol class="pf-pipe">${nodes}</ol>${unlocked}</div>
      </div>`;
  }

  /* ---------- worker: projects ---------- */
  let pq = '', fopen = false, pfil = { status: 'all', field: 'all', type: 'all' };
  const ICON = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    filter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>',
  };
  const daysFrom = (n) => new Date(Date.now() + n * 864e5).toISOString();
  function projRow(id, s) {
    const pr = D.PROJECTS[id], dt = D.DATES[id] || { created: 0, expires: 30 }, p = me(), pinned = !!(p.pinned && p.pinned[id]);
    const pay = pr.kind === 'hourly' ? `${eur(persona().rate)} / h` : pr.pay.replace(/ per .*/, ' / item');
    const q = [pr.title, pr.field, ST[s][0], pay, pr.kind === 'hourly' ? 'hourly' : 'per item'].join(' ').toLowerCase();
    return `<div class="pf-r pf-r--proj ${s === 'locked' ? 'is-dim' : ''}" data-proj="${id}" data-s="${s}" data-field="${esc(pr.field)}" data-type="${pr.kind === 'hourly' ? 'hourly' : 'item'}" data-q="${esc(q)}">
      <a class="pf-ptitle t-body" href="#/project/${id}">${esc(pr.title)}</a>
      <span class="t-body pf-sub">${esc(pr.field)}</span>
      <span class="t-body pf-sub" data-l="Created">${fdate(daysFrom(-dt.created))}</span>
      <span class="t-body pf-sub" data-l="Expires" title="Expires in ${dt.expires} days">${fdate(daysFrom(dt.expires))}</span>
      <span class="pf-num">${esc(pay)}</span>${st(s)}
      <button class="pf-star" type="button" data-act="pin" data-id="${id}" aria-pressed="${pinned}" aria-label="${pinned ? 'Unpin' : 'Pin'} ${esc(pr.title)}">${ICON.star}</button></div>`;
  }
  function projList(p) {
    const pinned = Object.keys(p.pinned || {}).filter((id) => p.pinned[id] && p.projects[id]);
    const rows = (ids) => ids.map((id) => projRow(id, p.projects[id])).join('');
    const sec = (title, ids) => ids.length ? `<div class="pf-sec"><p class="t-label muted">${title}</p><div class="pf-rows">${rows(ids)}</div></div>` : '';
    const rest = (k) => Object.keys(p.projects).filter((id) => p.projects[id] === k && !pinned.includes(id));
    return `<div id="plist">${head(['Project', 'Field', 'Created', 'Expires', 'Pay', 'Status', ''], 'pf-r--proj')}${sec('Pinned', pinned)}${sec('Active', rest('active'))}${sec('Open', rest('open'))}${sec('Locked', rest('locked'))}<p class="t-body pf-sub pf-empty" id="pempty" hidden>No projects match your search.</p></div>`;
  }
  function toolbar(p) {
    const fields = [...new Set(Object.keys(p.projects).map((id) => D.PROJECTS[id].field))];
    const grp = (k, label, opts) => `<div class="pf-fg"><p class="t-label muted">${label}</p>${opts.map(([v, l]) => `<button class="pf-opt t-body" type="button" role="menuitemradio" data-act="filter-set" data-id="${k}:${esc(v)}" aria-pressed="${pfil[k] === v}">${esc(l)}</button>`).join('')}</div>`;
    return `<div class="pf-tools"><label class="pf-search">${ICON.search}<input data-search type="search" placeholder="Search projects" value="${esc(pq)}" autocomplete="off" aria-label="Search projects"><kbd aria-hidden="true">/</kbd></label>
      <div class="pf-fil"><button class="pf-btn pf-btn--ghost pf-fbtn" type="button" data-act="filter-toggle" aria-haspopup="menu" aria-expanded="false">${ICON.filter}<span>Filter</span><span class="pf-fcount" hidden></span></button>
        <div class="pf-fmenu" id="fil" role="menu" hidden>${grp('status', 'Status', [['all', 'All'], ['active', 'Active'], ['open', 'Open'], ['locked', 'Locked']])}${grp('field', 'Field', [['all', 'All'], ...fields.map((f) => [f, f])])}${grp('type', 'Pay', [['all', 'All'], ['item', 'Per item'], ['hourly', 'Hourly']])}
          <button class="pf-text t-body" type="button" data-act="filter-clear">Clear filters</button></div></div></div>`;
  }
  function applyList() {
    const root = $('#plist'); if (!root) return;
    const q = pq.trim().toLowerCase(); let shown = 0;
    $$('[data-proj]', root).forEach((r) => {
      const ok = (!q || r.dataset.q.includes(q)) && (pfil.status === 'all' || r.dataset.s === pfil.status) && (pfil.field === 'all' || r.dataset.field === pfil.field) && (pfil.type === 'all' || r.dataset.type === pfil.type);
      r.hidden = !ok; if (ok) shown++;
    });
    $$('.pf-sec', root).forEach((s) => { s.hidden = !$$('[data-proj]:not([hidden])', s).length; });
    const e = $('#pempty'); if (e) e.hidden = shown > 0;
    const n = ['status', 'field', 'type'].filter((k) => pfil[k] !== 'all').length, c = $('.pf-fcount');
    if (c) { c.textContent = n ? String(n) : ''; c.hidden = !n; }
    $$('[data-act=filter-set]').forEach((b) => { const [k, v] = b.dataset.id.split(':'); b.setAttribute('aria-pressed', String(pfil[k] === v)); });
  }
  function vProjects(sub = 'projects') {
    const p = me();
    const tabs = [['projects', 'Projects'], ['qualifications', 'Qualifications'], ['surveys', 'Surveys'], ['time', 'Time']].map(([k, l]) => `<a class="t-body" href="#/projects/${k}"${k === sub ? ' aria-current="page"' : ''}>${l}</a>`).join('');
    const cm = mkey(Date.now()), qd = p.quals.filter((q) => q.status === 'qualified').length;
    const stats = `<div class="pf-stats pf-stats--4"><div><span class="t-label muted">Tasks this month</span><span class="pf-num">${p.tx.filter((t) => mkey(t.date) === cm).length}</span></div><div><span class="t-label muted">In review</span><span class="pf-num">${p.tx.filter((t) => t.status === 'pending').length}</span></div><div><span class="t-label muted">Open projects</span><span class="pf-num">${Object.values(p.projects).filter((s) => s === 'open').length}</span></div><div><span class="t-label muted">Qualifications</span><span class="pf-num">${qd} of ${p.quals.length}</span></div></div>`;
    let body = '';
    if (sub === 'projects') {
      body = toolbar(p) + projList(p);
    } else if (sub === 'qualifications') {
      body = `<div class="pf-rows">${head(['Qualification', 'Field', '', ''])}${p.quals.map((q) => `<div class="pf-r ${q.status === 'locked' ? 'is-dim' : ''}"><div><div class="t-body">${esc(q.title)}</div><div class="t-body pf-sub">${esc(q.note)}</div></div><span class="t-body pf-sub">${esc(q.field)}</span><span></span>${q.status === 'open' ? btn('Apply', 'apply-qual', q.id, 'pf-btn--ghost pf-btn--sm') : st(q.status)}</div>`).join('')}</div>`;
    } else if (sub === 'surveys') {
      body = `<div class="pf-rows">${head(['Survey', 'Length', 'Pay', ''])}${D.SURVEYS.map((s) => `<div class="pf-r"><span class="t-body">${esc(s.title)}</span><span class="t-body pf-sub">${s.time}</span><span class="pf-num">${s.free ? '–' : eur(s.pay)}</span>${p.surveys[s.id] ? st('done') : btn('Start', 'survey', s.id, 'pf-btn--ghost pf-btn--sm')}</div>`).join('')}</div>`;
    } else body = vTimePanel(null);
    return `${h1('Projects')}${stats}<nav class="pf-tabs2" aria-label="Sections">${tabs}</nav>${body}`;
  }

  /* ---------- time ---------- */
  const clockTxt = (start) => { const s = Math.floor((Date.now() - start) / 1000); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
  setInterval(() => { const c = $('#clock'), t = me() && me().timer; if (c && t) c.textContent = clockTxt(t.start); }, 1000);
  function vTimePanel(projectId) {
    const p = me(), tm = p.timer, rate = persona().rate;
    const act = Object.entries(p.projects).filter(([id, s]) => D.PROJECTS[id].kind === 'hourly' && s === 'active');
    const log = p.time.filter((e) => !projectId || e.projectId === projectId);
    const tot = log.reduce((a, e) => a + e.minutes, 0);
    if (!act.length) return `<p class="t-body pf-sub">Join an hourly project to report time.</p>`;
    const pid = tm ? tm.projectId : (projectId || act[0][0]);
    const sel = projectId ? `<input type="hidden" name="project" value="${projectId}">` : `<label class="pf-f"><span class="t-label">Project</span><select name="project">${act.map(([id]) => `<option value="${id}">${esc(D.PROJECTS[id].title)}</option>`).join('')}</select></label>`;
    return `<div class="pf-tline"><div class="pf-timer" id="clock">${tm ? clockTxt(tm.start) : '00:00:00'}</div>${tm ? btn('Stop and save', 'timer-stop') : btn('Start timer', 'timer-start', pid)}</div>
      <form class="pf-form" data-form="time" novalidate style="margin-bottom:var(--s4)">${sel}<div class="pf-2"><label class="pf-f"><span class="t-label">Date</span><input type="date" name="date" value="${todayISO()}" max="${todayISO()}"></label><label class="pf-f"><span class="t-label">Hours</span><input type="number" name="hours" min="0.25" max="12" step="0.25" placeholder="1.5"></label></div>
        <label class="pf-f"><span class="t-label">Note</span><input name="note" placeholder="What did you work on?"></label><div><button class="pf-btn pf-btn--ghost" type="submit">Add time</button></div></form>
      <p class="t-label muted">Log · ${dur(tot)} · ${eur(tot / 60 * rate)}</p>
      <div class="pf-rows">${log.length ? log.map((e) => `<div class="pf-r pf-r--time"><span class="t-body pf-sub">${fdate(e.date)}</span><span class="t-body">${esc(D.PROJECTS[e.projectId].title)}${e.note ? ` <span class="pf-sub">· ${esc(e.note)}</span>` : ''}</span><span class="pf-num">${dur(e.minutes)}</span>${st(e.status === 'approved' ? 'approved' : 'pending')}</div>`).join('') : '<div class="pf-r pf-r--time"><span class="t-body pf-sub">Nothing reported yet.</span></div>'}</div>`;
  }
  function logTime(projectId, minutes, dateISO, note) {
    const p = me(), pr = D.PROJECTS[projectId];
    p.time.unshift({ id: 'e' + Date.now(), projectId, minutes, date: dateISO, note, status: 'pending' });
    addTx(p, `Time: ${pr.title}`, 'Time', minutes / 60 * persona().rate);
    addMsg(p, 'Payments', 'We received your time', `You reported ${dur(minutes)} on ${pr.title}. A reviewer checks it, then it moves to Available.`);
    save(); toast(`${dur(minutes)} added. Pending review.`);
  }

  /* ---------- worker: project page ---------- */
  function vProject(id) {
    const pr = D.PROJECTS[id], p = me(), s = p.projects[id];
    if (!pr || !s) return vProjects();
    const rate = persona().rate, hourly = pr.kind === 'hourly';
    const pay = hourly ? `${eur(rate)} per hour` : pr.pay;
    const action = s === 'open' ? btn('Join project', 'join', id) : s === 'locked' ? '<a class="pf-btn pf-btn--ghost" href="#/projects/qualifications">Qualifications</a>' : pr.work ? `<a class="pf-btn" href="#/task/${id}">Open workspace</a>` : '';
    const needs = pr.needs.map((n) => `<li class="${p.quals.some((q) => q.title === n.replace(' qualification', '') && q.status === 'qualified') ? 'is-done' : ''} t-body">${esc(n)}</li>`).join('');
    const scope = pr.scope ? `<div class="pf-sec"><p class="t-label muted">Scope</p><div class="pf-2c"><div><p class="t-body" style="margin-bottom:12px">In scope</p><ul class="pf-ul">${pr.scope.inn.map((x) => `<li class="is-done t-body">${esc(x)}</li>`).join('')}</ul></div><div><p class="t-body" style="margin-bottom:12px">Out of scope</p><ul class="pf-ul is-x">${pr.scope.out.map((x) => `<li class="t-body">${esc(x)}</li>`).join('')}</ul></div></div></div>` : '';
    const rules = pr.rules ? `<div class="pf-sec"><p class="t-label muted">Rules</p><ul class="pf-ul">${pr.rules.map((x) => `<li class="is-done t-body">${esc(x)}</li>`).join('')}</ul></div>` : '';
    return `${back('/projects', 'Projects')}${h1(pr.title, action)}
      <p class="pf-meta t-body">${esc(pr.field)} · ${esc(pay)} · ${esc(pr.est)}</p>
      <div class="pf-cols"><div>
        <p class="t-label muted" style="margin-bottom:var(--s2)">Steps</p><ol class="pf-ol">${pr.steps.map((x) => `<li class="t-body">${esc(x)}</li>`).join('')}</ol>
        ${pr.deliverable ? `<div class="pf-sec"><p class="t-label muted">Deliverable</p><p class="t-body">${esc(pr.deliverable)}</p></div>` : ''}${scope}${rules}
        ${hourly && s === 'active' ? `<div class="pf-sec"><p class="t-label muted" style="margin-bottom:var(--s2)">Report time</p>${vTimePanel(id)}</div>` : ''}
      </div><aside><p class="t-label muted" style="margin-bottom:var(--s2)">Requirements</p><ul class="pf-ul">${needs}</ul></aside></div>`;
  }

  /* ---------- worker: workspaces ---------- */
  function vTask(id) {
    const pr = D.PROJECTS[id], p = me();
    if (!pr || p.projects[id] !== 'active' || !pr.work) return vProjects();
    const page = (title, inner, side = '') => `${back('/project/' + id, pr.title)}${h1(title)}<div class="${side ? 'pf-work' : ''}"><div>${inner}</div>${side ? `<aside>${side}</aside>` : ''}</div>`;
    if (pr.work === 'draft') return page('Draft an item', `<form class="pf-form" data-form="draft" novalidate>
        <label class="pf-f"><span class="t-label">Question</span><textarea name="q" placeholder="A question that needs reasoning"></textarea></label>
        <label class="pf-f"><span class="t-label">Answer</span><textarea name="a"></textarea></label>
        <label class="pf-f"><span class="t-label">Source</span><input name="s" placeholder="Statute, section or book"></label>
        <label class="pf-pick t-body"><input type="checkbox" name="c"><span>A quick web search does not answer it</span></label>
        <div class="pf-actions"><button class="pf-btn" type="submit" data-submit disabled>Submit for blind solve</button><span class="t-body pf-sub">${eur(9)} when accepted</span></div></form>`,
      `<p class="t-label muted" style="margin-bottom:var(--s2)">Checklist</p><ul class="pf-ul" id="draft-checks"><li class="t-body" data-c="q">Question is specific</li><li class="t-body" data-c="a">Answer is clear</li><li class="t-body" data-c="s">Source is cited</li><li class="t-body" data-c="c">Not a quick search</li></ul>`);
    if (pr.work === 'solve') {
      const it = D.SOLVE_ITEMS[p.solveIdx % D.SOLVE_ITEMS.length];
      return page('Solve blind', `<div class="pf-quote"><span class="t-label muted">${esc(it.field)}</span><p>${esc(it.q)}</p></div><p class="pf-note t-body" style="margin:var(--s2) 0">The author’s answer is hidden until you submit.</p>
        <form class="pf-form" data-form="solve" novalidate><label class="pf-f"><span class="t-label">Your answer</span><textarea name="a"></textarea></label>
        <label class="pf-f"><span class="t-label">Source</span><input name="s"></label>
        <div class="pf-2">${['Not sure', 'Fairly sure', 'Very sure'].map((c, i) => `<label class="pf-pick t-body" style="${i === 2 ? 'grid-column:1/-1' : ''}"><input type="radio" name="conf" value="${c}"${i === 1 ? ' checked' : ''}><span>${c}</span></label>`).join('')}</div>
        <div class="pf-actions"><button class="pf-btn" type="submit">Submit solve</button><span class="t-body pf-sub">${eur(4.5)}</span></div></form>`);
    }
    const c = D.CERT_ITEM;
    return page('Certify an item', `<div class="pf-quote"><span class="t-label muted">${esc(c.field)}</span><p>${esc(c.q)}</p></div>
      <div class="pf-diff"><div><span class="t-label muted">Author</span><p class="t-body">${esc(c.author)}</p></div><div><span class="t-label muted">Blind solver</span><p class="t-body">${esc(c.solver)}</p></div></div>
      <p class="t-body pf-sub" style="margin-bottom:var(--s3)">Agreement ${c.match}% · Source: ${esc(c.source)}</p>
      <form class="pf-form" data-form="certify" novalidate>${['Certify as correct', 'Send back with changes', 'Reject'].map((v, i) => `<label class="pf-pick t-body"><input type="radio" name="verdict" value="${v}"${i === 0 ? ' checked' : ''}><span>${v}</span></label>`).join('')}
      <label class="pf-f"><span class="t-label">Notes</span><textarea name="n" rows="3"></textarea></label>
      <div class="pf-actions"><button class="pf-btn" type="submit">Submit verdict</button><span class="t-body pf-sub">${eur(14)}</span></div></form>`);
  }

  /* ---------- earnings ---------- */
  let earnMode = 'cum';
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mkey = (d) => { const x = new Date(d); return x.getFullYear() * 12 + x.getMonth(); };
  function earnChart(p) {
    const cur = mkey(Date.now()), first = p.tx.length ? Math.min(...p.tx.map((t) => +new Date(t.date))) : Date.now();
    const n = Math.min(6, Math.max(4, cur - mkey(first) + 1)), months = [...Array(n)].map((_, i) => cur - (n - 1 - i));
    const mon = months.map((k) => sum(p.tx.filter((t) => mkey(t.date) === k)));
    let run = sum(p.tx.filter((t) => mkey(t.date) < months[0]));
    const cum = mon.map((v) => (run += v));
    const vals = earnMode === 'cum' ? cum : mon, max = Math.max(...vals, 1);
    const steps = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 25000, 50000], step = steps.find((x) => x >= max / 4) || Math.ceil(max / 4), top = step * Math.ceil(max / step);
    const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    const grid = ticks.map((v) => `<div class="pf-gl" style="bottom:${v / top * 100}%"><span class="t-label">€${v.toLocaleString('en-GB')}</span></div>`).join('');
    const w = 100 / n, pts = vals.map((v, i) => [(i + .5) * w, 100 - v / top * 100]);
    const line = earnMode === 'cum' ? `<svg class="pf-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${pts[0][0]},100 ${pts.map((q) => q.join(',')).join(' ')} ${pts[n - 1][0]},100"/><polyline points="${pts.map((q) => q.join(',')).join(' ')}"/></svg>` : '';
    const cols = vals.map((v, i) => `<div class="pf-col${i === n - 1 ? ' is-now' : ''}" style="left:${i * w}%;width:${w}%;--y:${v / top * 100}%" data-tip="${MN[months[i] % 12]} · ${eur(v)}">${earnMode === 'mon' ? '<i></i>' : '<b></b>'}</div>`).join('');
    const xl = months.map((k) => `<span class="t-label">${MN[k % 12]}</span>`).join('');
    const best = Math.max(...mon), bi = mon.indexOf(best);
    return { html: `<div class="pf-plot"><div class="pf-pa">${grid}${line}${cols}</div></div><div class="pf-xl">${xl}</div>`, thisMonth: mon[n - 1], best, bestName: best > 0 ? MN[months[bi] % 12] : '' };
  }
  function vEarnings(tab, sub) {
    const p = me(), b = balances(p), total = b.pending + b.available + b.paid;
    const first = p.tx.length ? Math.min(...p.tx.map((t) => +new Date(t.date))) : Date.now();
    const since = new Date(first).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const top = `<header class="pf-tot"><div><h1 class="t-label muted">Total earnings</h1><div class="pf-tot__n">${eur(total)}</div><p class="t-body pf-sub">Since ${since}</p></div>
      <div class="pf-tot__r"><p class="t-body pf-sub"><span class="pf-num">${eur(b.available)}</span> available</p><button class="pf-btn" type="button" data-act="payout"${b.available <= 0 ? ' disabled' : ''}>Request payout</button></div></header>`;
    const hist = tab === 'history';
    const tabs = `<nav class="pf-tabs2" aria-label="Earnings"><a class="t-body" href="#/earnings"${hist ? '' : ' aria-current="page"'}>Earnings</a><a class="t-body" href="#/earnings/history"${hist ? ' aria-current="page"' : ''}>Funds history</a></nav>`;
    let body = '';
    if (!hist) {
      const c = earnChart(p);
      body = `<section class="pf-panel"><div class="pf-panel__h"><h2 class="t-title">Earnings over time</h2><div class="pf-seg2" role="group" aria-label="Chart type"><button class="t-body" type="button" data-act="earn-mode" data-id="cum" aria-pressed="${earnMode === 'cum'}">Cumulative</button><button class="t-body" type="button" data-act="earn-mode" data-id="mon" aria-pressed="${earnMode === 'mon'}">Monthly</button></div></div>${c.html}</section>
        <div class="pf-panel pf-kpis"><div><span class="t-label muted">Total paid out</span><span class="pf-num">${eur(b.paid)}</span></div><div><span class="t-label muted">This month</span><span class="pf-num">${eur(c.thisMonth)}</span></div><div><span class="t-label muted">Best month</span><span class="pf-num">${eur(c.best)}</span>${c.bestName ? `<span class="t-label muted">${c.bestName}</span>` : ''}</div><div><span class="t-label muted">Pending approval</span><span class="pf-num">${eur(b.pending)}</span></div></div>`;
    } else {
      const tasks = sub === 'tasks';
      const subnav = `<nav class="pf-sub2" aria-label="Funds history"><a class="t-body" href="#/earnings/history"${tasks ? '' : ' aria-current="page"'}>Payouts</a><a class="t-body" href="#/earnings/history/tasks"${tasks ? ' aria-current="page"' : ''}>Tasks</a></nav>`;
      const rows = tasks
        ? `${head(['Date', 'Task', 'Status', 'Amount'], 'pf-r--tx')}${p.tx.map((t) => `<div class="pf-r pf-r--tx"><span class="t-body pf-sub">${fdate(t.date)}</span><span class="t-body">${esc(t.desc)}</span>${st(t.status)}<span class="pf-num">${eur(t.amount)}</span></div>`).join('')}`
        : `${head(['Date', 'Payout', 'Status', 'Amount'], 'pf-r--tx')}${p.payouts.length ? p.payouts.map((x) => `<div class="pf-r pf-r--tx"><span class="t-body pf-sub">${fdate(x.date)}</span><span class="t-body">Bank account ending 4821</span>${st('paid')}<span class="pf-num">${eur(x.amount)}</span></div>`).join('') : '<div class="pf-r pf-r--tx"><span class="t-body pf-sub">No payouts yet.</span></div>'}`;
      body = `${subnav}<div class="pf-rows">${rows}</div>`;
    }
    return `<div class="pf-earn">${top}${tabs}${body}</div>`;
  }

  /* ---------- inbox ---------- */
  function vInbox(sel) {
    const p = me(), m = p.inbox.find((x) => x.id === sel) || p.inbox[0];
    if (m && m.unread) { m.unread = false; save(); }
    const list = p.inbox.map((x) => `<button class="pf-msg ${x.unread ? 'is-unread' : ''}" type="button" data-act="open-msg" data-id="${x.id}"${m && x.id === m.id ? ' aria-current="true"' : ''}><b class="t-body">${esc(x.subject)}</b><span class="t-body">${esc(x.from)} · ${fdate(x.date)}</span></button>`).join('');
    return `${h1('Inbox', `<button class="pf-text t-body" type="button" data-act="read-all">Mark all read</button>`)}
      <div class="pf-inbox"><div class="pf-msgs">${list || '<p class="t-body pf-sub" style="padding:var(--s2) 0">Nothing here.</p>'}</div>
      <div class="pf-read">${m ? `<span class="t-label muted">${esc(m.from)} · ${fdate(m.date)}</span><h2 class="t-title">${esc(m.subject)}</h2><p class="t-body">${esc(m.body)}</p>` : ''}</div></div>`;
  }

  /* ---------- company ---------- */
  const BST = { scoping: ['Plan ready', 'st-mute'], running: ['Running', 'st-ok'], delivered: ['Delivered', 'st-mute'] };
  const briefPct = (b) => Math.round(b.progress.reduce((a, x) => a + x, 0) / b.progress.length);
  function vBriefs() {
    const bs = me().briefs;
    return `${h1('Briefs', '<a class="pf-btn" href="#/brief/new">New brief</a>')}
      <div class="pf-rows">${head(['Brief', 'Type', 'Progress', 'Status'])}${bs.map((b) => `<a class="pf-r" href="#/brief/${b.id}"><span class="t-body">${esc(b.title)}</span><span class="t-body pf-sub">${esc(D.BRIEF_TYPES[b.type].title)}</span><span style="display:grid;gap:6px"><span class="pf-num">${b.status === 'scoping' ? '–' : briefPct(b) + '%'}</span><span class="pf-bar"><i style="width:${b.status === 'scoping' ? 0 : briefPct(b)}%"></i></span></span><span class="t-body ${BST[b.status][1]}">${BST[b.status][0]}</span></a>`).join('')}</div>`;
  }
  function vBriefNew() {
    const c = me(); if (!c.wiz) c.wiz = { step: 1, type: 'security', title: '', desc: '', deadline: '30 days', target: '', out: '', budget: 'Not sure yet', auth: false };
    const w = c.wiz, names = ['Type', 'Details', 'Scope', 'Send'];
    const steps = names.map((n, i) => `<span class="t-label ${i + 1 === w.step ? 'is-on' : i + 1 < w.step ? 'is-done' : ''}">${i + 1} ${n}</span>`).join('');
    let body = '';
    if (w.step === 1) body = `<div class="pf-form">${Object.entries(D.BRIEF_TYPES).map(([k, t]) => `<label class="pf-pick t-body"><input type="radio" name="type" value="${k}"${w.type === k ? ' checked' : ''}><span><b>${t.title}</b><span class="pf-sub">${t.blurb}</span></span></label>`).join('')}</div>`;
    if (w.step === 2) body = `<div class="pf-form"><label class="pf-f"><span class="t-label">Title</span><input name="title" value="${esc(w.title)}" placeholder="Login review for our app"></label>
      <label class="pf-f"><span class="t-label">What should we find out?</span><textarea name="desc">${esc(w.desc)}</textarea></label>
      <label class="pf-f"><span class="t-label">Results needed in</span><select name="deadline">${['2 weeks', '30 days', '60 days', 'No rush'].map((o) => `<option${w.deadline === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
      <div class="pf-drop t-body">Drop files here (demo: nothing is uploaded)</div></div>`;
    if (w.step === 3) body = `<div class="pf-form"><label class="pf-f"><span class="t-label">What should be tested?</span><input name="target" value="${esc(w.target)}" placeholder="staging.yourapp.example"></label>
      <label class="pf-f"><span class="t-label">Off limits</span><textarea name="out" rows="3" placeholder="Production data, other customers">${esc(w.out)}</textarea></label>
      <label class="pf-f"><span class="t-label">Budget</span><select name="budget">${['Not sure yet', 'Under €2,000', '€2,000 to €5,000', 'Over €5,000'].map((o) => `<option${w.budget === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
      <label class="pf-pick t-body"><input type="checkbox" name="auth"${w.auth ? ' checked' : ''}><span>We own this or may have it tested, and approve this scope</span></label></div>`;
    if (w.step === 4) body = `<div class="pf-rows">${[['Type', D.BRIEF_TYPES[w.type].title], ['Title', w.title || 'Untitled'], ['Results in', w.deadline], ['Target', w.target || 'Not given'], ['Budget', w.budget]].map(([k, v]) => `<div class="pf-r pf-r--3" style="grid-template-columns:140px 1fr"><span class="t-label muted">${k}</span><span class="t-body" style="justify-self:start;text-align:left">${esc(v)}</span></div>`).join('')}</div>`;
    return `${back('/briefs', 'Briefs')}${h1('New brief')}<div style="max-width:640px"><div class="pf-steps">${steps}</div><div data-form="wiz">${body}</div><p class="t-body pf-sub" id="wiz-err" style="margin-top:var(--s2)"></p>
      <div class="pf-actions" style="margin-top:var(--s3)">${w.step > 1 ? btn('Back', 'wiz-back', '', 'pf-btn--ghost') : ''}${btn(w.step === 4 ? 'Send brief' : 'Continue', 'wiz-next')}</div></div>`;
  }
  const FINDINGS = [['High', 'Password reset link stays valid after use', 'Reproduced twice'], ['High', 'Session is not invalidated on logout', 'Certified'], ['Medium', 'No rate limit on login attempts', 'Reproduced'], ['Low', 'Error message reveals which emails exist', 'Awaiting reproduction']];
  function vBrief(id) {
    const b = me().briefs.find((x) => x.id === id); if (!b) return vBriefs();
    const t = D.BRIEF_TYPES[b.type], tasks = t.tasks;
    const flow = ['Sent', 'Plan', 'Approved', 'Running', 'Delivered'], at = { scoping: 1, running: 3, delivered: 5 }[b.status];
    const rail = flow.map((s, i) => `<span class="t-label ${i < at ? 'is-done' : i === at ? 'is-on' : ''}">${s}</span>`).join('');
    const hrs = tasks.reduce((a, x) => a + x.n * x.h, 0), ppl = tasks.reduce((a, x) => a + x.n, 0), f = b.findings;
    const rows = tasks.map((x, i) => `<div class="pf-r pf-r--task"><span class="t-body">${esc(x.t)}</span><span class="t-body pf-sub">${esc(x.who)}</span><span class="pf-num">${x.n}</span><span class="pf-num">${x.n * x.h}h</span><span class="pf-bar"><i style="width:${b.status === 'scoping' ? 0 : (b.progress[i] ?? 0)}%"></i></span></div>`).join('');
    const has = b.status !== 'scoping' && f && f.high + f.medium + f.low > 0;
    const results = has ? `<div class="pf-sec"><p class="t-label muted" style="margin-bottom:var(--s2)">Findings</p><div class="pf-stats"><div><span class="t-label muted">High</span><span class="pf-num">${f.high}</span></div><div><span class="t-label muted">Medium</span><span class="pf-num">${f.medium}</span></div><div><span class="t-label muted">Low</span><span class="pf-num">${f.low}</span></div></div>
      ${b.type === 'security' ? `<div class="pf-rows">${FINDINGS.map((x) => `<div class="pf-r pf-r--3"><span class="t-body">${x[1]}</span><span class="t-body pf-sub">${x[2]}</span><span class="t-body">${x[0]}</span></div>`).join('')}</div>` : ''}</div>` : '';
    return `${back('/briefs', 'Briefs')}${h1(b.title, b.status === 'scoping' ? btn('Approve plan', 'approve-plan', b.id) : '')}
      <p class="pf-meta t-body">${esc(t.title)} · results in ${esc(b.deadline)}</p><div class="pf-steps">${rail}</div>
      <p class="t-label muted" style="margin-bottom:var(--s1)">${tasks.length} tasks · ${ppl} people · about ${hrs}h</p>
      <div class="pf-rows">${head(['Task', 'Role', 'People', 'Effort', 'Progress'], 'pf-r--task')}${rows}</div>
      ${b.status === 'scoping' ? '<p class="t-body pf-sub" style="margin-top:var(--s2)">The quote follows once you approve the plan.</p>' : ''}${results}`;
  }

  /* ---------- static pages ---------- */
  function vProfile() {
    const pr = persona(), p = me(), q = p.quals ? p.quals.filter((x) => x.status === 'qualified') : [];
    const kv = (k, v) => `<div class="pf-r pf-r--3" style="grid-template-columns:140px 1fr"><span class="t-label muted">${k}</span><span class="t-body" style="justify-self:start;text-align:left">${esc(v)}</span></div>`;
    return `${h1('Profile')}<div class="pf-rows" style="max-width:640px">${kv('Name', pr.name)}${kv('Role', pr.role)}${kv('Email', 'name@example.com')}${pr.kind === 'worker' ? kv('Payout', 'Bank account ending 4821') : ''}${q.length ? kv('Qualified', q.map((x) => x.title).join(', ')) : ''}</div>`;
  }
  const vConduct = () => `${h1('Code of conduct')}<ol class="pf-ol" style="max-width:640px">${['Do the work yourself.', 'Keep task content confidential.', 'Only test what is in scope. If you reach personal data, stop and tell us.', 'Be honest about your time and expertise.', 'Treat reviewers and members with respect.'].map((x) => `<li class="t-body">${x}</li>`).join('')}</ol>`;
  const vFaq = () => `${h1('FAQ')}<div style="max-width:640px">${D.FAQ.map(([q, a]) => `<details><summary class="t-body">${esc(q)}</summary><p class="t-body">${esc(a)}</p></details>`).join('')}</div>`;
  const vSupport = () => `${h1('Support')}<form class="pf-form" data-form="support" novalidate style="max-width:640px"><label class="pf-f"><span class="t-label">Topic</span><select name="topic"><option>Payments</option><option>My application</option><option>A project</option><option>Something else</option></select></label><label class="pf-f"><span class="t-label">Message</span><textarea name="m" rows="5"></textarea></label><div><button class="pf-btn" type="submit">Send</button></div></form>`;

  /* ---------- router ---------- */
  function defaultRoute() { const k = persona().kind; return k === 'company' ? '/briefs' : k === 'applicant' ? '/status' : '/projects'; }
  function view() {
    const [a, b, c] = (location.hash.slice(2) || '').split('/'), k = persona().kind;
    const W = ['projects', 'project', 'task', 'earnings'], C = ['briefs', 'brief'];
    if (!a) { go(defaultRoute()); return ''; }
    if (k === 'applicant' && (W.includes(a) || C.includes(a))) { toast('Available once you are approved.'); location.replace('#/status'); return vStatus(); }
    if (k === 'company' && (W.includes(a) || a === 'status')) { location.replace('#/briefs'); return vBriefs(); }
    if (k === 'worker' && (C.includes(a) || a === 'status')) { location.replace('#/projects'); return vProjects(); }
    switch (a) {
      case 'status': return vStatus();
      case 'projects': return vProjects(b || 'projects');
      case 'project': return vProject(b);
      case 'task': return vTask(b);
      case 'earnings': return vEarnings(b, c);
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
    applyList();
  }
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });

  /* ---------- actions ---------- */
  function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="pf-modal__box" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; const f = $('input,textarea,button', m); if (f) f.focus(); }
  const closeModal = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; };
  function approveAll() {
    const p = me(); let n = 0;
    (p.tx || []).forEach((t) => { if (t.status === 'pending') { t.status = 'available'; n++; } });
    (p.time || []).forEach((e) => { e.status = 'approved'; });
    (p.quals || []).forEach((q) => { if (q.status === 'review') { q.status = 'qualified'; q.note = 'Approved'; n++; } });
    if (n) addMsg(p, 'Review team', 'Pending work approved', 'A reviewer approved your pending items. The money now shows as Available in Earnings.');
    save(); toast(n ? 'Pending work approved.' : 'Nothing pending.'); render();
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.pf-dm')) { const d = $('#dm'); if (d && !d.hidden) { d.hidden = true; $('[data-act=demo-menu]').setAttribute('aria-expanded', 'false'); } }
    if (!e.target.closest('.pf-fil')) { const f = $('#fil'); if (f && !f.hidden) { f.hidden = true; $('[data-act=filter-toggle]').setAttribute('aria-expanded', 'false'); } }
    if (!e.target.closest('.pf-me')) { const m = $('#menu'); if (m && !m.hidden) { m.hidden = true; $('[data-act=menu]').setAttribute('aria-expanded', 'false'); } }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, id = el.dataset.id, p = me();
    switch (act) {
      case 'demo-menu': { const d = $('#dm'); d.hidden = !d.hidden; el.setAttribute('aria-expanded', String(!d.hidden)); break; }
      case 'pin': { p.pinned = p.pinned || {}; p.pinned[id] = !p.pinned[id]; save(); render(); break; }
      case 'filter-toggle': { const f = $('#fil'); f.hidden = !f.hidden; el.setAttribute('aria-expanded', String(!f.hidden)); break; }
      case 'filter-set': { const [k, v] = id.split(':'); pfil[k] = v; applyList(); break; }
      case 'filter-clear': pfil = { status: 'all', field: 'all', type: 'all' }; applyList(); break;
      case 'menu': { const m = $('#menu'); m.hidden = !m.hidden; el.setAttribute('aria-expanded', String(!m.hidden)); break; }
      case 'persona': S.persona = id; save(); if (location.hash === '#' + defaultRoute()) render(); else location.hash = defaultRoute(); scrollTo(0, 0); break;
      case 'reset': S = fresh(); save(); if (location.hash === '#' + defaultRoute()) render(); else location.hash = defaultRoute(); toast('Demo reset.'); break;
      case 'approve': approveAll(); break;
      case 'earn-mode': earnMode = id; render(); break;
      case 'advance': if (S.stage < 5) { S.stage++; const done = S.stage >= 5; addMsg(S.p.applicant, 'PALECX', done ? 'You are approved' : 'Review: ' + STAGES[S.stage - 1], done ? 'Your exam passed review and your qualifications are approved. You can open the platform and pick a project.' : 'Your application moved to: ' + STAGES[S.stage - 1] + '.'); save(); render(); } else toast('Already approved.'); break;
      case 'enter': S.persona = 'drafter'; save(); break;
      case 'advance-brief': { const b = S.p.company.briefs.find((x) => x.status === 'scoping') || S.p.company.briefs.find((x) => x.status === 'running'); if (!b) { toast('All briefs are delivered.'); break; }
        if (b.status === 'scoping') { b.status = 'running'; b.progress = D.BRIEF_TYPES[b.type].tasks.map(() => 0); b.findings = { high: 0, medium: 0, low: 0 }; } else { b.progress = b.progress.map((x) => Math.min(100, x + 35)); b.findings = { high: b.findings.high + 1, medium: b.findings.medium + 2, low: b.findings.low + 2 }; if (b.progress.every((x) => x >= 100)) { b.status = 'delivered'; addMsg(S.p.company, 'PALECX', `${b.title}: final report ready`, 'All tasks are done and every finding was reproduced and certified. Your report is ready.'); } }
        save(); render(); break; }
      case 'join': p.projects[id] = 'active'; addMsg(p, 'Projects', 'You joined ' + D.PROJECTS[id].title, 'Open it under Projects to read the brief' + (D.PROJECTS[id].kind === 'hourly' ? ' and report your time as you work.' : ' and start.')); save(); toast('You joined the project.'); render(); break;
      case 'apply-qual': { const q = p.quals.find((x) => x.id === id); q.status = 'review'; q.note = 'Submitted, in review'; addMsg(p, 'Review team', 'Application received: ' + q.title, 'We will review it and write back here.'); save(); toast('Application sent.'); render(); break; }
      case 'survey': { const s = D.SURVEYS.find((x) => x.id === id); modal(`<form class="pf-form" data-form="survey" data-id="${id}" novalidate><h2 class="t-title">${esc(s.title)}</h2>
        <div class="pf-form"><span class="t-label muted">How often do you do tasks like this?</span>${['Daily', 'Weekly', 'Now and then'].map((o, i) => `<label class="pf-pick t-body"><input type="radio" name="o" value="${o}"${i === 1 ? ' checked' : ''}><span>${o}</span></label>`).join('')}</div>
        <label class="pf-f"><span class="t-label">Anything else?</span><textarea name="t" rows="3"></textarea></label><div class="pf-actions"><button class="pf-btn" type="submit">Send</button><button class="pf-btn pf-btn--ghost" type="button" data-act="close">Cancel</button></div></form>`); break; }
      case 'close': closeModal(); break;
      case 'timer-start': p.timer = { start: Date.now(), projectId: id }; save(); render(); break;
      case 'timer-stop': { const m = Math.max(1, Math.ceil((Date.now() - p.timer.start) / 60000)); const pid = p.timer.projectId; p.timer = null; logTime(pid, m, new Date().toISOString(), 'Timer'); render(); break; }
      case 'payout': { const b = balances(p); p.tx.forEach((t) => { if (t.status === 'available') t.status = 'paid'; }); p.payouts.unshift({ date: new Date().toISOString(), amount: b.available }); addMsg(p, 'Payments', 'Payout on its way', `We are sending ${eur(b.available)} to your bank account. It can take one to three working days.`); save(); toast(`Payout of ${eur(b.available)} requested.`); render(); break; }
      case 'open-msg': go('/inbox/' + id); break;
      case 'read-all': p.inbox.forEach((m) => { m.unread = false; }); save(); render(); break;
      case 'wiz-back': wizSync(); p.wiz.step--; save(); render(); break;
      case 'wiz-next': wizNext(); break;
      case 'approve-plan': { const b = p.briefs.find((x) => x.id === id); b.status = 'running'; b.progress = D.BRIEF_TYPES[b.type].tasks.map(() => 0); b.findings = { high: 0, medium: 0, low: 0 }; addMsg(p, 'PALECX', 'Plan approved: ' + b.title, 'Qualified people are being matched to your tasks. Work starts now.'); save(); toast('Plan approved. Work is starting.'); render(); break; }
    }
  });
  addEventListener('keydown', (e) => {
    const si = $('[data-search]');
    if (e.key === '/' && si && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); si.focus(); }
    if (e.key === 'Escape' && document.activeElement === si && si.value) { si.value = ''; pq = ''; applyList(); return; }
    if (e.key === 'Escape') { const f = $('#fil'); if (f) f.hidden = true; closeModal(); const m = $('#menu'), d = $('#dm'); if (m) m.hidden = true; if (d) d.hidden = true; } });
  $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') closeModal(); });

  function wizSync() {
    const w = me().wiz, f = $('[data-form=wiz]'); if (!f || !w) return;
    $$('input,textarea,select', f).forEach((el) => { if (el.type === 'radio') { if (el.checked) w[el.name] = el.value; } else if (el.type === 'checkbox') w[el.name] = el.checked; else w[el.name] = el.value; });
    save();
  }
  function wizNext() {
    const p = me(), w = p.wiz; wizSync();
    const err = $('#wiz-err');
    if (w.step === 2 && !w.title.trim()) { err.textContent = 'Give your brief a title.'; return; }
    if (w.step === 3 && !w.auth) { err.textContent = 'Please confirm the scope.'; return; }
    if (w.step < 4) { w.step++; save(); render(); return; }
    const t = D.BRIEF_TYPES[w.type];
    const b = { id: 'b' + Date.now(), title: w.title.trim(), type: w.type, status: 'scoping', created: 0, deadline: w.deadline, goal: w.desc.trim() || t.blurb, progress: t.tasks.map(() => 0), findings: null };
    p.briefs.unshift(b); p.wiz = null;
    addMsg(p, 'PALECX', 'Brief received: ' + b.title, 'We split your brief into tasks. Open it to review and approve the plan.');
    save(); toast('Brief sent. Your plan is ready.'); location.hash = '/brief/' + b.id;
  }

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
      addTx(p, 'Law draft: new item', 'Item', 9); addMsg(p, 'Review team', 'Draft received', 'Your draft is in the queue for a blind solve.');
      save(); toast('Submitted. ' + eur(9) + ' pending.'); render();
    } else if (kind === 'solve') {
      if (!String(fd.get('a')).trim()) { f.elements.a.setAttribute('aria-invalid', 'true'); f.elements.a.focus(); return; }
      addTx(p, 'Blind solve: law item', 'Item', 4.5); p.solveIdx++; save(); toast('Submitted. ' + eur(4.5) + ' pending.'); render();
    } else if (kind === 'certify') {
      addTx(p, 'Certified: law item', 'Item', 14); save(); toast('Verdict submitted. ' + eur(14) + ' pending.'); render();
    } else if (kind === 'survey') {
      const s = D.SURVEYS.find((x) => x.id === f.dataset.id); p.surveys[s.id] = true;
      if (!s.free) addTx(p, 'Survey: ' + s.title, 'Survey', s.pay);
      addMsg(p, 'Projects', 'Thanks for the survey', s.free ? 'Your answers help us pick better projects for you.' : 'Payment moves to Available once we have read your answers.');
      closeModal(); save(); toast('Thanks.'); render();
    } else if (kind === 'support') {
      if (!String(fd.get('m')).trim()) { f.elements.m.setAttribute('aria-invalid', 'true'); f.elements.m.focus(); return; }
      addMsg(p, 'Support', 'We got your message', 'We will reply here.'); save(); toast('Message sent.'); f.reset();
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.matches && e.target.matches('[data-search]')) { pq = e.target.value; applyList(); return; }
    if (e.target.removeAttribute) e.target.removeAttribute('aria-invalid');
    const f = e.target.closest('[data-form]'); if (!f) return;
    if (f.dataset.form === 'draft') {
      const v = (n) => f.elements[n].value.trim(), ok = { q: v('q').length >= 30, a: v('a').length >= 20, s: v('s').length >= 3, c: f.elements.c.checked };
      $$('#draft-checks li').forEach((li) => li.classList.toggle('is-done', ok[li.dataset.c]));
      $('[data-submit]', f).disabled = !(ok.q && ok.a && ok.s && ok.c);
    }
    if (f.dataset.form === 'wiz') wizSync();
  });
  document.addEventListener('change', (e) => {
    if (e.target.closest('[data-form=wiz]')) wizSync();
    if (e.target.closest('[data-form=draft]')) e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });

  if (!location.hash) location.replace('#' + defaultRoute());
  render();
})();
