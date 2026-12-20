#!/usr/bin/env python3
"""Writes one detail page per role (role-<slug>.html) and links the role cards in index.html.
Run from the site folder: python3 tools/build-roles.py"""
import re, html

ROLES = [  # slug, name key, name, tag key, tag, type, who key, pay kind
 ('law-question-writer','r_law_w','Law question writer','tag_law','Law','w','who_law','band'),
 ('medicine-question-writer','r_med_w','Medicine question writer','tag_med','Medicine','w','who_med','band'),
 ('finance-question-writer','r_fin_w','Finance question writer','tag_fin','Finance','w','who_fin','band'),
 ('law-peer-reviewer','r_law_r','Law peer reviewer','tag_law','Law','r','who_law','band'),
 ('medicine-peer-reviewer','r_med_r','Medicine peer reviewer','tag_med','Medicine','r','who_med','band'),
 ('finance-peer-reviewer','r_fin_r','Finance peer reviewer','tag_fin','Finance','r','who_fin','band'),
 ('lawyer-auditor','r_law_a','Lawyer auditor','tag_law','Law','a','who_law_a','aud'),
 ('physician-auditor','r_med_a','Physician auditor','tag_med','Medicine','a','who_med_a','aud'),
 ('accountant-auditor','r_fin_a','Accountant auditor','tag_fin','Finance','a','who_fin_a','aud'),
 ('product-tester','r_test','Product tester','tag_prod','Product','t','who_test','task'),
]
EN = {
 'who_law':'A person who knows law. Students, graduates, and PhDs will fit this role.',
 'who_med':'A person who knows medicine. Students, graduates, and PhDs will fit this role.',
 'who_fin':'A person who knows finance. Students, graduates, and PhDs will fit this role.',
 'who_law_a':'A qualified lawyer.','who_med_a':'A qualified physician.','who_fin_a':'A qualified accountant.',
 'who_test':'A person who can try a product and report what fails. Students, graduates, PhDs, and qualified experts will fit this role. This work will sit outside law and medicine as well.',
 'ov1_w':'Question writers create the hard items that PALECX test sets are built from. You will draft a hard question and an answer, with a source.',
 'ov2_w':'A second worker will solve your item blind, and a qualified expert will certify it.',
 'd1_w':'Draft a hard question in your field.','d2_w':'Write the answer, with a source.','d3_w':'Your item goes on to a blind solve and expert certification.',
 'ov1_r':'Peer reviewers check the work of others. You will check someone else’s work in your field.',
 'ov2_r':'Every item is checked three times: drafted, solved blind and certified by a qualified expert.',
 'd1_r':'Check someone else’s work.','d2_r':'Check that each answer rests on a source.','d3_r':'Work on tasks PALECX gives you once you qualify.',
 'ov1_a':'Auditors are qualified experts. You will certify hard items in your field.',
 'ov2_a':'Certification is the last of the three checks: draft, solve blind, certify.',
 'd1_a':'Certify hard items in your field.','d2_a':'Confirm the question and its sourced answer are correct.','d3_a':'Work on tasks PALECX gives you once you qualify.',
 'ov1_t':'Product testers use a product the way a real user would and report what fails. This work will sit outside law and medicine as well.',
 'ov2_t':'A second person will review each report.',
 'd1_t':'Try a product.','d2_t':'Write down what fails.','d3_t':'Have your report reviewed by a second person.',
}
BAND = ('<p class="t-body" data-i18n="pay_band_s">Students: €18 to €25/h (unconfirmed).</p>'
        '<p class="t-body" data-i18n="pay_band_p">PhD and graduates under 3 years: €35 to €45/h (unconfirmed).</p>')
PAY = {'band': BAND,
 'aud': '<p class="t-body" data-i18n="pay_aud">Rate shown before a task. The founders have not confirmed an auditor rate.</p>',
 'task': '<p class="t-body" data-i18n="pay_task">Rate shown before a task.</p>'}
E = lambda s: html.escape(s, quote=False).replace('’', '&rsquo;')

NAV = '''  <header class="nav nav--static" id="nav">
    <div class="wrap">
      <div class="nav__bar glass">
        <nav class="tabs nav__tabs" id="menu" aria-label="Main">
          <a class="tab t-label is-active" href="index.html#roles" data-i18n="nav_roles">Roles &amp; pay</a>
          <a class="tab t-label" href="index.html#companies" data-i18n="nav_companies">Companies</a>
          <a class="tab t-label" href="index.html#faq" data-i18n="nav_faq">FAQ</a>
          <a class="tab t-label" href="index.html#contact" data-i18n="nav_contact">Contact</a>
        </nav>
        <div class="lang">
          <button class="lang__btn" type="button" id="lang-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="lang-menu" aria-label="Language">
            ICON
          </button>
        </div>
        <button class="menu-btn t-label" type="button" aria-expanded="false" aria-controls="menu" data-i18n="menu">Menu</button>
      </div>
      <ul class="lang__menu glass" id="lang-menu" role="menu" aria-label="Language" hidden></ul>
    </div>
  </header>
'''
FOOT = '''  <footer class="footer">
    <div class="wrap grid footer__top">
      <nav class="c-8 footer__links" aria-label="Footer">
        <a class="t-label" href="index.html#roles" data-i18n="nav_roles">Roles &amp; pay</a>
        <a class="t-label" href="index.html#companies" data-i18n="nav_companies">Companies</a>
        <a class="t-label" href="index.html#faq" data-i18n="nav_faq">FAQ</a>
        <a class="t-label" href="index.html#contact" data-i18n="nav_contact">Contact</a>
        <a class="t-label" href="impressum.html" data-i18n="foot_imprint">Impressum</a>
        <a class="t-label" href="datenschutz.html" data-i18n="foot_privacy">Privacy policy</a>
      </nav>
      <p class="c-4 t-label muted footer__r">© <span id="year">2026</span> · Berlin</p>
    </div>
    <div class="footer__mark t-display" aria-hidden="true">PALECX</div>
  </footer>
'''
idx = open('index.html', encoding='utf-8').read()
icon = re.search(r'<button class="lang__btn".*?>\s*(<svg.*?</svg>)', idx, re.S).group(1)
nav = NAV.replace('ICON', icon)

