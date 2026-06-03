import {
  criterionKeys,
  diagnosticCriteria,
  diagnosticVersion,
  dimensionKeys,
  type CriterionKey,
  type DimensionKey,
} from '../data/bc14Diagnostic'
import {
  calculateScoreSummary,
  isValidCriterionScore,
  type DiagnosticAnswer,
  type DiagnosticAnswers,
  type DimensionScores,
} from './diagnosticScoring'

export const diagnosticStartMarker = '---BC14-DIAGNOSTIC-v1---'
export const diagnosticEndMarker = '---FIN-BC14-DIAGNOSTIC---'

export type DiagnosticClientIdentity = {
  name: string
  email: string
  activity: string
  appointmentGoal: string
  generalNotes: string
}

export type DiagnosticExportPayload = {
  version: typeof diagnosticVersion
  submittedAt: string
  client: DiagnosticClientIdentity
  answers: DiagnosticAnswers
  selfScores: DimensionScores & { total: number }
  consultantScores?: Partial<Record<DimensionKey, number>>
}

export type ImportResult =
  | { ok: true; payload: DiagnosticExportPayload }
  | { ok: false; error: string }

const emptyClient: DiagnosticClientIdentity = {
  name: '',
  email: '',
  activity: '',
  appointmentGoal: '',
  generalNotes: '',
}

export function createDiagnosticPayload(
  client: DiagnosticClientIdentity,
  answers: DiagnosticAnswers,
): DiagnosticExportPayload {
  const summary = calculateScoreSummary(answers)

  return {
    version: diagnosticVersion,
    submittedAt: new Date().toISOString(),
    client: { ...emptyClient, ...client },
    answers,
    selfScores: {
      ...summary.dimensions,
      total: summary.total,
    },
    consultantScores: {},
  }
}

export function generateDiagnosticBlock(payload: DiagnosticExportPayload): string {
  return `${diagnosticStartMarker}\n${JSON.stringify(payload, null, 2)}\n${diagnosticEndMarker}`
}

export function parseDiagnosticBlock(input: string): ImportResult {
  const normalizedInput = normalizeDiagnosticImportText(input)
  const startIndex = normalizedInput.indexOf(diagnosticStartMarker)
  const endIndex = normalizedInput.indexOf(diagnosticEndMarker)

  if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
    return {
      ok: false,
      error: 'Format invalide : les marqueurs BC14 de début et de fin sont introuvables.',
    }
  }

  const json = normalizedInput.slice(startIndex + diagnosticStartMarker.length, endIndex).trim()
  if (!json) {
    return { ok: false, error: 'Format invalide : le bloc BC14 ne contient pas de données.' }
  }

  try {
    const payload = JSON.parse(json) as unknown
    return validatePayload(payload)
  } catch {
    return {
      ok: false,
      error: 'Le bloc contient encore un problème de format. Vérifie que le texte commence par ---BC14-DIAGNOSTIC-v1--- et se termine par ---FIN-BC14-DIAGNOSTIC---.',
    }
  }
}

function normalizeDiagnosticImportText(input: string): string {
  return input
    .replace(/[“”]/g, '"')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
}

function validatePayload(payload: unknown): ImportResult {
  if (!isRecord(payload)) {
    return { ok: false, error: 'Diagnostic invalide : les données principales sont absentes.' }
  }

  if (payload.version !== diagnosticVersion) {
    return { ok: false, error: 'Diagnostic invalide : la version du bloc BC14 n’est pas reconnue.' }
  }

  if (typeof payload.submittedAt !== 'string' || !payload.submittedAt) {
    return { ok: false, error: 'Diagnostic invalide : la date d’envoi est absente.' }
  }

  const clientResult = validateClient(payload.client)
  if (!clientResult.ok) return clientResult

  const answersResult = validateAnswers(payload.answers)
  if (!answersResult.ok) return answersResult

  const summary = calculateScoreSummary(answersResult.answers)
  const expectedScores = { ...summary.dimensions, total: summary.total }
  const scoreResult = validateSelfScores(payload.selfScores, expectedScores)
  if (!scoreResult.ok) return scoreResult

  return {
    ok: true,
    payload: {
      version: diagnosticVersion,
      submittedAt: payload.submittedAt,
      client: clientResult.client,
      answers: answersResult.answers,
      selfScores: expectedScores,
      consultantScores: validateConsultantScores(payload.consultantScores),
    },
  }
}

function validateClient(value: unknown):
  | { ok: true; client: DiagnosticClientIdentity }
  | { ok: false; error: string } {
  if (!isRecord(value)) {
    return { ok: false, error: 'Diagnostic invalide : les informations client sont absentes.' }
  }

  const client = {
    name: readString(value.name),
    email: readString(value.email),
    activity: readString(value.activity),
    appointmentGoal: readString(value.appointmentGoal),
    generalNotes: readString(value.generalNotes),
  }

  if (!client.name || !client.email || !client.activity || !client.appointmentGoal) {
    return {
      ok: false,
      error: 'Diagnostic invalide : nom, email, activité et objectif du RDV sont obligatoires.',
    }
  }

  return { ok: true, client }
}

function validateAnswers(value: unknown):
  | { ok: true; answers: DiagnosticAnswers }
  | { ok: false; error: string } {
  if (!isRecord(value)) {
    return { ok: false, error: 'Diagnostic invalide : les réponses QCM sont absentes.' }
  }

  const answers: DiagnosticAnswers = {}

  for (const criterionKey of criterionKeys) {
    const rawAnswer = value[criterionKey]
    if (!isRecord(rawAnswer)) {
      return { ok: false, error: `Diagnostic invalide : réponse manquante pour ${diagnosticCriteria[criterionKey].label}.` }
    }

    const score = rawAnswer.score
    if (typeof score !== 'number' || !isValidCriterionScore(criterionKey, score)) {
      return { ok: false, error: `Diagnostic invalide : score impossible pour ${diagnosticCriteria[criterionKey].label}.` }
    }

    answers[criterionKey] = {
      score,
      choiceText: readString(rawAnswer.choiceText),
      clientNote: readString(rawAnswer.clientNote),
    }
  }

  return { ok: true, answers }
}

function validateSelfScores(
  value: unknown,
  expectedScores: DimensionScores & { total: number },
): { ok: true } | { ok: false; error: string } {
  if (!isRecord(value)) {
    return { ok: false, error: 'Diagnostic invalide : les scores auto-évalués sont absents.' }
  }

  for (const dimensionKey of dimensionKeys) {
    if (value[dimensionKey] !== expectedScores[dimensionKey]) {
      return { ok: false, error: `Diagnostic invalide : le score ${dimensionKey} ne correspond pas aux réponses.` }
    }
  }

  if (value.total !== expectedScores.total) {
    return { ok: false, error: 'Diagnostic invalide : le score total ne correspond pas aux réponses.' }
  }

  return { ok: true }
}

function validateConsultantScores(value: unknown): Partial<Record<DimensionKey, number>> {
  if (!isRecord(value)) return {}

  return dimensionKeys.reduce<Partial<Record<DimensionKey, number>>>((scores, dimensionKey) => {
    const score = value[dimensionKey]
    if (typeof score === 'number' && score >= 0 && score <= 20) {
      scores[dimensionKey] = score
    }

    return scores
  }, {})
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function makeAnswer(
  criterionKey: CriterionKey,
  score: number,
  clientNote = '',
): DiagnosticAnswer | null {
  const choice = diagnosticCriteria[criterionKey].choices.find((item) => item.score === score)
  if (!choice) return null

  return {
    score,
    choiceText: choice.text,
    clientNote,
  }
}
