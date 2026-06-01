import { useEffect, useMemo, useState } from 'react'
import {
  diagnosticCriteria,
  diagnosticDimensions,
  dimensionLabels,
  type DimensionKey,
} from '../data/bc14Diagnostic'
import {
  calculateTotalScore,
  getNextAction,
  getStrategicPriorityRecommendation,
  getThreshold,
  getThresholdLabel,
  identifyRedZone,
  type DiagnosticAnswers,
  type DimensionScores,
} from '../lib/diagnosticScoring'
import { parseDiagnosticBlock, type DiagnosticExportPayload } from '../lib/diagnosticImportExport'

type ClientStatus = 'prospect' | 'autonome' | 'premium' | 'termine'
type DeliverableStatus = 'todo' | 'doing' | 'validated'

type ClientProfile = {
  name: string
  email: string
  activity: string
  mainGoal: string
  mainProblem: string
  currentOffer: string
  currentTarget: string
  quickContext: string
  status: ClientStatus
}

type SamAnalysis = {
  observedBlurZones: string
  observedContradictions: string
  realPriorityBlock: string
  strategicDecision: string
  nextActionBeforeMeeting: string
  internalNotes: string
}

type ClientSynthesis = {
  id: string
  createdAt: string
  content: string
}

type ClientDiagnostic = {
  id: string
  importedAt: string
  answers: DiagnosticAnswers
  selfScores: DimensionScores
  consultantScores: DimensionScores
  scoreGlobal: number
  redZone: DimensionKey
  strategicPriority: string
  samAnalysis: SamAnalysis
  syntheses: ClientSynthesis[]
}

type Deliverable = {
  id: string
  label: string
  status: DeliverableStatus
  note: string
}

type ClientRecord = {
  id: string
  profile: ClientProfile
  diagnostics: ClientDiagnostic[]
  deliverables: Deliverable[]
}

type Workbook = {
  clients: ClientRecord[]
  activeClientId: string
  activeDiagnosticId: string
}

type WorkbookView = 'clients' | 'dossier'

type Props = {
  onOpenClientDiagnostic: () => void
}

const storageKey = 'bc14-client-workbook-v1'
const legacyStorageKey = 'bc14-consultant-cockpit-v2'

const emptySamAnalysis: SamAnalysis = {
  observedBlurZones: '',
  observedContradictions: '',
  realPriorityBlock: '',
  strategicDecision: '',
  nextActionBeforeMeeting: '',
  internalNotes: '',
}

const emptyWorkbook: Workbook = {
  clients: [],
  activeClientId: '',
  activeDiagnosticId: '',
}

const statusLabels: Record<ClientStatus, string> = {
  prospect: 'Prospect',
  autonome: 'Autonome',
  premium: 'Premium',
  termine: 'Terminé',
}

const deliverableStatusLabels: Record<DeliverableStatus, string> = {
  todo: 'À faire',
  doing: 'En cours',
  validated: 'Validé',
}

const deliverableTemplates = [
  'Carte stratégique',
  'Offre 1 page',
  'Message central',
  'Tunnel simple',
  'Page de capture / vente',
  'Plan de contenu',
  'Séquence email',
  'Projet Bras Droit IA',
  'Autre',
]

