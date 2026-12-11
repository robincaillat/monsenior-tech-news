// Événements de la section 8. Ils partent dans `window.dataLayer` (GTM / GA4)
// si l'outil est installé ; sinon ils ne font rien.
type EventName = 'day_open' | 'open_jira' | 'open_github'

export function track(name: EventName, params: Record<string, string> = {}) {
  const w = window as unknown as { dataLayer?: unknown[] }
  w.dataLayer?.push({ event: name, ...params })
}
