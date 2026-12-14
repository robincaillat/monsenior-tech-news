import { DEFAULT_WEBHOOK_URL, handleAnnonce } from '../src/server/annonce'

declare const process: { env: Record<string, string | undefined> }

export function POST(request: Request) {
  return handleAnnonce(request, {
    code: process.env.ANNONCE_CODE,
    webhookUrl: process.env.ANNONCE_WEBHOOK_URL || DEFAULT_WEBHOOK_URL,
  })
}
