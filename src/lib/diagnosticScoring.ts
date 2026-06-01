import {
  criterionKeys,
  diagnosticCriteria,
  diagnosticDimensions,
  dimensionNextActions,
  dimensionPriorities,
  type CriterionKey,
  type DimensionKey,
} from '../data/bc14Diagnostic'

export type DiagnosticAnswer = {
  score: number
  choiceText: string
  clientNote: string
}

export type DiagnosticAnswers = Partial<Record<CriterionKey, DiagnosticAnswer>>

export type DimensionScores = Record<DimensionKey, number>

export type Threshold = 'critique' | 'fragile' | 'correct' | 'solide'

export type DiagnosticScoreSummary = {
  dimensions: DimensionScores
  total: number
  redZone: DimensionKey
  priority: string
  nextAction: string
}

export const emptyDimensionScores: DimensionScores = {
  clarte: 0,
  offre: 0,
  tunnel: 0,
  contenu: 0,
  execution: 0,
}

export function getThreshold(score: number, maxScore: number): Threshold {
  const ratio = score / maxScore

  if (maxScore <= 2) {
    if (score === 0) return 'critique'
    if (score < maxScore) return 'fragile'
    return 'solide'
  }

  if (maxScore === 3) {
    if (score === 0) return 'critique'
    if (score === 1) return 'fragile'
    if (score === 2) return 'correct'
    return 'solide'
  }

  if (ratio <= 0.3) return 'critique'
  if (ratio <= 0.6) return 'fragile'
  if (ratio <= 0.8) return 'correct'
  return 'solide'
}

export function getThresholdLabel(threshold: Threshold): string {
  return {
    critique: 'Critique',
    fragile: 'Fragile',
    correct: 'Correct',
    solide: 'Solide',
  }[threshold]
}

export function calculateDimensionScores(answers: DiagnosticAnswers): DimensionScores {
  return diagnosticDimensions.reduce<DimensionScores>(
    (scores, dimension) => {
      scores[dimension.id] = dimension.criteria.reduce((total, criterionKey) => {
        const answer = answers[criterionKey]
        return total + (typeof answer?.score === 'number' ? answer.score : 0)
      }, 0)

      return scores
    },
    { ...emptyDimensionScores },
  )
}

export function calculateTotalScore(scores: DimensionScores): number {
  return Object.values(scores).reduce((total, score) => total + score, 0)
}

export function identifyRedZone(scores: DimensionScores): DimensionKey {
  return diagnosticDimensions.reduce((lowest, dimension) =>
    scores[dimension.id] < scores[lowest] ? dimension.id : lowest,
  diagnosticDimensions[0].id)
}

export function getPriorityRecommendation(redZone: DimensionKey): string {
  return dimensionPriorities[redZone]
}

export function getStrategicPriorityRecommendation(scores: DimensionScores): string {
  const redZone = identifyRedZone(scores)
  const fragile = (dimension: DimensionKey) => scores[dimension] <= 12

  if (redZone === 'tunnel') {
    if (fragile('clarte') && fragile('offre')) {
      return 'Stabiliser d’abord la Clarté puis l’Offre, avant de construire le chemin de décision.'
    }

    if (fragile('clarte')) {
      return 'Clarifier d’abord le positionnement et le problème client, puis construire le chemin de décision.'
    }

    if (fragile('offre')) {
      return 'Stabiliser l’Offre puis construire le chemin de décision.'
    }
  }

  if (redZone === 'contenu') {
    if (fragile('offre')) {
      return 'Clarifier l’Offre avant de renforcer la communication, pour que les prises de parole aient un point d’ancrage solide.'
    }

    if (fragile('tunnel')) {
      return 'Structurer le chemin de décision avant d’intensifier la communication.'
    }
  }

  if (redZone === 'execution') {
    const previousFragile = (['clarte', 'offre', 'tunnel', 'contenu'] as DimensionKey[]).find(fragile)

    if (previousFragile) {
      return `Simplifier l’exécution sans ignorer le bloc ${dimensionName(previousFragile)}, qui doit rester la priorité stratégique.`
    }
  }

  return dimensionPriorities[redZone]
}

export function getNextAction(redZone: DimensionKey): string {
  return dimensionNextActions[redZone]
}

export function calculateScoreSummary(answers: DiagnosticAnswers): DiagnosticScoreSummary {
  const dimensions = calculateDimensionScores(answers)
  const redZone = identifyRedZone(dimensions)

  return {
    dimensions,
    total: calculateTotalScore(dimensions),
    redZone,
    priority: getStrategicPriorityRecommendation(dimensions),
    nextAction: getNextAction(redZone),
  }
}

function dimensionName(dimension: DimensionKey): string {
  return {
    clarte: 'Clarté',
    offre: 'Offre',
    tunnel: 'Tunnel',
    contenu: 'Contenu',
    execution: 'Exécution',
  }[dimension]
}

export function isValidCriterionScore(criterionKey: CriterionKey, score: number): boolean {
  return diagnosticCriteria[criterionKey].choices.some((choice) => choice.score === score)
}

export function buildAnswersFromScores(scores: Partial<Record<CriterionKey, number>>): DiagnosticAnswers {
  return criterionKeys.reduce<DiagnosticAnswers>((answers, criterionKey) => {
    const score = scores[criterionKey]
    if (typeof score !== 'number') return answers

    const criterion = diagnosticCriteria[criterionKey]
    const choice = criterion.choices.find((item) => item.score === score)
    if (!choice) return answers

    answers[criterionKey] = {
      score,
      choiceText: choice.text,
      clientNote: '',
    }

    return answers
  }, {})
}
