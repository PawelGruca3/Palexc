// Solo la parte di `cloudflare:workers` che usiamo. Evita i tipi globali di
// @cloudflare/workers-types, che vanno in conflitto con quelli del DOM nelle pagine.
declare module 'cloudflare:workers' {
  export const env: Readonly<Record<string, string | undefined>>;
}
