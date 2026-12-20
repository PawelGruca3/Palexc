// TODO: replace with the real PALECX inbox before publishing.
const CONTACT_EMAIL = "hello@palecx.example";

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
  const subject = `PALECX enquiry: ${d.track}`;
  const body = `${d.message}\n\n— ${d.name} (${d.email})`;
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  note.textContent = "Opening your email app. If nothing happens, write to " + CONTACT_EMAIL + ".";
});
