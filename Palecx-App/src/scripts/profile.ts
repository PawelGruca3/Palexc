// Riempie il riquadro del profilo con quello che la persona ha scritto iscrivendosi, e fa uscire.
interface Me {
  firstName: string;
  lastName?: string;
  field?: string;
  level?: string;
}

export function initProfile(): void {
  const box = document.querySelector<HTMLDetailsElement>('[data-profile]');
  if (!box) return;
  const fields = JSON.parse(box.dataset.fields ?? '{}') as Record<string, string>;
  const levels = JSON.parse(box.dataset.levels ?? '{}') as Record<string, string>;

  void fetch('/api/me', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return; // senza sessione non c'è un profilo da mostrare
      const me = (await res.json()) as Me;
      const name = [me.firstName, me.lastName].filter(Boolean).join(' ');
      box.querySelector('[data-name]')!.textContent = name;
      box.querySelector('[data-av]')!.textContent = [me.firstName, me.lastName].map((n) => n?.trim().charAt(0).toUpperCase() ?? '').join('');
      box.querySelector('[data-sub]')!.textContent = [me.field && fields[me.field], me.level && levels[me.level]].filter(Boolean).join(' · ');
      box.hidden = false;
    })
    .catch(() => undefined);

  box.querySelector<HTMLButtonElement>('[data-logout]')!.addEventListener('click', async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } finally {
      location.assign(box.dataset.website ?? '/');
    }
  });
}
