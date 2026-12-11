import prs from '../../tests/fixtures/prs.json'
import tickets from '../../tests/fixtures/tickets.json'
import { buildModel } from './model'
import type { RawPR, RawTicket } from './types'

export const rawPrs = prs as RawPR[]
export const rawTickets = tickets as RawTicket[]
export const fixtureModel = () => buildModel(rawPrs, rawTickets)
