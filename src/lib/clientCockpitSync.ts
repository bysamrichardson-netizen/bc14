export const clientCockpitStartMarker = '---BC14-SUIVI-CLIENT-v1---'
export const clientCockpitEndMarker = '---FIN-BC14-SUIVI-CLIENT---'
export const defaultSamCalendlyUrl = 'https://calendly.com/bysamrichardson/30min'

export type ClientActionStatus = 'todo' | 'doing' | 'done'
export type ClientDeliverableStatus = 'todo' | 'doing' | 'validated'
export type ClientAgentStatus = 'recommended' | 'next' | 'later'

export type ClientFollowUpAction = {
  id: string
  label: string
  status: ClientActionStatus
  due: string
  note: string
}

export type ClientFollowUpDeliverable = {
  name: string
  status: ClientDeliverableStatus
  note: string
}

export type ClientRecommendedAgent = {
  name: string
  url: string
  description: string
}

export type ScoresByPillar = {
  clarte: number
  offre: number
  tunnel: number
  contenu: number
  execution: number
}

export type ClientCockpitPayload = {
  clientName: string
  sessionDate: string
  currentScore: number
  initialScore: number
  targetScore: number
  currentStage: string
  priority: string
  decision: string
  summary: string
  nextMeeting: string
  bookingUrl: string
  actions: ClientFollowUpAction[]
  deliverables: ClientFollowUpDeliverable[]
  recommendedAgents: ClientRecommendedAgent[]
  scoresByPillar: ScoresByPillar
}

export function createClientCockpitBlock(payload: ClientCockpitPayload): string {
  return `${clientCockpitStartMarker}\n${JSON.stringify(payload, null, 2)}\n${clientCockpitEndMarker}`
}

export function parseClientCockpitBlock(text: string): { ok: true; payload: ClientCockpitPayload } | { ok: false; error: string } {
  const start = text.indexOf(clientCockpitStartMarker)
  const end = text.indexOf(clientCockpitEndMarker)

  if (start === -1 || end === -1 || end <= start) {
    return { ok: false, error: 'Bloc de suivi BC14 introuvable. Vérifie que les marqueurs ---BC14-SUIVI-CLIENT-v1--- et ---FIN-BC14-SUIVI-CLIENT--- sont présents.' }
  }

  const rawJson = text.slice(start + clientCockpitStartMarker.length, end).trim()
  if (!rawJson) return { ok: false, error: 'Le bloc de suivi BC14 est vide.' }

  try {
    const value = JSON.parse(rawJson) as unknown
    const payload = validatePayload(value)
    if (!payload.ok) return payload
    return { ok: true, payload: payload.payload }
  } catch {
    return { ok: false, error: 'Le JSON du bloc de suivi BC14 est illisible ou mal formé.' }
  }
}

function validatePayload(value: unknown): { ok: true; payload: ClientCockpitPayload } | { ok: false; error: string } {
  if (!isRecord(value)) return { ok: false, error: 'Le bloc de suivi BC14 doit contenir un objet JSON.' }

  const requiredTextFields = ['clientName', 'sessionDate', 'currentStage', 'priority', 'decision', 'summary'] as const
  for (const field of requiredTextFields) {
    if (typeof value[field] !== 'string') return { ok: false, error: `Champ manquant ou invalide : ${field}.` }
  }

  const requiredNumberFields = ['currentScore', 'initialScore', 'targetScore'] as const
  for (const field of requiredNumberFields) {
    if (typeof value[field] !== 'number' || Number.isNaN(value[field])) return { ok: false, error: `Champ manquant ou invalide : ${field}.` }
  }

  if (!Array.isArray(value.actions)) return { ok: false, error: 'Champ manquant ou invalide : actions.' }
  if (!Array.isArray(value.deliverables)) return { ok: false, error: 'Champ manquant ou invalide : deliverables.' }
  const scoresByPillar = normalizeScoresByPillar(value.scoresByPillar)
  if (!scoresByPillar) return { ok: false, error: 'Champ manquant ou invalide : scoresByPillar.' }

  return {
    ok: true,
    payload: {
      clientName: value.clientName as string,
      sessionDate: value.sessionDate as string,
      currentScore: clampScore(value.currentScore as number, 100),
      initialScore: clampScore(value.initialScore as number, 100),
      targetScore: Math.max(1, clampScore(value.targetScore as number, 100)),
      currentStage: value.currentStage as string,
      priority: value.priority as string,
      decision: value.decision as string,
      summary: value.summary as string,
      nextMeeting: typeof value.nextMeeting === 'string' ? value.nextMeeting : '',
      bookingUrl: normalizeBookingUrl(value.bookingUrl),
      actions: value.actions.map(normalizeAction).filter(Boolean) as ClientFollowUpAction[],
      deliverables: value.deliverables.map(normalizeDeliverable).filter(Boolean) as ClientFollowUpDeliverable[],
      recommendedAgents: Array.isArray(value.recommendedAgents) ? value.recommendedAgents.map(normalizeAgent).filter(Boolean) as ClientRecommendedAgent[] : [],
      scoresByPillar,
    },
  }
}

function normalizeAction(value: unknown, index: number): ClientFollowUpAction | null {
  if (!isRecord(value) || typeof value.label !== 'string') return null
  return {
    id: typeof value.id === 'string' && value.id.trim() ? value.id : `action-${index + 1}`,
    label: value.label,
    status: normalizeActionStatus(value.status),
    due: typeof value.due === 'string' ? value.due : '',
    note: typeof value.note === 'string' ? value.note : '',
  }
}

function normalizeDeliverable(value: unknown): ClientFollowUpDeliverable | null {
  if (!isRecord(value) || typeof value.name !== 'string') return null
  return {
    name: value.name,
    status: normalizeDeliverableStatus(value.status),
    note: typeof value.note === 'string' ? value.note : '',
  }
}

function normalizeAgent(value: unknown): ClientRecommendedAgent | null {
  if (!isRecord(value) || typeof value.name !== 'string') return null
  return {
    name: value.name,
    url: typeof value.url === 'string' ? value.url : typeof value.link === 'string' ? value.link : '',
    description: typeof value.description === 'string' ? value.description : typeof value.purpose === 'string' ? value.purpose : '',
  }
}

function normalizeBookingUrl(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return defaultSamCalendlyUrl

  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : ''
  } catch {
    return ''
  }
}

function normalizeScoresByPillar(value: unknown): ScoresByPillar | null {
  if (!isRecord(value)) return null
  const keys = ['clarte', 'offre', 'tunnel', 'contenu', 'execution'] as const
  return keys.reduce<ScoresByPillar>((scores, key) => ({
    ...scores,
    [key]: typeof value[key] === 'number' ? clampScore(value[key] as number, 20) : 0,
  }), { clarte: 0, offre: 0, tunnel: 0, contenu: 0, execution: 0 })
}

function normalizeActionStatus(value: unknown): ClientActionStatus {
  if (value === 'doing' || value === 'done') return value
  return 'todo'
}

function normalizeDeliverableStatus(value: unknown): ClientDeliverableStatus {
  if (value === 'doing' || value === 'validated') return value
  return 'todo'
}

function clampScore(value: number, max: number): number {
  return Math.max(0, Math.min(max, Math.round(value)))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
