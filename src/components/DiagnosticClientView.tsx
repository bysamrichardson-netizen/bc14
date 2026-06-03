import { useMemo, useState } from 'react'
import {
  criterionKeys,
  diagnosticCriteria,
  diagnosticDimensions,
  type CriterionKey,
} from '../data/bc14Diagnostic'
import { calculateScoreSummary, isValidCriterionScore, type DiagnosticAnswers } from '../lib/diagnosticScoring'
import {
  createDiagnosticPayload,
  diagnosticEndMarker,
  diagnosticStartMarker,
  generateDiagnosticBlock,
  type DiagnosticClientIdentity,
} from '../lib/diagnosticImportExport'
import { createBackupFilename, createClientBackup, downloadJsonBackup } from '../lib/clientBackupExport'

const emptyClient: DiagnosticClientIdentity = {
  name: '',
  email: '',
  activity: '',
  appointmentGoal: '',
  generalNotes: '',
}

type DiagnosticSnapshot = {
  id: string
  savedAt: string
  source: 'import' | 'generated'
  client: DiagnosticClientIdentity
  selectedScores: Partial<Record<CriterionKey, number>>
  notes: Partial<Record<CriterionKey, string>>
  total: number
}

type ImportedDiagnostic = {
  client: DiagnosticClientIdentity
  selectedScores: Partial<Record<CriterionKey, number>>
  notes: Partial<Record<CriterionKey, string>>
}

const diagnosticHistoryKey = 'bc14-diagnostic-client-history-v1'

