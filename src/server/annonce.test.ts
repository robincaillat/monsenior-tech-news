// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handleAnnonce, sameCode } from '../../api/annonce'

const post = (body: unknown) =>
  new Request('https://site.test/api/annonce', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })

const okFetch = () => vi.fn(async () => new Response('ok', { status: 200 }))
const base = { code: 'secret-123', webhookUrl: 'https://hook.test/annonce', now: () => new Date('2026-12-14T09:00:00Z') }

describe('handleAnnonce', () => {
  it('appelle le webhook en POST quand le code est bon', async () => {
    const f = okFetch()
    const res = await handleAnnonce(post({ code: 'secret-123' }), { ...base, fetch: f })
    expect(res.status).toBe(200)
    expect(f).toHaveBeenCalledWith('https://hook.test/annonce', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source: 'les-nouveautes-tech', declenche_le: '2026-12-14T09:00:00.000Z' }),
    })
  })

  it('refuse un mauvais code sans toucher au webhook', async () => {
    const f = okFetch()
    for (const body of [{ code: 'faux' }, { code: '' }, {}, { code: 123 }]) {
      const res = await handleAnnonce(post(body), { ...base, fetch: f })
      expect(res.status).toBe(401)
    }
    expect(f).not.toHaveBeenCalled()
  })

  it('login vérifie le code sans appeler le webhook', async () => {
    const f = okFetch()
    expect((await handleAnnonce(post({ code: 'secret-123', action: 'login' }), { ...base, fetch: f })).status).toBe(200)
    expect((await handleAnnonce(post({ code: 'faux', action: 'login' }), { ...base, fetch: f })).status).toBe(401)
    expect(f).not.toHaveBeenCalled()
  })

  it('refuse tout si ANNONCE_CODE est absent', async () => {
    const f = okFetch()
    const res = await handleAnnonce(post({ code: '' }), { ...base, code: undefined, fetch: f })
    expect(res.status).toBe(503)
    expect(f).not.toHaveBeenCalled()
  })

  it('refuse les autres méthodes et le JSON invalide', async () => {
    const f = okFetch()
    expect((await handleAnnonce(new Request('https://site.test/api/annonce'), { ...base, fetch: f })).status).toBe(405)
    expect((await handleAnnonce(post('pas du json'), { ...base, fetch: f })).status).toBe(400)
  })

  it('renvoie 502 si le webhook échoue', async () => {
    const ko = vi.fn(async () => new Response('', { status: 500 }))
    expect((await handleAnnonce(post({ code: 'secret-123' }), { ...base, fetch: ko })).status).toBe(502)
    const down = vi.fn(async () => {
      throw new Error('réseau')
    })
    expect((await handleAnnonce(post({ code: 'secret-123' }), { ...base, fetch: down })).status).toBe(502)
  })
})

describe('sameCode', () => {
  it('compare exactement', async () => {
    expect(await sameCode('abc', 'abc')).toBe(true)
    expect(await sameCode('abc', 'abd')).toBe(false)
    expect(await sameCode('abc', 'abcd')).toBe(false)
  })
})