export function ConsultantCockpit({ onOpenClientDiagnostic }: Props) {
  const [workbook, setWorkbook] = useState<Workbook>(() => loadWorkbook())
  const [view, setView] = useState<WorkbookView>(() => (workbook.activeClientId ? 'dossier' : 'clients'))
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState('')

  const activeClient = workbook.clients.find((client) => client.id === workbook.activeClientId) ?? null
  const activeDiagnostic = activeClient?.diagnostics.find((diagnostic) => diagnostic.id === workbook.activeDiagnosticId)
    ?? activeClient?.diagnostics[activeClient.diagnostics.length - 1]
    ?? null

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(workbook))
  }, [workbook])

  const clientRows = useMemo(() => workbook.clients.map(getClientRow), [workbook.clients])

  const importDiagnostic = () => {
    const result = parseDiagnosticBlock(importText)
    if (!result.ok) {
      setMessage(result.error)
      return
    }

    const diagnostic = createDiagnostic(result.payload)
    const email = result.payload.client.email.trim().toLowerCase()
    let openedClientId = ''

    setWorkbook((current) => {
      const existing = current.clients.find((client) => client.profile.email.trim().toLowerCase() === email)

      if (existing) {
        openedClientId = existing.id
        return {
          clients: current.clients.map((client) => client.id === existing.id
            ? {
                ...client,
                profile: mergeImportedProfile(client.profile, result.payload),
                diagnostics: [...client.diagnostics, diagnostic],
              }
            : client),
          activeClientId: existing.id,
          activeDiagnosticId: diagnostic.id,
        }
      }

      const client = createClientFromPayload(result.payload, diagnostic)
      openedClientId = client.id
      return {
        clients: [...current.clients, client],
        activeClientId: client.id,
        activeDiagnosticId: diagnostic.id,
      }
    })

    setImportText('')
    setView('dossier')
    setMessage(openedClientId ? 'Diagnostic importé dans le dossier client.' : 'Diagnostic importé.')
  }

  const openClient = (clientId: string) => {
    const client = workbook.clients.find((item) => item.id === clientId)
    setWorkbook((current) => ({
      ...current,
      activeClientId: clientId,
      activeDiagnosticId: client?.diagnostics[client.diagnostics.length - 1]?.id ?? '',
    }))
    setView('dossier')
    setMessage('')
  }

  const updateClientProfile = (field: keyof ClientProfile, value: string) => {
    if (!activeClient) return
    setWorkbook((current) => updateClient(current, activeClient.id, (client) => ({
      ...client,
      profile: { ...client.profile, [field]: value },
    })))
  }

  const updateActiveDiagnostic = (updater: (diagnostic: ClientDiagnostic) => ClientDiagnostic) => {
    if (!activeClient || !activeDiagnostic) return
    setWorkbook((current) => updateClient(current, activeClient.id, (client) => ({
      ...client,
      diagnostics: client.diagnostics.map((diagnostic) => diagnostic.id === activeDiagnostic.id ? updater(diagnostic) : diagnostic),
    })))
  }

  const updateConsultantScore = (dimension: DimensionKey, score: number) => {
    updateActiveDiagnostic((diagnostic) => withUpdatedConsultantScores(diagnostic, {
      ...diagnostic.consultantScores,
      [dimension]: score,
    }))
  }

  const updateSamAnalysis = (field: keyof SamAnalysis, value: string) => {
    updateActiveDiagnostic((diagnostic) => ({
      ...diagnostic,
      samAnalysis: { ...diagnostic.samAnalysis, [field]: value },
    }))
  }

  const generateSynthesis = () => {
    if (!activeClient || !activeDiagnostic) {
      setMessage('Importe d’abord un diagnostic client avant de générer une synthèse.')
      return
    }

    const synthesis: ClientSynthesis = {
      id: createId('synthesis'),
      createdAt: new Date().toISOString(),
      content: buildClientSynthesis(activeClient, activeDiagnostic),
    }

    updateActiveDiagnostic((diagnostic) => ({ ...diagnostic, syntheses: [...diagnostic.syntheses, synthesis] }))
    setMessage('Synthèse client générée et ajoutée au dossier.')
  }

  const updateSynthesis = (synthesisId: string, content: string) => {
    updateActiveDiagnostic((diagnostic) => ({
      ...diagnostic,
      syntheses: diagnostic.syntheses.map((synthesis) => synthesis.id === synthesisId ? { ...synthesis, content } : synthesis),
    }))
  }

  const copySynthesis = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content)
      setMessage('Synthèse client copiée.')
    } catch {
      setMessage('Copie automatique indisponible : sélectionne la synthèse et copie-la manuellement.')
    }
  }

  const updateDeliverable = (deliverableId: string, updates: Partial<Deliverable>) => {
    if (!activeClient) return
    setWorkbook((current) => updateClient(current, activeClient.id, (client) => ({
      ...client,
      deliverables: client.deliverables.map((deliverable) => deliverable.id === deliverableId
        ? { ...deliverable, ...updates }
        : deliverable),
    })))
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">BC14 · classeur client local</p>
          <h1>Classeur client BC14</h1>
        </div>
        <nav className="topbar-actions" aria-label="Navigation cockpit">
          <button className="ghost-button" type="button" onClick={() => setView('clients')}>Clients</button>
          <button className="ghost-button" type="button" onClick={onOpenClientDiagnostic}>Diagnostic client</button>
          <button className="ghost-button" type="button" disabled={!activeClient} onClick={() => setView('dossier')}>Dossier actif</button>
          <div className="save-state">Sauvegarde locale active</div>
        </nav>
      </header>

      {view === 'clients' ? (
        <ClientsView
          clientRows={clientRows}
          importDiagnostic={importDiagnostic}
          importText={importText}
          message={message}
          openClient={openClient}
          setImportText={setImportText}
        />
      ) : activeClient && activeDiagnostic ? (
        <ClientDossierView
          activeClient={activeClient}
          activeDiagnostic={activeDiagnostic}
          copySynthesis={copySynthesis}
          generateSynthesis={generateSynthesis}
          message={message}
          setActiveDiagnostic={(diagnosticId) => setWorkbook((current) => ({ ...current, activeDiagnosticId: diagnosticId }))}
          updateClientProfile={updateClientProfile}
          updateConsultantScore={updateConsultantScore}
          updateDeliverable={updateDeliverable}
          updateSamAnalysis={updateSamAnalysis}
          updateSynthesis={updateSynthesis}
        />
      ) : (
        <section className="panel diagnosis-panel">
          <p className="section-kicker">Dossier actif</p>
          <h2>Aucun dossier client ouvert</h2>
          <p className="muted">Importe un diagnostic client ou ouvre un dossier depuis la vue Clients.</p>
        </section>
      )}
    </main>
  )
}

