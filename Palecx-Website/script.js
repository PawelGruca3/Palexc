// TODO: replace with the real PALECX inbox before publishing.
const CONTACT_EMAIL = "hello@palecx.example";
document.getElementById("mail-text").textContent = CONTACT_EMAIL;

const toggle = document.querySelector(".nav__toggle");
const menu = document.getElementById("menu");
toggle.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
menu.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    menu.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }
});
document.getElementById("year").textContent = new Date().getFullYear();

const form = document.getElementById("contact-form");
const note = document.getElementById("form-note");
const role = document.getElementById("role");
const orgLabel = document.getElementById("org-label");
const msgLabel = document.getElementById("msg-label");
const COPY = {
  company: ["Company and product", "What should we test?"],
  student: ["University and subject", "Which subject and languages? Anything else we should know?"],
  lawyer: ["Firm / court / training stage", "Your qualification and areas of law"],
  other: ["Organisation", "How can we help?"],
};
function setLabels() {
  const [org, msg] = COPY[role.value];
  orgLabel.firstChild.textContent = org + " ";
  msgLabel.firstChild.textContent = msg + " ";
}
role.addEventListener("change", setLabels);
// Buttons elsewhere on the page preselect the right role.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-role]");
  if (a) { role.value = a.dataset.role; setLabels(); }
});
setLabels();

form.addEventListener("submit", (e) => {
  e.preventDefault();
  let ok = true;
  for (const f of form.querySelectorAll("[required]")) {
    const bad = !f.value.trim() || (f.type === "email" && !f.checkValidity());
    f.setAttribute("aria-invalid", String(bad));
    if (bad) ok = false;
  }
  if (!ok) {
    note.textContent = "Please fill in the highlighted fields.";
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  const d = Object.fromEntries(new FormData(form));
  const label = role.options[role.selectedIndex].text;
  const subject = `PALECX enquiry: ${label}`;
  const body = `${d.message}\n\n${d.org ? d.org + "\n" : ""}— ${d.name} (${d.email})`;
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  note.textContent = "Opening your email app. If nothing happens, write to " + CONTACT_EMAIL + ".";
});