export function DiagnosticClientView({ onOpenClientCockpit }: { onOpenClientCockpit?: () => void }) {
  const [client, setClient] = useState<DiagnosticClientIdentity>(emptyClient)
  const [selectedScores, setSelectedScores] = useState<Partial<Record<CriterionKey, number>>>({})
  const [notes, setNotes] = useState<Partial<Record<CriterionKey, string>>>({})
  const [generatedBlock, setGeneratedBlock] = useState('')
  const [importText, setImportText] = useState('')
  const [showImport, setShowImport] = useState(false)
  const [history, setHistory] = useState<DiagnosticSnapshot[]>(() => loadDiagnosticHistory())
  const [message, setMessage] = useState('')

  const answers = useMemo(() => buildAnswers(selectedScores, notes), [selectedScores, notes])
  const scoreSummary = useMemo(() => calculateScoreSummary(answers), [answers])
  const answeredCount = Object.keys(selectedScores).length
  const isDiagnosticComplete = answeredCount === criterionKeys.length

  const updateClient = (field: keyof DiagnosticClientIdentity, value: string) => {
    setClient((current) => ({ ...current, [field]: value }))
  }

  const generateResponses = () => {
    if (!client.name || !client.email || !client.activity || !client.appointmentGoal) {
      setMessage('Complète au minimum le nom, l’email, l’activité et l’objectif du RDV.')
      return
    }

    const missingCriterion = criterionKeys.find((criterionKey) => selectedScores[criterionKey] === undefined)
    if (missingCriterion) {
      setMessage(`Il manque une réponse : ${diagnosticCriteria[missingCriterion].label}.`)
      return
    }

    const payload = createDiagnosticPayload(client, answers)
    setGeneratedBlock(generateDiagnosticBlock(payload))
    saveSnapshot('generated', client, selectedScores, notes)
    setMessage('Bloc généré. Tu peux le copier et l’envoyer à Sam par email.')
  }

  const importExistingDiagnostic = () => {
    const result = parseExistingDiagnostic(importText)
    if (!result.ok) {
      setMessage(result.error)
      return
    }

    setClient(result.diagnostic.client)
    setSelectedScores(result.diagnostic.selectedScores)
    setNotes(result.diagnostic.notes)
    setGeneratedBlock('')
    saveSnapshot('import', result.diagnostic.client, result.diagnostic.selectedScores, result.diagnostic.notes)
    setShowImport(false)
    setImportText('')
    setMessage('Diagnostic importé. Les réponses et les notes ont été préremplies.')
  }

  const restoreSnapshot = (snapshot: DiagnosticSnapshot) => {
    setClient(snapshot.client)
    setSelectedScores(snapshot.selectedScores)
    setNotes(snapshot.notes)
    setGeneratedBlock('')
    setMessage('Version restaurée. Tu peux corriger ou régénérer le diagnostic.')
  }

  const exportDiagnosticBackup = () => {
    const exportedAt = new Date().toISOString()
    const backup = createClientBackup('diagnostic', {
      client,
      answers,
      notes,
      selectedScores,
      score: calculateScoreSummary(answers),
      exportedAt,
      history,
    }, exportedAt)

    downloadJsonBackup(createBackupFilename('diagnostic-bc14', client.name, exportedAt), backup)
    setMessage('Diagnostic exporté en JSON. Conserve ce fichier dans ton dossier de sauvegarde.')
  }

  const saveSnapshot = (
    source: DiagnosticSnapshot['source'],
    snapshotClient: DiagnosticClientIdentity,
    snapshotScores: Partial<Record<CriterionKey, number>>,
    snapshotNotes: Partial<Record<CriterionKey, string>>,
  ) => {
    const snapshotAnswers = buildAnswers(snapshotScores, snapshotNotes)
    const snapshot: DiagnosticSnapshot = {
      id: createSnapshotId(),
      savedAt: new Date().toISOString(),
      source,
      client: snapshotClient,
      selectedScores: snapshotScores,
      notes: snapshotNotes,
      total: calculateScoreSummary(snapshotAnswers).total,
    }
    setHistory((current) => {
      const next = [snapshot, ...current].slice(0, 12)
      window.localStorage.setItem(diagnosticHistoryKey, JSON.stringify(next))
      return next
    })
  }

  const copyResponses = async () => {
    if (!generatedBlock) {
      setMessage('Génère d’abord tes réponses.')
      return
    }

    try {
      await navigator.clipboard.writeText(generatedBlock)
      setMessage('Réponses copiées.')
    } catch {
      setMessage('Copie indisponible automatiquement : sélectionne le bloc et copie-le manuellement.')
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">BC14 · pré-RDV client</p>
          <h1>Diagnostic BC14</h1>
        </div>
        {onOpenClientCockpit ? (
          <nav className="topbar-actions" aria-label="Navigation client BC14">
            <button className="ghost-button active-nav" type="button" aria-current="page">Diagnostic</button>
            <button className="ghost-button" type="button" onClick={onOpenClientCockpit}>Mon Cockpit BC14</button>
            <button className="ghost-button" type="button" onClick={exportDiagnosticBackup}>Exporter mon diagnostic</button>
          </nav>
        ) : null}
      </header>

      <section className="hero-panel client-hero" aria-label="Introduction diagnostic client">
        <div>
          <p className="section-kicker">Préparer notre échange</p>
          <h2>Avant notre échange, prends 10 à 15 minutes pour remplir ce diagnostic.</h2>
          <p className="muted">
            Il ne s’agit pas d’une note, mais d’un repère pour préparer le RDV. Une fois terminé,
            clique sur “Générer mes réponses”, copie le bloc obtenu, puis renvoie-le à Sam par email.
          </p>
        </div>
        <div className="progress-pill">
          {answeredCount}/{criterionKeys.length} réponses
        </div>
      </section>

      <section className="panel diagnosis-panel import-panel" aria-labelledby="existing-diagnostic-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Diagnostic existant</p>
            <h2 id="existing-diagnostic-title">Importer un diagnostic existant</h2>
          </div>
          <button className="ghost-button" type="button" onClick={() => setShowImport((current) => !current)}>
            Importer un diagnostic existant
          </button>
        </div>
        {showImport ? (
          <>
            <textarea
              className="structured-output import-input"
              onChange={(event) => setImportText(event.target.value)}
              placeholder="Colle ici un ancien bloc ou JSON de diagnostic BC14."
              rows={8}
              value={importText}
            />
            <div className="actions-row">
              <button className="primary-button" type="button" onClick={importExistingDiagnostic}>Importer et préremplir</button>
              <button className="ghost-button" type="button" onClick={() => setImportText('')}>Vider</button>
            </div>
          </>
        ) : null}
      </section>

      {history.length > 0 ? (
        <section className="panel diagnosis-panel" aria-labelledby="diagnostic-history-title">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Historique local</p>
              <h2 id="diagnostic-history-title">Versions précédentes</h2>
            </div>
          </div>
          <div className="client-history-grid">
            {history.map((snapshot) => (
              <article className="history-card" key={snapshot.id}>
                <div>
                  <p className="section-kicker">{formatDate(snapshot.savedAt)} · {snapshot.source === 'import' ? 'Importé' : 'Généré'}</p>
                  <strong>{snapshot.client.name || 'Diagnostic sans nom'}</strong>
                  <p className="muted">Score repère : {snapshot.total}/100</p>
                </div>
                <button className="ghost-button" type="button" onClick={() => restoreSnapshot(snapshot)}>Restaurer</button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="panel diagnosis-panel" aria-labelledby="client-identity-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Étape 1</p>
            <h2 id="client-identity-title">Informations rapides</h2>
          </div>
        </div>

        <div className="form-grid">
          <label>
            Nom
            <input value={client.name} onChange={(event) => updateClient('name', event.target.value)} />
          </label>
          <label>
            Email
            <input value={client.email} type="email" onChange={(event) => updateClient('email', event.target.value)} />
          </label>
          <label>
            Activité
            <input value={client.activity} onChange={(event) => updateClient('activity', event.target.value)} />
          </label>
          <label>
            Objectif du RDV
            <input
              value={client.appointmentGoal}
              onChange={(event) => updateClient('appointmentGoal', event.target.value)}
            />
          </label>
          <label className="wide-field">
            Notes générales éventuelles
            <textarea
              value={client.generalNotes}
              onChange={(event) => updateClient('generalNotes', event.target.value)}
              rows={4}
            />
          </label>
        </div>
      </section>

      <section className="diagnostic-flow" aria-label="Questions du diagnostic BC14">
        {diagnosticDimensions.map((dimension) => (
          <div className="panel diagnosis-panel" key={dimension.id}>
            <div className="panel-heading">
              <div>
                <p className="section-kicker">Dimension</p>
                <h2>{dimension.label}</h2>
              </div>
              <div className="sub-score">{scoreSummary.dimensions[dimension.id]}/20</div>
            </div>

            <div className="criterion-list">
              {dimension.criteria.map((criterionKey) => {
                const criterion = diagnosticCriteria[criterionKey]
                const selectedScore = selectedScores[criterionKey]
                const hint = 'hint' in criterion ? criterion.hint : ''

                return (
                  <article className="criterion-card" key={criterionKey}>
                    <div className="criterion-head">
                      <span>{criterion.label} · /{criterion.maxScore}</span>
                      <h3>{criterion.question}</h3>
                      {hint ? <p>{hint}</p> : null}
                    </div>

                    <div className="choice-list">
                      {criterion.choices.map((choice) => (
                        <button
                          className={selectedScore === choice.score ? 'choice-card selected' : 'choice-card'}
                          key={`${criterionKey}-${choice.score}`}
                          type="button"
                          onClick={() => {
                            setSelectedScores((current) => ({ ...current, [criterionKey]: choice.score }))
                            setGeneratedBlock('')
                            setMessage('')
                          }}
                        >
                          <strong>{choice.score}/{criterion.maxScore}</strong>
                          <span>{choice.text}</span>
                        </button>
                      ))}
                    </div>

                    <label className="criterion-note">
                      Note éventuelle pour Sam
                      <textarea
                        value={notes[criterionKey] ?? ''}
                        onChange={(event) => {
                          setNotes((current) => ({ ...current, [criterionKey]: event.target.value }))
                          setGeneratedBlock('')
                        }}
                        rows={2}
                      />
                    </label>
                  </article>
                )
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="panel diagnosis-panel" aria-labelledby="export-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Étape 3</p>
            <h2 id="export-title">Envoyer mes réponses</h2>
          </div>
          <div className="sub-score">
            {isDiagnosticComplete
              ? `Score repère : ${scoreSummary.total}/100`
              : 'Score disponible après avoir répondu au diagnostic.'}
          </div>
        </div>

        <div className="actions-row">
          <button className="primary-button" type="button" onClick={generateResponses}>
            Générer mes réponses
          </button>
          <button className="ghost-button" type="button" onClick={copyResponses}>
            Copier mes réponses
          </button>
        </div>

        {message ? <p className="feedback-message">{message}</p> : null}

        <textarea
          className="structured-output"
          readOnly
          value={generatedBlock}
          placeholder="Le bloc structuré apparaîtra ici après génération."
          rows={12}
        />
      </section>
    </main>
  )
}

function buildAnswers(
  selectedScores: Partial<Record<CriterionKey, number>>,
  notes: Partial<Record<CriterionKey, string>>,
): DiagnosticAnswers {
  return criterionKeys.reduce<DiagnosticAnswers>((answers, criterionKey) => {
    const score = selectedScores[criterionKey]
    if (typeof score !== 'number') return answers

    const criterion = diagnosticCriteria[criterionKey]
    const choice = criterion.choices.find((item) => item.score === score)
    if (!choice) return answers

    answers[criterionKey] = {
      score,
      choiceText: choice.text,
      clientNote: notes[criterionKey] ?? '',
    }

    return answers
  }, {})
}

function parseExistingDiagnostic(input: string): { ok: true; diagnostic: ImportedDiagnostic } | { ok: false; error: string } {
  const raw = extractJson(input)
  if (!raw) return { ok: false, error: 'Colle un bloc ou un JSON de diagnostic BC14 avant d’importer.' }

  try {
    const value = JSON.parse(raw) as unknown
    return normalizeImportedDiagnostic(value)
  } catch {
    return { ok: false, error: 'JSON illisible ou mal formé.' }
  }
}

function extractJson(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ''

  const start = trimmed.indexOf(diagnosticStartMarker)
  const end = trimmed.indexOf(diagnosticEndMarker)
  if (start !== -1 && end !== -1 && end > start) {
    return trimmed.slice(start + diagnosticStartMarker.length, end).trim()
  }

  return trimmed
}

function normalizeImportedDiagnostic(value: unknown): { ok: true; diagnostic: ImportedDiagnostic } | { ok: false; error: string } {
  if (!isRecord(value)) return { ok: false, error: 'Diagnostic invalide : objet JSON attendu.' }

  const source = isRecord(value.payload) ? value.payload : value
  if (!isRecord(source)) return { ok: false, error: 'Diagnostic invalide : contenu principal absent.' }

  const client = normalizeClient(source.client)
  const answersSource = isRecord(source.answers) ? source.answers : source
  const selectedScores: Partial<Record<CriterionKey, number>> = {}
  const importedNotes: Partial<Record<CriterionKey, string>> = {}

  for (const criterionKey of criterionKeys) {
    const rawAnswer = answersSource[criterionKey]
    const score = readImportedScore(rawAnswer)
    if (typeof score === 'number' && isValidCriterionScore(criterionKey, score)) {
      selectedScores[criterionKey] = score
      importedNotes[criterionKey] = readImportedNote(rawAnswer)
    }
  }

  if (Object.keys(selectedScores).length === 0) {
    return { ok: false, error: 'Aucune réponse compatible avec le diagnostic BC14 actuel n’a été trouvée.' }
  }

  return { ok: true, diagnostic: { client, selectedScores, notes: importedNotes } }
}

function normalizeClient(value: unknown): DiagnosticClientIdentity {
  if (!isRecord(value)) return emptyClient
  return {
    name: readString(value.name) || readString(value.nom),
    email: readString(value.email) || readString(value.mail),
    activity: readString(value.activity) || readString(value.activite) || readString(value['activité']),
    appointmentGoal: readString(value.appointmentGoal) || readString(value.objectifRdv) || readString(value.objectif) || readString(value.goal),
    generalNotes: readString(value.generalNotes) || readString(value.notesGenerales) || readString(value.notes) || readString(value.context),
  }
}

function readImportedScore(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (!isRecord(value)) return null
  return typeof value.score === 'number' ? value.score : null
}

function readImportedNote(value: unknown): string {
  if (!isRecord(value)) return ''
  return readString(value.clientNote) || readString(value.note) || readString(value.notes) || readString(value.comment)
}

function loadDiagnosticHistory(): DiagnosticSnapshot[] {
  try {
    const saved = window.localStorage.getItem(diagnosticHistoryKey)
    if (!saved) return []
    const parsed = JSON.parse(saved) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isSnapshot)
  } catch {
    return []
  }
}

function isSnapshot(value: unknown): value is DiagnosticSnapshot {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.savedAt === 'string'
    && isRecord(value.client)
    && isRecord(value.selectedScores)
    && isRecord(value.notes)
}

function createSnapshotId(): string {
  return `diagnostic-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