type ClientRow = {
  id: string
  name: string
  email: string
  activity: string
  status: ClientStatus
  lastScore: number | null
  currentPriority: string
  lastDiagnosticDate: string
}

function ClientsView({
  clientRows,
  importDiagnostic,
  importText,
  message,
  openClient,
  setImportText,
}: {
  clientRows: ClientRow[]
  importDiagnostic: () => void
  importText: string
  message: string
  openClient: (clientId: string) => void
  setImportText: (value: string) => void
}) {
  return (
    <>
      <section className="hero-panel" aria-label="Vue clients">
        <div>
          <p className="section-kicker">Clients</p>
          <h2>{clientRows.length} dossier{clientRows.length > 1 ? 's' : ''} client enregistré{clientRows.length > 1 ? 's' : ''}</h2>
          <p className="muted">Un classeur local simple pour conserver diagnostics, décisions, synthèses et livrables.</p>
        </div>
      </section>

      <section className="panel diagnosis-panel import-panel" aria-labelledby="import-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Pré-RDV</p>
            <h2 id="import-title">Importer un diagnostic client</h2>
          </div>
        </div>
        <textarea
          className="structured-output import-input"
          onChange={(event) => setImportText(event.target.value)}
          placeholder="Colle ici le bloc reçu par email entre les marqueurs BC14."
          rows={7}
          value={importText}
        />
        <div className="actions-row">
          <button className="primary-button" type="button" onClick={importDiagnostic}>Importer</button>
          <button className="ghost-button" type="button" onClick={() => setImportText('')}>Vider le champ</button>
        </div>
        {message ? <p className="feedback-message">{message}</p> : null}
      </section>

      <section className="panel diagnosis-panel" aria-labelledby="clients-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Classeur</p>
            <h2 id="clients-title">Liste clients</h2>
          </div>
        </div>
        <div className="client-list">
          {clientRows.length === 0 ? <p className="muted">Aucun client pour l’instant. Importe un diagnostic pour créer le premier dossier.</p> : null}
          {clientRows.map((client) => (
            <article className="client-row" key={client.id}>
              <div>
                <strong>{client.name || 'Client sans nom'}</strong>
                <span>{client.email}</span>
              </div>
              <div>{client.activity || 'Activité non renseignée'}</div>
              <div><span className="status-chip">{statusLabels[client.status]}</span></div>
              <div>{client.lastScore === null ? '—' : `${client.lastScore}/100`}</div>
              <div>{client.currentPriority}</div>
              <div>{client.lastDiagnosticDate || '—'}</div>
              <button className="ghost-button" type="button" onClick={() => openClient(client.id)}>Ouvrir le dossier</button>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}

function ClientDossierView({
  activeClient,
  activeDiagnostic,
  copySynthesis,
  generateSynthesis,
  message,
  setActiveDiagnostic,
  updateClientProfile,
  updateConsultantScore,
  updateDeliverable,
  updateSamAnalysis,
  updateSynthesis,
}: {
  activeClient: ClientRecord
  activeDiagnostic: ClientDiagnostic
  copySynthesis: (content: string) => void
  generateSynthesis: () => void
  message: string
  setActiveDiagnostic: (diagnosticId: string) => void
  updateClientProfile: (field: keyof ClientProfile, value: string) => void
  updateConsultantScore: (dimension: DimensionKey, score: number) => void
  updateDeliverable: (deliverableId: string, updates: Partial<Deliverable>) => void
  updateSamAnalysis: (field: keyof SamAnalysis, value: string) => void
  updateSynthesis: (synthesisId: string, content: string) => void
}) {
  return (
    <>
      <section className="hero-panel" aria-label="Dossier client actif">
        <div>
          <p className="section-kicker">Dossier actif</p>
          <h2>{activeClient.profile.name || 'Client sans nom'}</h2>
          <p className="muted">{activeClient.profile.activity || 'Activité non renseignée'} · {activeClient.diagnostics.length} diagnostic{activeClient.diagnostics.length > 1 ? 's' : ''}</p>
        </div>
        <div className="global-score" aria-label={`Score global ${activeDiagnostic.scoreGlobal} sur 100`}>
          <span>{activeDiagnostic.scoreGlobal}</span>
          <small>/100</small>
        </div>
      </section>

      <div className="cockpit-grid">
        <section className="panel client-panel" aria-labelledby="client-title">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Fiche client</p>
              <h2 id="client-title">Informations</h2>
            </div>
          </div>
          <div className="form-grid">
            <label>Nom<input value={activeClient.profile.name} onChange={(event) => updateClientProfile('name', event.target.value)} /></label>
            <label>Email<input type="email" value={activeClient.profile.email} onChange={(event) => updateClientProfile('email', event.target.value)} /></label>
            <label>Activité<input value={activeClient.profile.activity} onChange={(event) => updateClientProfile('activity', event.target.value)} /></label>
            <label>Statut client<select value={activeClient.profile.status} onChange={(event) => updateClientProfile('status', event.target.value)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Objectif principal<input value={activeClient.profile.mainGoal} onChange={(event) => updateClientProfile('mainGoal', event.target.value)} /></label>
            <label>Problème principal<input value={activeClient.profile.mainProblem} onChange={(event) => updateClientProfile('mainProblem', event.target.value)} /></label>
            <label>Offre actuelle<input value={activeClient.profile.currentOffer} onChange={(event) => updateClientProfile('currentOffer', event.target.value)} /></label>
            <label>Cible actuelle<input value={activeClient.profile.currentTarget} onChange={(event) => updateClientProfile('currentTarget', event.target.value)} /></label>
            <label className="wide-field">Contexte rapide<textarea rows={4} value={activeClient.profile.quickContext} onChange={(event) => updateClientProfile('quickContext', event.target.value)} /></label>
          </div>
        </section>

        <aside className="panel recommendation-panel" aria-labelledby="priority-title">
          <p className="section-kicker">Lecture immédiate</p>
          <h2 id="priority-title">Diagnostic actif</h2>
          <label>
            Historique diagnostics
            <select value={activeDiagnostic.id} onChange={(event) => setActiveDiagnostic(event.target.value)}>
              {activeClient.diagnostics.map((diagnostic) => (
                <option key={diagnostic.id} value={diagnostic.id}>{formatDate(diagnostic.importedAt)} · {diagnostic.scoreGlobal}/100</option>
              ))}
            </select>
          </label>
          <div className="priority-block critical">
            <span>Zone rouge principale</span>
            <strong>{dimensionLabels[activeDiagnostic.redZone]}</strong>
            <p>Score le plus faible du diagnostic consultant.</p>
          </div>
          <div className="priority-block">
            <span>Priorité stratégique</span>
            <p>{activeDiagnostic.strategicPriority}</p>
          </div>
          <div className="priority-block action">
            <span>Prochaine action suggérée</span>
            <p>{getNextAction(activeDiagnostic.redZone)}</p>
          </div>
        </aside>
      </div>

      <ScoresSection activeDiagnostic={activeDiagnostic} updateConsultantScore={updateConsultantScore} />
      <SamAnalysisSection analysis={activeDiagnostic.samAnalysis} updateSamAnalysis={updateSamAnalysis} />
      <SynthesesSection copySynthesis={copySynthesis} generateSynthesis={generateSynthesis} message={message} syntheses={activeDiagnostic.syntheses} updateSynthesis={updateSynthesis} />
      <DeliverablesSection deliverables={activeClient.deliverables} updateDeliverable={updateDeliverable} />
      <AnswersSection activeDiagnostic={activeDiagnostic} />
    </>
  )
}

function ScoresSection({ activeDiagnostic, updateConsultantScore }: { activeDiagnostic: ClientDiagnostic; updateConsultantScore: (dimension: DimensionKey, score: number) => void }) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="scores-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">Diagnostic</p>
          <h2 id="scores-title">Scores client et ajustement consultant</h2>
        </div>
        <p className="muted compact">Le score consultant reste ajustable pendant le RDV.</p>
      </div>
      <div className="diagnosis-list">
        {diagnosticDimensions.map((dimension) => {
          const selfScore = activeDiagnostic.selfScores[dimension.id]
          const consultantScore = activeDiagnostic.consultantScores[dimension.id]
          const threshold = getThreshold(consultantScore, 20)
          return (
            <article className="diagnosis-row" key={dimension.id}>
              <div className="dimension-copy">
                <div className="dimension-title">
                  <h3>{dimension.label}</h3>
                  <span className={`status ${threshold}`}>{getThresholdLabel(threshold)}</span>
                </div>
                <p>Auto-évaluation client : {selfScore}/20</p>
              </div>
              <div className="score-control">
                <output>{consultantScore}/20</output>
                <input aria-label={`Score consultant ${dimension.label}`} max="20" min="0" onChange={(event) => updateConsultantScore(dimension.id, Number(event.target.value))} type="range" value={consultantScore} />
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function SamAnalysisSection({ analysis, updateSamAnalysis }: { analysis: SamAnalysis; updateSamAnalysis: (field: keyof SamAnalysis, value: string) => void }) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="sam-analysis-title">
      <div className="panel-heading">
        <div><p className="section-kicker">Sam seulement</p><h2 id="sam-analysis-title">Analyse Sam</h2></div>
        <p className="muted compact">Notes internes conservées avec ce diagnostic.</p>
      </div>
      <div className="analysis-grid">
        <label>Zones de flou observées<textarea value={analysis.observedBlurZones} onChange={(event) => updateSamAnalysis('observedBlurZones', event.target.value)} rows={3} /></label>
        <label>Contradictions observées<textarea value={analysis.observedContradictions} onChange={(event) => updateSamAnalysis('observedContradictions', event.target.value)} rows={3} /></label>
        <label>Bloc prioritaire réel<textarea value={analysis.realPriorityBlock} onChange={(event) => updateSamAnalysis('realPriorityBlock', event.target.value)} rows={3} /></label>
        <label>Décision stratégique<textarea value={analysis.strategicDecision} onChange={(event) => updateSamAnalysis('strategicDecision', event.target.value)} rows={3} /></label>
        <label>Prochaine action avant le prochain RDV<textarea value={analysis.nextActionBeforeMeeting} onChange={(event) => updateSamAnalysis('nextActionBeforeMeeting', event.target.value)} rows={3} /></label>
        <label>Notes internes complémentaires<textarea value={analysis.internalNotes} onChange={(event) => updateSamAnalysis('internalNotes', event.target.value)} rows={3} /></label>
      </div>
    </section>
  )
}

function SynthesesSection({ copySynthesis, generateSynthesis, message, syntheses, updateSynthesis }: { copySynthesis: (content: string) => void; generateSynthesis: () => void; message: string; syntheses: ClientSynthesis[]; updateSynthesis: (synthesisId: string, content: string) => void }) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="client-synthesis-title">
      <div className="panel-heading">
        <div><p className="section-kicker">Synthèses client</p><h2 id="client-synthesis-title">Historique des synthèses</h2></div>
        <p className="muted compact">Chaque synthèse est sauvegardée et modifiable.</p>
      </div>
      <div className="actions-row"><button className="primary-button" type="button" onClick={generateSynthesis}>Générer une nouvelle synthèse</button></div>
      {message ? <p className="feedback-message">{message}</p> : null}
      {syntheses.length === 0 ? <p className="muted">Aucune synthèse générée pour ce diagnostic.</p> : null}
      <div className="synthesis-list">
        {syntheses.map((synthesis) => (
          <article className="synthesis-card" key={synthesis.id}>
            <div className="panel-heading compact-heading"><p className="section-kicker">{formatDate(synthesis.createdAt)}</p><button className="ghost-button" type="button" onClick={() => copySynthesis(synthesis.content)}>Copier</button></div>
            <textarea className="structured-output synthesis-output" value={synthesis.content} onChange={(event) => updateSynthesis(synthesis.id, event.target.value)} rows={16} />
          </article>
        ))}
      </div>
    </section>
  )
}

function DeliverablesSection({ deliverables, updateDeliverable }: { deliverables: Deliverable[]; updateDeliverable: (deliverableId: string, updates: Partial<Deliverable>) => void }) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="deliverables-title">
      <div className="panel-heading"><div><p className="section-kicker">Livrables</p><h2 id="deliverables-title">Checklist BC14</h2></div></div>
      <div className="deliverable-list">
        {deliverables.map((deliverable) => (
          <article className="deliverable-row" key={deliverable.id}>
            <strong>{deliverable.label}</strong>
            <select value={deliverable.status} onChange={(event) => updateDeliverable(deliverable.id, { status: event.target.value as DeliverableStatus })}>
              {Object.entries(deliverableStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input value={deliverable.note} onChange={(event) => updateDeliverable(deliverable.id, { note: event.target.value })} placeholder="Note courte" />
          </article>
        ))}
      </div>
    </section>
  )
}

function AnswersSection({ activeDiagnostic }: { activeDiagnostic: ClientDiagnostic }) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="answers-title">
      <div className="panel-heading"><div><p className="section-kicker">Détail importé</p><h2 id="answers-title">Réponses et notes client</h2></div></div>
      <div className="answer-grid">
        {diagnosticDimensions.map((dimension) => (
          <div className="answer-group" key={dimension.id}>
            <h3>{dimension.label}</h3>
            {dimension.criteria.map((criterionKey) => {
              const criterion = diagnosticCriteria[criterionKey]
              const answer = activeDiagnostic.answers[criterionKey]
              return <article className="answer-card" key={criterionKey}><strong>{criterion.label} · {answer?.score ?? 0}/{criterion.maxScore}</strong><p>{answer?.choiceText}</p>{answer?.clientNote ? <em>{answer.clientNote}</em> : null}</article>
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

function createClientFromPayload(payload: DiagnosticExportPayload, diagnostic: ClientDiagnostic): ClientRecord {
  return {
    id: createId('client'),
    profile: {
      name: payload.client.name,
      email: payload.client.email,
      activity: payload.client.activity,
      mainGoal: payload.client.appointmentGoal,
      mainProblem: '',
      currentOffer: '',
      currentTarget: '',
      quickContext: payload.client.generalNotes,
      status: 'prospect',
    },
    diagnostics: [diagnostic],
    deliverables: createDefaultDeliverables(),
  }
}

function createDiagnostic(payload: DiagnosticExportPayload): ClientDiagnostic {
  const selfScores = readSelfScores(payload)
  return withUpdatedConsultantScores({
    id: createId('diagnostic'),
    importedAt: payload.submittedAt,
    answers: payload.answers,
    selfScores,
    consultantScores: { ...selfScores },
    scoreGlobal: calculateTotalScore(selfScores),
    redZone: identifyRedZone(selfScores),
    strategicPriority: getStrategicPriorityRecommendation(selfScores),
    samAnalysis: { ...emptySamAnalysis },
    syntheses: [],
  }, selfScores)
}

function withUpdatedConsultantScores(diagnostic: ClientDiagnostic, consultantScores: DimensionScores): ClientDiagnostic {
  const redZone = identifyRedZone(consultantScores)
  return {
    ...diagnostic,
    consultantScores,
    scoreGlobal: calculateTotalScore(consultantScores),
    redZone,
    strategicPriority: getStrategicPriorityRecommendation(consultantScores),
  }
}

function readSelfScores(payload: DiagnosticExportPayload): DimensionScores {
  return {
    clarte: payload.selfScores.clarte,
    offre: payload.selfScores.offre,
    tunnel: payload.selfScores.tunnel,
    contenu: payload.selfScores.contenu,
    execution: payload.selfScores.execution,
  }
}

function mergeImportedProfile(profile: ClientProfile, payload: DiagnosticExportPayload): ClientProfile {
  return {
    ...profile,
    name: profile.name || payload.client.name,
    email: profile.email || payload.client.email,
    activity: profile.activity || payload.client.activity,
    mainGoal: payload.client.appointmentGoal || profile.mainGoal,
    quickContext: payload.client.generalNotes || profile.quickContext,
  }
}

function createDefaultDeliverables(): Deliverable[] {
  return deliverableTemplates.map((label) => ({ id: createId('deliverable'), label, status: 'todo', note: '' }))
}

function getClientRow(client: ClientRecord): ClientRow {
  const lastDiagnostic = client.diagnostics[client.diagnostics.length - 1]
  return {
    id: client.id,
    name: client.profile.name,
    email: client.profile.email,
    activity: client.profile.activity,
    status: client.profile.status,
    lastScore: lastDiagnostic?.scoreGlobal ?? null,
    currentPriority: lastDiagnostic?.strategicPriority ?? 'Aucune priorité calculée',
    lastDiagnosticDate: lastDiagnostic ? formatDate(lastDiagnostic.importedAt) : '',
  }
}

function updateClient(workbook: Workbook, clientId: string, updater: (client: ClientRecord) => ClientRecord): Workbook {
  return { ...workbook, clients: workbook.clients.map((client) => client.id === clientId ? updater(client) : client) }
}

function loadWorkbook(): Workbook {
  try {
    const saved = window.localStorage.getItem(storageKey)
    if (saved) return normalizeWorkbook(JSON.parse(saved))

    const legacy = window.localStorage.getItem(legacyStorageKey)
    if (!legacy) return emptyWorkbook

    return migrateLegacyCockpit(JSON.parse(legacy))
  } catch {
    return emptyWorkbook
  }
}

function normalizeWorkbook(value: Partial<Workbook>): Workbook {
  const clients = (value.clients ?? []).map(normalizeClient)
  const activeClientId = clients.some((client) => client.id === value.activeClientId) ? value.activeClientId ?? '' : clients[0]?.id ?? ''
  const activeClient = clients.find((client) => client.id === activeClientId)
  const activeDiagnosticId = activeClient?.diagnostics.some((diagnostic) => diagnostic.id === value.activeDiagnosticId)
    ? value.activeDiagnosticId ?? ''
    : activeClient?.diagnostics[activeClient.diagnostics.length - 1]?.id ?? ''
  return { clients, activeClientId, activeDiagnosticId }
}

function normalizeClient(value: Partial<ClientRecord>): ClientRecord {
  const diagnostics = (value.diagnostics ?? []).map(normalizeDiagnostic)
  return {
    id: value.id ?? createId('client'),
    profile: { status: 'prospect', name: '', email: '', activity: '', mainGoal: '', mainProblem: '', currentOffer: '', currentTarget: '', quickContext: '', ...value.profile },
    diagnostics,
    deliverables: value.deliverables?.length ? value.deliverables.map((deliverable) => ({ id: deliverable.id, label: deliverable.label, status: deliverable.status, note: deliverable.note })) : createDefaultDeliverables(),
  }
}

function normalizeDiagnostic(value: Partial<ClientDiagnostic>): ClientDiagnostic {
  const selfScores = { clarte: 0, offre: 0, tunnel: 0, contenu: 0, execution: 0, ...value.selfScores }
  const consultantScores = { ...selfScores, ...value.consultantScores }
  return withUpdatedConsultantScores({
    id: value.id ?? createId('diagnostic'),
    importedAt: value.importedAt ?? new Date().toISOString(),
    answers: value.answers ?? {},
    selfScores,
    consultantScores,
    scoreGlobal: value.scoreGlobal ?? calculateTotalScore(consultantScores),
    redZone: value.redZone ?? identifyRedZone(consultantScores),
    strategicPriority: value.strategicPriority ?? getStrategicPriorityRecommendation(consultantScores),
    samAnalysis: { ...emptySamAnalysis, ...value.samAnalysis },
    syntheses: value.syntheses ?? [],
  }, consultantScores)
}

function migrateLegacyCockpit(value: { client?: Partial<ClientProfile>; answers?: DiagnosticAnswers; selfScores?: DimensionScores; consultantScores?: DimensionScores; importedAt?: string; samAnalysis?: SamAnalysis; clientSynthesis?: string }): Workbook {
  if (!value.importedAt || !value.answers || !value.selfScores) return emptyWorkbook
  const diagnostic = normalizeDiagnostic({
    importedAt: value.importedAt,
    answers: value.answers,
    selfScores: value.selfScores,
    consultantScores: value.consultantScores,
    samAnalysis: value.samAnalysis,
    syntheses: value.clientSynthesis ? [{ id: createId('synthesis'), createdAt: new Date().toISOString(), content: value.clientSynthesis }] : [],
  })
  const client: ClientRecord = {
    id: createId('client'),
    profile: { status: 'prospect', name: '', email: '', activity: '', mainGoal: '', mainProblem: '', currentOffer: '', currentTarget: '', quickContext: '', ...value.client },
    diagnostics: [diagnostic],
    deliverables: createDefaultDeliverables(),
  }
  return { clients: [client], activeClientId: client.id, activeDiagnosticId: diagnostic.id }
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function dimensionDisplay(dimension: DimensionKey): string {
  return {
    clarte: 'la clarté',
    offre: 'l’offre',
    tunnel: 'le tunnel',
    contenu: 'le contenu',
    execution: 'l’exécution',
  }[dimension]
}

function buildClientSynthesis(client: ClientRecord, diagnostic: ClientDiagnostic): string {
  const clientName = client.profile.name || 'le client'
  const redZoneLabel = dimensionLabels[diagnostic.redZone]
  const redZoneReadable = dimensionDisplay(diagnostic.redZone)
  const solidDimensions = diagnosticDimensions.filter((dimension) => diagnostic.consultantScores[dimension.id] >= 14).map((dimension) => dimension.label)
  const clientNotes = Object.values(diagnostic.answers).map((answer) => answer?.clientNote?.trim()).filter(Boolean).slice(0, 3)
  const hasInternalPriority = Boolean(diagnostic.samAnalysis.realPriorityBlock.trim())
  const hasStrategicDecision = Boolean(diagnostic.samAnalysis.strategicDecision.trim())
  const hasSpecificNextAction = Boolean(diagnostic.samAnalysis.nextActionBeforeMeeting.trim())
  const priority = hasInternalPriority
    ? 'La lecture du rendez-vous confirme que cet axe doit être traité en premier, avant d’ajouter de nouvelles actions ou de complexifier le système.'
    : diagnostic.strategicPriority
  const nextAction = hasSpecificNextAction
    ? `La prochaine étape consiste à poser une action courte, concrète et directement reliée à ${redZoneReadable}, afin d’arriver au prochain échange avec un élément vérifiable.`
    : getNextAction(diagnostic.redZone)

  return `# Synthèse du diagnostic BC14

## 1. Contexte

${clientName} développe une activité de ${client.profile.activity || 'consulting / expertise'}. L’objectif exprimé pour ce rendez-vous est : ${client.profile.mainGoal || 'clarifier les priorités de structuration'}. ${client.profile.mainProblem ? `Le problème principal identifié est : ${client.profile.mainProblem}.` : 'Le diagnostic sert à préciser ce qui doit être consolidé en priorité.'}

${client.profile.quickContext ? `Contexte partagé : ${client.profile.quickContext}` : ''}

## 2. Lecture globale

Le diagnostic donne un score repère de ${diagnostic.scoreGlobal}/100 côté lecture consultant. Ce chiffre n’est pas une note : il sert à situer le niveau de structuration actuel et à décider dans quel ordre avancer. À ce stade, ${clientName} dispose déjà de plusieurs éléments exploitables, mais le système gagne à être simplifié et priorisé pour devenir plus lisible et plus vendable.

## 3. Ce qui est déjà clair

${solidDimensions.length > 0 ? `Les dimensions les plus solides aujourd’hui sont : ${solidDimensions.join(', ')}.` : 'Certains éléments de l’activité sont déjà présents, même s’ils demandent encore à être mieux formulés et reliés entre eux.'}

${clientNotes.length > 0 ? `Les notes partagées dans le diagnostic montrent notamment ces points d’appui : ${clientNotes.join(' / ')}.` : 'La base de travail est suffisante pour avancer vers une clarification concrète.'}

## 4. Ce qui bloque aujourd’hui

${redZoneReadable.charAt(0).toUpperCase() + redZoneReadable.slice(1)} semble être le premier axe à consolider, car plusieurs éléments demandent encore à être formulés plus simplement et reliés à une décision claire. ${diagnostic.samAnalysis.observedBlurZones.trim() ? 'Pendant l’échange, certains points ont montré qu’un travail de clarification aiderait à rendre le système plus immédiatement compréhensible.' : ''} ${diagnostic.samAnalysis.observedContradictions.trim() ? 'Il existe aussi quelques écarts à aligner entre l’intention, la formulation et la mise en action.' : ''}

## 5. Priorité recommandée

La priorité recommandée est : ${redZoneLabel}.

${priority}

${hasStrategicDecision ? 'Décision retenue pendant le rendez-vous : concentrer le travail sur l’axe prioritaire avant d’élargir le plan d’action.' : ''}

## 6. Prochaine action

${nextAction}

Cette action doit rester simple, observable et réalisable avant le prochain échange.

## 7. Conclusion

Ce diagnostic sert à clarifier, pas à juger. L’enjeu est de transformer progressivement une activité encore partiellement floue en système plus clair, plus structuré et plus facile à vendre.`
}