def page(slug, nk, name, tk, tag, typ, who, pay):
    li = ''.join(f'<li class="t-body" data-i18n="d{i}_{typ}">{E(EN[f"d{i}_{typ}"])}</li>' for i in (1, 2, 3))
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{name} — PALECX</title>
  <meta name="description" content="{name} at PALECX: what you will do, who it fits and how to join the waitlist.">
  <meta name="theme-color" content="#000000">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="rolepage" data-role-key="{nk}">
  <a class="skip t-label" href="#main" data-i18n="skip">Skip to content</a>

{nav}
  <main id="main" class="rp">
    <div class="wrap grid">
      <div class="c-12 rp__head">
        <a class="t-label muted rp__back" href="index.html#roles"><span aria-hidden="true">&larr;</span> <span data-i18n="nav_roles">Roles &amp; pay</span></a>
        <span class="tag t-label" data-i18n="{tk}">{tag}</span>
        <h1 class="t-headline" data-i18n="{nk}">{name}</h1>
      </div>

      <div class="c-8 rp__main">
        <section class="rp__sec">
          <h2 class="t-title" data-i18n="rp_overview">Overview</h2>
          <p class="t-body muted" data-i18n="ov1_{typ}">{E(EN[f"ov1_{typ}"])}</p>
          <p class="t-body muted" data-i18n="ov2_{typ}">{E(EN[f"ov2_{typ}"])}</p>
        </section>
        <section class="rp__sec">
          <h2 class="t-title" data-i18n="rp_do">What you will do</h2>
          <ul class="rp__list">{li}</ul>
        </section>
        <section class="rp__sec">
          <h2 class="t-title" data-i18n="rp_fits">Who this fits</h2>
          <p class="t-body muted" data-i18n="{who}">{E(EN[who])}</p>
        </section>
        <section class="rp__sec">
          <h2 class="t-title" data-i18n="rp_how">How it works</h2>
          <ol class="rp__steps">
            <li><span class="rp__n t-label" aria-hidden="true">01</span><div><p class="t-title" data-i18n="rp_s1">Join the waitlist</p><p class="t-body muted" data-i18n="rp_s1d">Tell us your role and field.</p></div></li>
            <li><span class="rp__n t-label" aria-hidden="true">02</span><div><p class="t-title" data-i18n="rp_s2">Get verified</p><p class="t-body muted" data-i18n="rp_s2d">Verification comes before the first task.</p></div></li>
            <li><span class="rp__n t-label" aria-hidden="true">03</span><div><p class="t-title" data-i18n="rp_s3">Work when tasks are open</p><p class="t-body muted" data-i18n="rp_s3d">Tasks come after you qualify. No fixed shifts.</p></div></li>
          </ol>
        </section>
      </div>

      <aside class="c-4 rp__side neu" aria-label="Pay and terms">
        <p class="t-label muted" data-i18n="rp_pay">Pay</p>
        <div class="rp__pay">{PAY[pay]}</div>
        <dl class="rp__facts">
          <div><dt class="t-body muted" data-i18n="rp_loc">Location</dt><dd class="t-body" data-i18n="rp_loc_v">Remote</dd></div>
          <div><dt class="t-body muted" data-i18n="rp_com">Commitment</dt><dd class="t-body" data-i18n="rp_com_v">Flexible hours</dd></div>
          <div><dt class="t-body muted" data-i18n="rp_pk">Payouts</dt><dd class="t-body" data-i18n="rp_pk_v">We aim to pay weekly</dd></div>
          <div><dt class="t-body muted" data-i18n="rp_st">Status</dt><dd class="t-body" data-i18n="rp_st_v">Waitlist open. Paid work has not started.</dd></div>
        </dl>
        <a class="btn btn--ring t-label" href="index.html?role=work#contact" data-i18n="join">Join waitlist</a>
      </aside>
    </div>
  </main>

{FOOT}
  <script src="i18n.js"></script>
  <script src="role.js"></script>
</body>
</html>
'''

for r in ROLES:
    open(f'role-{r[0]}.html', 'w', encoding='utf-8').write(page(*r))

# link the cards in index.html (idempotent)
for slug, nk, *_ in ROLES:
    pat = re.compile(r'<a class="(c-4 role neu(?: role--wide)?)" href="[^"]*"(?: data-role="work")?>(\s*<div class="role__top"><h3 class="t-title" data-i18n="%s">)' % nk)
    idx, n = pat.subn(lambda m: f'<a class="{m.group(1)}" href="role-{slug}.html">{m.group(2)}', idx)
    assert n == 1, (slug, n)
idx = re.sub(r'(<div class="role__pay">.*?</div>)(\n        </a>)', lambda m: m.group(1) + ('' if 'role__more' in m.group(1) else '') + m.group(2), idx, flags=re.S)
if 'role__more' not in idx:
    idx = re.sub(r'(<div class="role__pay">(?:(?!</div>).)*</div>)(\n        </a>)',
                 r'\1\n          <span class="role__more t-label muted" data-i18n="rp_view">View role</span>\2', idx, flags=re.S)
open('index.html', 'w', encoding='utf-8').write(idx)
print('ok', len(ROLES), idx.count('role__more'))
