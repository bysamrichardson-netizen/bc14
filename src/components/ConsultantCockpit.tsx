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
import { createClientCockpitBlock, defaultSamCalendlyUrl } from '../lib/clientCockpitSync'
import { createBackupFilename, createClientBackup, downloadJsonBackup } from '../lib/clientBackupExport'
import { buildClientEmail, buildClientWhatsApp, defaultClientEmailSubject } from '../lib/clientSendMessage'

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
  meetingDecision: string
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

type RecommendedAgent = {
  id: string
  name: string
  url: string
  description: string
  enabled: boolean
}

type SamPreparation = {
  sharedDecisions: string
  nextActions: string
  ideas: string
  contentIdeas: string
  editorialCalendar: string
  weeklyRoutine: string
  exportContext: string
  clientCockpitUrl: string
  clientCalendlyUrl: string
  clientEmailSubject: string
  clientEmailIntro: string
  recommendedAgents: RecommendedAgent[]
}

type ClientRecord = {
  id: string
  profile: ClientProfile
  diagnostics: ClientDiagnostic[]
  deliverables: Deliverable[]
  workspace: SamPreparation
}

type Workbook = {
  clients: ClientRecord[]
  activeClientId: string
  activeDiagnosticId: string
}

type WorkbookView = 'clients' | 'dossier'

type WorkbookExport = {
  version: 'bc14-client-backup-v1'
  exportedAt: string
  type: 'sam-cockpit'
  data: {
    storageKey: typeof storageKey
    workbook: Workbook
    clientCount: number
    activeClientId: string
    activeDiagnosticId: string
  }
}

type ClientExport = {
  version: 'bc14-client-backup-v1'
  exportedAt: string
  type: 'sam-client-dossier'
  data: {
    storageKey: typeof storageKey
    client: ClientRecord
  }
}

const storageKey = 'bc14-client-workbook-v1'
const legacyStorageKey = 'bc14-consultant-cockpit-v2'

const emptySamAnalysis: SamAnalysis = {
  observedBlurZones: '',
  observedContradictions: '',
  realPriorityBlock: '',
  strategicDecision: '',
  meetingDecision: '',
  nextActionBeforeMeeting: '',
  internalNotes: '',
}

const emptyWorkbook: Workbook = {
  clients: [],
  activeClientId: '',
  activeDiagnosticId: '',
}

const emptySamPreparation: SamPreparation = {
  sharedDecisions: '',
  nextActions: '',
  ideas: '',
  contentIdeas: '',
  editorialCalendar: '',
  weeklyRoutine: '',
  exportContext: '',
  clientCockpitUrl: '',
  clientCalendlyUrl: defaultSamCalendlyUrl,
  clientEmailSubject: defaultClientEmailSubject,
  clientEmailIntro: '',
  recommendedAgents: [],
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
  'Contexte exportable',
  'Autre',
]

const agentTemplates: RecommendedAgent[] = [
  {
    id: 'clarte-strategique',
    name: 'Clarté Stratégique',
    url: '',
    description: 'Clarifier le positionnement, la cible et le message central.',
    enabled: false,
  },
  {
    id: 'ingenieur-offre',
    name: 'Ingénieur d’Offre',
    url: '',
    description: 'Construire l’offre principale et rendre les livrables plus lisibles.',
    enabled: false,
  },
  {
    id: 'agent-tunnel-bc14',
    name: 'Agent Tunnel BC14',
    url: '',
    description: 'Construire le parcours entre découverte, intérêt et passage à l’action.',
    enabled: false,
  },
  {
    id: 'agent-contenu-bc14',
    name: 'Agent Contenu BC14',
    url: '',
    description: 'Transformer les idées en contenus utiles et reliés à l’offre.',
    enabled: false,
  },
  {
    id: 'projet-bras-droit-ia',
    name: 'Projet Bras Droit IA',
    url: '',
    description: 'Centraliser le contexte business, les règles, les prompts et les décisions.',
    enabled: false,
  },
  {
    id: 'agent-personnalise',
    name: 'Autre agent personnalisé',
    url: '',
    description: '',
    enabled: false,
  },
]

export function ConsultantCockpit() {
  const [workbook, setWorkbook] = useState<Workbook>(() => loadWorkbook())
  const [view, setView] = useState<WorkbookView>(() => (workbook.activeClientId ? 'dossier' : 'clients'))
  const [importText, setImportText] = useState('')
  const [workbookImportText, setWorkbookImportText] = useState('')
  const [clientNotionBlock, setClientNotionBlock] = useState('')
  const [clientAppBlock, setClientAppBlock] = useState('')
  const [clientEmailMessage, setClientEmailMessage] = useState('')
  const [clientWhatsAppMessage, setClientWhatsAppMessage] = useState('')
  const [message, setMessage] = useState('')

  const activeClient = workbook.clients.find((client) => client.id === workbook.activeClientId) ?? null
  const activeDiagnostic = activeClient?.diagnostics.find((diagnostic) => diagnostic.id === workbook.activeDiagnosticId)
    ?? activeClient?.diagnostics[activeClient.diagnostics.length - 1]
    ?? null

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(workbook))
  }, [workbook])

  const clientRows = useMemo(() => workbook.clients.map(getClientRow), [workbook.clients])

  const clearGeneratedClientExports = () => {
    setClientNotionBlock('')
    setClientAppBlock('')
    setClientEmailMessage('')
    setClientWhatsAppMessage('')
  }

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
    clearGeneratedClientExports()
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
    clearGeneratedClientExports()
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

  const updateSamPreparation = (field: keyof SamPreparation, value: string) => {
    if (!activeClient) return
    setWorkbook((current) => updateClient(current, activeClient.id, (client) => ({
      ...client,
      workspace: { ...client.workspace, [field]: value },
    })))
  }


  const updateRecommendedAgent = (agentId: string, updates: Partial<RecommendedAgent>) => {
    if (!activeClient) return
    setWorkbook((current) => updateClient(current, activeClient.id, (client) => ({
      ...client,
      workspace: {
        ...client.workspace,
        recommendedAgents: client.workspace.recommendedAgents.map((agent) => agent.id === agentId ? { ...agent, ...updates } : agent),
      },
    })))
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

  const exportWorkbook = () => {
    const exportedAt = new Date().toISOString()
    downloadJsonBackup(createBackupFilename('sauvegarde-sam-bc14', 'classeur', exportedAt), createWorkbookExport(workbook, exportedAt))
    setMessage('Sauvegarde Sam exportée en JSON.')
  }

  const exportActiveClient = () => {
    if (!activeClient) {
      setMessage('Ouvre d’abord un dossier client à exporter.')
      return
    }

    const exportedAt = new Date().toISOString()
    downloadJsonBackup(createBackupFilename('dossier-sam-bc14', activeClient.profile.name, exportedAt), createClientExport(activeClient, exportedAt))
    setMessage('Dossier client exporté en JSON.')
  }

  const importWorkbook = (mode: 'replace' | 'merge') => {
    const result = parseWorkbookImport(workbookImportText)
    if (!result.ok) {
      setMessage(result.error)
      return
    }

    setWorkbook((current) => mode === 'replace' ? result.workbook : mergeWorkbooks(current, result.workbook))
    setWorkbookImportText('')
    setView('clients')
    setMessage(mode === 'replace' ? 'Classeur importé et remplacé.' : 'Classeur importé et fusionné.')
  }

  const importWorkbookFile = async (file: File | null) => {
    if (!file) return

    try {
      setWorkbookImportText(await file.text())
      setMessage('Fichier chargé. Choisis Remplacer ou Fusionner pour l’importer.')
    } catch {
      setMessage('Impossible de lire ce fichier JSON.')
    }
  }

  const generateClientAppBlock = () => {
    if (!activeClient || !activeDiagnostic) {
      setMessage('Ouvre d’abord un dossier client pour générer un bloc cockpit client.')
      return
    }

    setClientAppBlock(buildClientAppBlock(activeClient, activeDiagnostic))
    setMessage('Bloc Cockpit Client BC14 généré. Tu peux le copier et l’envoyer au client.')
  }

  const copyClientAppBlock = async () => {
    if (!clientAppBlock) {
      setMessage('Génère d’abord un bloc Cockpit Client BC14.')
      return
    }

    try {
      await navigator.clipboard.writeText(clientAppBlock)
      setMessage('Bloc Cockpit Client BC14 copié.')
    } catch {
      setMessage('Copie automatique indisponible : sélectionne le bloc et copie-le manuellement.')
    }
  }

  const generateClientNotionBlock = () => {
    if (!activeClient || !activeDiagnostic) {
      setMessage('Ouvre d’abord un dossier client pour générer un bloc Notion.')
      return
    }

    setClientNotionBlock(buildNotionClientBlock(activeClient, activeDiagnostic))
    setMessage('Bloc Notion client généré. Tu peux le copier dans la page Notion du client.')
  }

  const copyClientNotionBlock = async () => {
    if (!clientNotionBlock) {
      setMessage('Génère d’abord un bloc Notion client.')
      return
    }

    try {
      await navigator.clipboard.writeText(clientNotionBlock)
      setMessage('Bloc Notion client copié.')
    } catch {
      setMessage('Copie automatique indisponible : sélectionne le bloc et copie-le manuellement.')
    }
  }

  const generateClientEmail = () => {
    if (!activeClient || !activeDiagnostic) {
      setMessage('Ouvre d’abord un dossier client pour générer un email.')
      return
    }

    const appBlock = buildClientAppBlock(activeClient, activeDiagnostic)
    const latestSynthesis = getLatestClientSynthesis(activeClient, activeDiagnostic)
    setClientAppBlock(appBlock)
    setClientEmailMessage(buildClientEmail({
      appBlock,
      clientName: activeClient.profile.name,
      cockpitUrl: activeClient.workspace.clientCockpitUrl,
      introduction: activeClient.workspace.clientEmailIntro,
      subject: activeClient.workspace.clientEmailSubject,
      synthesis: latestSynthesis,
    }))
    setMessage('Email client généré. Aucun envoi automatique n’a été effectué.')
  }

  const generateClientWhatsApp = () => {
    if (!activeClient) {
      setMessage('Ouvre d’abord un dossier client pour générer un message WhatsApp.')
      return
    }

    setClientWhatsAppMessage(buildClientWhatsApp(activeClient.profile.name))
    setMessage('Message WhatsApp généré. Aucun envoi automatique n’a été effectué.')
  }

  const copyClientEmail = async () => {
    await copyClientSendMessage(clientEmailMessage, 'Génère d’abord un email client.', 'Email client copié.')
  }

  const copyClientWhatsApp = async () => {
    await copyClientSendMessage(clientWhatsAppMessage, 'Génère d’abord un message WhatsApp.', 'Message WhatsApp copié.')
  }

  const copyClientSendMessage = async (value: string, emptyMessage: string, successMessage: string) => {
    if (!value) {
      setMessage(emptyMessage)
      return
    }

    try {
      await navigator.clipboard.writeText(value)
      setMessage(successMessage)
    } catch {
      setMessage('Copie automatique indisponible : sélectionne le message et copie-le manuellement.')
    }
  }

  const resetClientSendMessages = () => {
    setClientEmailMessage('')
    setClientWhatsAppMessage('')
    setMessage('Messages d’envoi réinitialisés.')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">BC14 · outil interne de pilotage premium</p>
          <h1>Cockpit Sam</h1>
        </div>
        <nav className="topbar-actions" aria-label="Navigation cockpit">
          <button className="ghost-button" type="button" onClick={() => setView('clients')}>Clients</button>
          <button className="ghost-button" type="button" disabled={!activeClient} onClick={() => setView('dossier')}>Dossier actif</button>
          <button className="ghost-button" type="button" onClick={exportWorkbook}>Exporter sauvegarde Sam</button>
          <div className="save-state">Sauvegarde locale active</div>
        </nav>
      </header>

      {view === 'clients' ? (
        <ClientsView
          clientRows={clientRows}
          exportWorkbook={exportWorkbook}
          importDiagnostic={importDiagnostic}
          importText={importText}
          importWorkbook={importWorkbook}
          importWorkbookFile={importWorkbookFile}
          message={message}
          openClient={openClient}
          setImportText={setImportText}
          setWorkbookImportText={setWorkbookImportText}
          workbookImportText={workbookImportText}
        />
      ) : activeClient && activeDiagnostic ? (
        <ClientDossierView
          activeClient={activeClient}
          activeDiagnostic={activeDiagnostic}
          clientAppBlock={clientAppBlock}
          clientEmailMessage={clientEmailMessage}
          clientNotionBlock={clientNotionBlock}
          clientWhatsAppMessage={clientWhatsAppMessage}
          copyClientAppBlock={copyClientAppBlock}
          copyClientEmail={copyClientEmail}
          copyClientNotionBlock={copyClientNotionBlock}
          copyClientWhatsApp={copyClientWhatsApp}
          copySynthesis={copySynthesis}
          exportActiveClient={exportActiveClient}
          generateClientAppBlock={generateClientAppBlock}
          generateClientEmail={generateClientEmail}
          generateClientNotionBlock={generateClientNotionBlock}
          generateClientWhatsApp={generateClientWhatsApp}
          generateSynthesis={generateSynthesis}
          resetClientSendMessages={resetClientSendMessages}
          setClientAppBlock={setClientAppBlock}
          setClientEmailMessage={setClientEmailMessage}
          setClientNotionBlock={setClientNotionBlock}
          setClientWhatsAppMessage={setClientWhatsAppMessage}
          message={message}
          setActiveDiagnostic={(diagnosticId) => {
            setWorkbook((current) => ({ ...current, activeDiagnosticId: diagnosticId }))
            clearGeneratedClientExports()
          }}
          updateClientProfile={updateClientProfile}
          updateConsultantScore={updateConsultantScore}
          updateDeliverable={updateDeliverable}
          updateSamAnalysis={updateSamAnalysis}
          updateSynthesis={updateSynthesis}
          updateSamPreparation={updateSamPreparation}
          updateRecommendedAgent={updateRecommendedAgent}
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
  exportWorkbook,
  importDiagnostic,
  importText,
  importWorkbook,
  importWorkbookFile,
  message,
  openClient,
  setImportText,
  setWorkbookImportText,
  workbookImportText,
}: {
  clientRows: ClientRow[]
  exportWorkbook: () => void
  importDiagnostic: () => void
  importText: string
  importWorkbook: (mode: 'replace' | 'merge') => void
  importWorkbookFile: (file: File | null) => void
  message: string
  openClient: (clientId: string) => void
  setImportText: (value: string) => void
  setWorkbookImportText: (value: string) => void
  workbookImportText: string
}) {
  return (
    <>
      <section className="hero-panel" aria-label="Vue clients">
        <div>
          <p className="section-kicker">Clients</p>
          <h2>{clientRows.length} dossier{clientRows.length > 1 ? 's' : ''} client enregistré{clientRows.length > 1 ? 's' : ''}</h2>
          <p className="muted">Un outil interne pour piloter diagnostics, décisions, priorités, synthèses et livrables des accompagnements premium.</p>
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

      <section className="panel diagnosis-panel import-panel" aria-labelledby="workbook-import-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Sauvegarde locale</p>
            <h2 id="workbook-import-title">Export / import du classeur</h2>
          </div>
          <button className="primary-button" type="button" onClick={exportWorkbook}>Exporter le classeur</button>
        </div>
        <textarea
          className="structured-output import-input"
          onChange={(event) => setWorkbookImportText(event.target.value)}
          placeholder="Colle ici un export JSON du classeur BC14, ou charge un fichier JSON ci-dessous."
          rows={7}
          value={workbookImportText}
        />
        <div className="actions-row">
          <label className="file-input-label">
            Charger un fichier JSON
            <input accept="application/json,.json" type="file" onChange={(event) => importWorkbookFile(event.target.files?.[0] ?? null)} />
          </label>
          <button className="primary-button" type="button" onClick={() => importWorkbook('merge')}>Fusionner le classeur</button>
          <button className="ghost-button" type="button" onClick={() => importWorkbook('replace')}>Remplacer le classeur</button>
          <button className="ghost-button" type="button" onClick={() => setWorkbookImportText('')}>Vider le champ</button>
        </div>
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
  clientAppBlock,
  clientEmailMessage,
  clientNotionBlock,
  clientWhatsAppMessage,
  copyClientAppBlock,
  copyClientEmail,
  copyClientNotionBlock,
  copyClientWhatsApp,
  copySynthesis,
  exportActiveClient,
  generateClientAppBlock,
  generateClientEmail,
  generateClientNotionBlock,
  generateClientWhatsApp,
  generateSynthesis,
  resetClientSendMessages,
  setClientAppBlock,
  setClientEmailMessage,
  setClientNotionBlock,
  setClientWhatsAppMessage,
  message,
  setActiveDiagnostic,
  updateClientProfile,
  updateConsultantScore,
  updateDeliverable,
  updateSamAnalysis,
  updateSynthesis,
  updateSamPreparation,
  updateRecommendedAgent,
}: {
  activeClient: ClientRecord
  activeDiagnostic: ClientDiagnostic
  clientAppBlock: string
  clientEmailMessage: string
  clientNotionBlock: string
  clientWhatsAppMessage: string
  copyClientAppBlock: () => void
  copyClientEmail: () => void
  copyClientNotionBlock: () => void
  copyClientWhatsApp: () => void
  copySynthesis: (content: string) => void
  exportActiveClient: () => void
  generateClientAppBlock: () => void
  generateClientEmail: () => void
  generateClientNotionBlock: () => void
  generateClientWhatsApp: () => void
  generateSynthesis: () => void
  resetClientSendMessages: () => void
  setClientAppBlock: (value: string) => void
  setClientEmailMessage: (value: string) => void
  setClientNotionBlock: (value: string) => void
  setClientWhatsAppMessage: (value: string) => void
  message: string
  setActiveDiagnostic: (diagnosticId: string) => void
  updateClientProfile: (field: keyof ClientProfile, value: string) => void
  updateConsultantScore: (dimension: DimensionKey, score: number) => void
  updateDeliverable: (deliverableId: string, updates: Partial<Deliverable>) => void
  updateSamAnalysis: (field: keyof SamAnalysis, value: string) => void
  updateSynthesis: (synthesisId: string, content: string) => void
  updateSamPreparation: (field: keyof SamPreparation, value: string) => void
  updateRecommendedAgent: (agentId: string, updates: Partial<RecommendedAgent>) => void
}) {
  return (
    <>
      <section className="hero-panel" aria-label="Dossier client actif">
        <div>
          <p className="section-kicker">Cockpit Consultant BC14</p>
          <h2>{activeClient.profile.name || 'Client sans nom'}</h2>
          <p className="muted">{activeClient.profile.activity || 'Activité non renseignée'} · {activeClient.diagnostics.length} diagnostic{activeClient.diagnostics.length > 1 ? 's' : ''}</p>
        </div>
        <div className="dossier-hero-actions">
          <div className="global-score" aria-label={`Score global ${activeDiagnostic.scoreGlobal} sur 100`}>
            <span>{activeDiagnostic.scoreGlobal}</span>
            <small>/100</small>
          </div>
          <button className="ghost-button" type="button" onClick={exportActiveClient}>Exporter ce dossier client</button>
        </div>
      </section>

      <SamPilotageOverview activeClient={activeClient} activeDiagnostic={activeDiagnostic} updateSamPreparation={updateSamPreparation} />

      <div className="consultant-band">
        <p className="section-kicker">Éléments internes Sam</p>
        <h2>Diagnostic, validation et préparation RDV</h2>
      </div>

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
            <p>{getEffectiveStrategicPriority(activeDiagnostic)}</p>
          </div>
          <div className="priority-block action">
            <span>Prochaine action principale</span>
            <p>{getEffectiveNextAction(activeDiagnostic, activeClient)}</p>
          </div>
        </aside>
      </div>

      <ScoresSection activeDiagnostic={activeDiagnostic} updateConsultantScore={updateConsultantScore} />
      <SamAnalysisSection analysis={activeDiagnostic.samAnalysis} updateSamAnalysis={updateSamAnalysis} />
      <RecommendedAgentsSection agents={activeClient.workspace.recommendedAgents} updateAgent={updateRecommendedAgent} />
      <SynthesesSection copySynthesis={copySynthesis} generateSynthesis={generateSynthesis} message={message} syntheses={activeDiagnostic.syntheses} updateSynthesis={updateSynthesis} />
      <ClientAppExportSection block={clientAppBlock} copyBlock={copyClientAppBlock} generateBlock={generateClientAppBlock} setBlock={setClientAppBlock} />
      <ClientSendMessageSection
        client={activeClient}
        copyEmail={copyClientEmail}
        copyWhatsApp={copyClientWhatsApp}
        emailMessage={clientEmailMessage}
        generateEmail={generateClientEmail}
        generateWhatsApp={generateClientWhatsApp}
        resetMessages={resetClientSendMessages}
        setEmailMessage={setClientEmailMessage}
        setWhatsAppMessage={setClientWhatsAppMessage}
        updateSamPreparation={updateSamPreparation}
        whatsAppMessage={clientWhatsAppMessage}
      />
      <ClientNotionExportSection block={clientNotionBlock} copyBlock={copyClientNotionBlock} generateBlock={generateClientNotionBlock} setBlock={setClientNotionBlock} />
      <DeliverablesSection deliverables={activeClient.deliverables} updateDeliverable={updateDeliverable} />
      <AnswersSection activeDiagnostic={activeDiagnostic} />
    </>
  )
}

function SamPilotageOverview({
  activeClient,
  activeDiagnostic,
  updateSamPreparation,
}: {
  activeClient: ClientRecord
  activeDiagnostic: ClientDiagnostic
  updateSamPreparation: (field: keyof SamPreparation, value: string) => void
}) {
  const validatedDeliverables = activeClient.deliverables.filter((deliverable) => deliverable.status === 'validated')
  const currentAction = getEffectiveNextAction(activeDiagnostic, activeClient)
  const decision = activeClient.workspace.sharedDecisions.trim() || activeDiagnostic.samAnalysis.strategicDecision.trim()
  const strategicPriority = getEffectiveStrategicPriority(activeDiagnostic)

  return (
    <section className="sam-pilotage-view" aria-labelledby="sam-pilotage-title">
      <div className="sam-view-heading">
        <div>
          <p className="section-kicker">Pilotage Sam</p>
          <h2 id="sam-pilotage-title">Lecture rapide du dossier</h2>
        </div>
        <p className="muted compact">Vue interne pour lire rapidement le diagnostic, préparer le RDV et décider ce qui sera éventuellement envoyé au client.</p>
      </div>

      <div className="sam-score-grid">
        <article className="sam-score-card score-card">
          <span>Score actuel</span>
          <strong>{activeDiagnostic.scoreGlobal}/100</strong>
          <p>Score repère issu de la lecture consultant du diagnostic actif.</p>
        </article>
        {diagnosticDimensions.map((dimension) => (
          <article className="sam-score-card mini-score-card" key={dimension.id}>
            <span>{dimension.label}</span>
            <strong>{activeDiagnostic.consultantScores[dimension.id]}/20</strong>
          </article>
        ))}
      </div>

      <div className="cockpit-grid preparation-grid">
        <section className="panel recommendation-panel" aria-labelledby="sam-priority-title">
          <p className="section-kicker">Priorité active</p>
          <h2 id="sam-priority-title">Priorité du dossier</h2>
          <div className="priority-block critical">
            <span>Zone rouge principale</span>
            <strong>{dimensionLabels[activeDiagnostic.redZone]}</strong>
            <p>Le point le plus fragile du diagnostic actuel.</p>
          </div>
          <div className="priority-block">
            <span>Priorité stratégique</span>
            <p>{strategicPriority}</p>
          </div>
          <div className="priority-block action">
            <span>Prochaine action à proposer</span>
            <p>{currentAction}</p>
          </div>
        </section>

        <section className="panel client-panel" aria-labelledby="client-progress-title">
          <div className="panel-heading">
            <div><p className="section-kicker">Préparation Sam</p><h2 id="client-progress-title">Décisions, idées et contenus</h2></div>
          </div>
          <div className="analysis-grid">
            <label>Décisions validées<textarea value={activeClient.workspace.sharedDecisions} onChange={(event) => updateSamPreparation('sharedDecisions', event.target.value)} placeholder={decision || 'Décisions prises pendant l’accompagnement'} rows={3} /></label>
            <label>Prochaine action envoyable<textarea value={activeClient.workspace.nextActions} onChange={(event) => updateSamPreparation('nextActions', event.target.value)} placeholder="Action simple à envoyer ou rappeler au client" rows={3} /></label>
            <label>Idées à garder<textarea value={activeClient.workspace.ideas} onChange={(event) => updateSamPreparation('ideas', event.target.value)} placeholder="Idées, pistes, questions à ne pas perdre" rows={3} /></label>
            <label>Contenus à préparer<textarea value={activeClient.workspace.contentIdeas} onChange={(event) => updateSamPreparation('contentIdeas', event.target.value)} placeholder="Sujets, angles, prises de parole possibles" rows={3} /></label>
            <label>Calendrier à prévoir<textarea value={activeClient.workspace.editorialCalendar} onChange={(event) => updateSamPreparation('editorialCalendar', event.target.value)} placeholder="Repères éditoriaux simples, sans calendrier avancé" rows={3} /></label>
            <label>Routine à suggérer<textarea value={activeClient.workspace.weeklyRoutine} onChange={(event) => updateSamPreparation('weeklyRoutine', event.target.value)} placeholder="Rythme de travail simple et réaliste" rows={3} /></label>
            <label className="wide-field">Contexte exportable<textarea value={activeClient.workspace.exportContext} onChange={(event) => updateSamPreparation('exportContext', event.target.value)} placeholder="Contexte à remettre au client pour Notion ou pour son projet IA créé séparément dans ChatGPT. Aucun agent n’est intégré ici." rows={4} /></label>
          </div>
        </section>
      </div>

      <section className="panel diagnosis-panel" aria-labelledby="validated-deliverables-title">
        <div className="panel-heading"><div><p className="section-kicker">Éléments envoyables au client</p><h2 id="validated-deliverables-title">Livrables validés</h2></div></div>
        {validatedDeliverables.length === 0 ? <p className="muted">Aucun livrable validé pour l’instant. Les livrables validés peuvent être repris dans la synthèse client.</p> : null}
        <div className="deliverable-list">
          {validatedDeliverables.map((deliverable) => (
            <article className="deliverable-row validated" key={deliverable.id}>
              <strong>{deliverable.label}</strong>
              <span className="status-chip">Validé</span>
              <p>{deliverable.note || 'Livrable validé dans le cockpit.'}</p>
            </article>
          ))}
        </div>
      </section>
    </section>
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
        <label>Décision du RDV<textarea value={analysis.meetingDecision} onChange={(event) => updateSamAnalysis('meetingDecision', event.target.value)} placeholder="Décision stratégique prise pendant l’échange" rows={3} /></label>
        <label>Prochaine action avant le prochain RDV<textarea value={analysis.nextActionBeforeMeeting} onChange={(event) => updateSamAnalysis('nextActionBeforeMeeting', event.target.value)} rows={3} /></label>
        <label>Notes internes complémentaires<textarea value={analysis.internalNotes} onChange={(event) => updateSamAnalysis('internalNotes', event.target.value)} rows={3} /></label>
      </div>
    </section>
  )
}

function RecommendedAgentsSection({ agents, updateAgent }: { agents: RecommendedAgent[]; updateAgent: (agentId: string, updates: Partial<RecommendedAgent>) => void }) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="recommended-agents-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">Éléments envoyables au client</p>
          <h2 id="recommended-agents-title">Agents IA recommandés</h2>
        </div>
        <p className="muted compact">Sélectionne 1 à 3 agents utiles pour la prochaine étape. Seuls les agents cochés partent dans le cockpit client.</p>
      </div>
      <div className="agent-config-list">
        {agents.map((agent) => (
          <article className="agent-config-row" key={agent.id}>
            <label className="agent-enabled-toggle">
              <input checked={agent.enabled} onChange={(event) => updateAgent(agent.id, { enabled: event.target.checked })} type="checkbox" />
              <span>Recommander</span>
            </label>
            <div className="agent-config-main">
              <label>Nom<input value={agent.name} onChange={(event) => updateAgent(agent.id, { name: event.target.value })} /></label>
              <label>URL<input value={agent.url} onChange={(event) => updateAgent(agent.id, { url: event.target.value })} placeholder="https://..." /></label>
              <label className="wide-field">Description courte<textarea value={agent.description} onChange={(event) => updateAgent(agent.id, { description: event.target.value })} rows={2} /></label>
            </div>
          </article>
        ))}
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

function ClientAppExportSection({
  block,
  copyBlock,
  generateBlock,
  setBlock,
}: {
  block: string
  copyBlock: () => void
  generateBlock: () => void
  setBlock: (value: string) => void
}) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="client-app-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">Cockpit Client BC14</p>
          <h2 id="client-app-title">Bloc application client</h2>
        </div>
        <p className="muted compact">Bloc structuré à envoyer au client pour mettre à jour son cockpit personnel. Il ne contient pas les notes internes Sam.</p>
      </div>
      <div className="actions-row">
        <button className="primary-button" type="button" onClick={generateBlock}>Générer bloc application client</button>
        <button className="ghost-button" type="button" onClick={copyBlock}>Copier bloc application</button>
      </div>
      <textarea
        className="structured-output synthesis-output"
        onChange={(event) => setBlock(event.target.value)}
        placeholder="Le bloc Cockpit Client BC14 apparaîtra ici après génération."
        rows={12}
        value={block}
      />
    </section>
  )
}

function ClientNotionExportSection({
  block,
  copyBlock,
  generateBlock,
  setBlock,
}: {
  block: string
  copyBlock: () => void
  generateBlock: () => void
  setBlock: (value: string) => void
}) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="client-follow-up-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">Carnet de Route Notion</p>
          <h2 id="client-follow-up-title">Bloc Notion client</h2>
        </div>
        <p className="muted compact">Bloc markdown à copier-coller dans la page Notion du client. Il ne contient pas les notes internes Sam.</p>
      </div>
      <div className="actions-row">
        <button className="primary-button" type="button" onClick={generateBlock}>Générer bloc Notion client</button>
        <button className="ghost-button" type="button" onClick={copyBlock}>Copier bloc Notion</button>
      </div>
      <textarea
        className="structured-output synthesis-output"
        onChange={(event) => setBlock(event.target.value)}
        placeholder="Le bloc Notion client apparaîtra ici après génération."
        rows={12}
        value={block}
      />
    </section>
  )
}

function ClientSendMessageSection({
  client,
  copyEmail,
  copyWhatsApp,
  emailMessage,
  generateEmail,
  generateWhatsApp,
  resetMessages,
  setEmailMessage,
  setWhatsAppMessage,
  updateSamPreparation,
  whatsAppMessage,
}: {
  client: ClientRecord
  copyEmail: () => void
  copyWhatsApp: () => void
  emailMessage: string
  generateEmail: () => void
  generateWhatsApp: () => void
  resetMessages: () => void
  setEmailMessage: (value: string) => void
  setWhatsAppMessage: (value: string) => void
  updateSamPreparation: (field: keyof SamPreparation, value: string) => void
  whatsAppMessage: string
}) {
  return (
    <section className="panel diagnosis-panel" aria-labelledby="client-send-message-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">Après le RDV</p>
          <h2 id="client-send-message-title">Message d’envoi client</h2>
        </div>
        <p className="muted compact">Génère des textes prêts à copier-coller. Aucun email ni message n’est envoyé automatiquement.</p>
      </div>

      <div className="client-send-config">
        <label>Lien cockpit client public<input type="url" value={client.workspace.clientCockpitUrl} onChange={(event) => updateSamPreparation('clientCockpitUrl', event.target.value)} placeholder="https://.../client-bc14" /></label>
        <label>Lien Calendly de Sam<input type="url" value={client.workspace.clientCalendlyUrl} onChange={(event) => updateSamPreparation('clientCalendlyUrl', event.target.value)} placeholder="https://calendly.com/..." /></label>
        <label className="wide-field">Objet du mail<input value={client.workspace.clientEmailSubject} onChange={(event) => updateSamPreparation('clientEmailSubject', event.target.value)} /></label>
        <label className="wide-field">Texte d’introduction optionnel<textarea value={client.workspace.clientEmailIntro} onChange={(event) => updateSamPreparation('clientEmailIntro', event.target.value)} placeholder="Ajoute ici une phrase personnelle avant le message standard." rows={3} /></label>
      </div>

      <div className="actions-row">
        <button className="primary-button" type="button" onClick={generateEmail}>Générer email client</button>
        <button className="primary-button" type="button" onClick={generateWhatsApp}>Générer WhatsApp court</button>
        <button className="ghost-button" type="button" onClick={copyEmail}>Copier email</button>
        <button className="ghost-button" type="button" onClick={copyWhatsApp}>Copier WhatsApp</button>
        <button className="ghost-button" type="button" onClick={resetMessages}>Réinitialiser message</button>
      </div>

      <div className="client-send-output-grid">
        <label>Email client<textarea className="structured-output client-send-output" value={emailMessage} onChange={(event) => setEmailMessage(event.target.value)} placeholder="L’email client apparaîtra ici après génération." rows={20} /></label>
        <label>WhatsApp court<textarea className="structured-output client-send-output" value={whatsAppMessage} onChange={(event) => setWhatsAppMessage(event.target.value)} placeholder="Le message WhatsApp apparaîtra ici après génération." rows={10} /></label>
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
    workspace: normalizeSamPreparation(),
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
    currentPriority: lastDiagnostic ? getEffectiveStrategicPriority(lastDiagnostic) : 'Aucune priorité calculée',
    lastDiagnosticDate: lastDiagnostic ? formatDate(lastDiagnostic.importedAt) : '',
  }
}

function updateClient(workbook: Workbook, clientId: string, updater: (client: ClientRecord) => ClientRecord): Workbook {
  return { ...workbook, clients: workbook.clients.map((client) => client.id === clientId ? updater(client) : client) }
}

function createWorkbookExport(workbook: Workbook, exportedAt = new Date().toISOString()): WorkbookExport {
  return createClientBackup('sam-cockpit', {
    storageKey,
    workbook,
    clientCount: workbook.clients.length,
    activeClientId: workbook.activeClientId,
    activeDiagnosticId: workbook.activeDiagnosticId,
  }, exportedAt)
}

function createClientExport(client: ClientRecord, exportedAt = new Date().toISOString()): ClientExport {
  return createClientBackup('sam-client-dossier', {
    storageKey,
    client,
  }, exportedAt)
}

function parseWorkbookImport(text: string): { ok: true; workbook: Workbook } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: 'Colle ou charge un fichier JSON avant d’importer.' }

  try {
    const parsed = JSON.parse(text) as unknown
    const workbook = extractWorkbookFromImport(parsed)
    if (!workbook) return { ok: false, error: 'Format JSON non reconnu. Importe un classeur BC14 ou un dossier client BC14.' }
    if (workbook.clients.length === 0) return { ok: false, error: 'Le fichier ne contient aucun dossier client.' }
    return { ok: true, workbook }
  } catch {
    return { ok: false, error: 'JSON illisible ou mal formé.' }
  }
}

function extractWorkbookFromImport(value: unknown): Workbook | null {
  if (!isRecord(value)) return null
  const source = isRecord(value.data) ? value.data : value

  if (isRecord(source.workbook) && Array.isArray(source.workbook.clients)) {
    return normalizeWorkbook(source.workbook as Partial<Workbook>)
  }

  if (Array.isArray(source.clients)) {
    return normalizeWorkbook(source as Partial<Workbook>)
  }

  if (isRecord(source.client)) {
    const client = normalizeClient(source.client as Partial<ClientRecord>)
    return {
      clients: [client],
      activeClientId: client.id,
      activeDiagnosticId: client.diagnostics[client.diagnostics.length - 1]?.id ?? '',
    }
  }

  return null
}

function mergeWorkbooks(current: Workbook, incoming: Workbook): Workbook {
  const normalizedCurrent = normalizeWorkbook(current)
  const normalizedIncoming = normalizeWorkbook(incoming)
  let clients = [...normalizedCurrent.clients]

  normalizedIncoming.clients.forEach((incomingClient) => {
    const existingIndex = clients.findIndex((client) => sameClient(client, incomingClient))
    if (existingIndex === -1) {
      clients = [...clients, incomingClient]
      return
    }

    clients = clients.map((client, index) => index === existingIndex ? mergeClientRecords(client, incomingClient) : client)
  })

  const activeClientId = normalizedIncoming.activeClientId || normalizedCurrent.activeClientId || (clients[0]?.id ?? '')
  const activeClient = clients.find((client) => client.id === activeClientId) ?? clients[0]
  const activeDiagnosticId = activeClient?.diagnostics.some((diagnostic) => diagnostic.id === normalizedIncoming.activeDiagnosticId)
    ? normalizedIncoming.activeDiagnosticId
    : activeClient?.diagnostics[activeClient.diagnostics.length - 1]?.id ?? ''

  return { clients, activeClientId: activeClient?.id ?? '', activeDiagnosticId }
}

function mergeClientRecords(current: ClientRecord, incoming: ClientRecord): ClientRecord {
  return {
    ...current,
    profile: mergeTextRecord(current.profile, incoming.profile),
    diagnostics: mergeById(current.diagnostics, incoming.diagnostics),
    deliverables: mergeDeliverables(current.deliverables, incoming.deliverables),
    workspace: mergeSamPreparation(current.workspace, incoming.workspace),
  }
}


function mergeSamPreparation(current: SamPreparation, incoming: SamPreparation): SamPreparation {
  return {
    ...mergeTextRecord(
      {
        sharedDecisions: current.sharedDecisions,
        nextActions: current.nextActions,
        ideas: current.ideas,
        contentIdeas: current.contentIdeas,
        editorialCalendar: current.editorialCalendar,
        weeklyRoutine: current.weeklyRoutine,
        exportContext: current.exportContext,
        clientCockpitUrl: current.clientCockpitUrl,
        clientCalendlyUrl: current.clientCalendlyUrl,
        clientEmailSubject: current.clientEmailSubject,
        clientEmailIntro: current.clientEmailIntro,
      },
      {
        sharedDecisions: incoming.sharedDecisions,
        nextActions: incoming.nextActions,
        ideas: incoming.ideas,
        contentIdeas: incoming.contentIdeas,
        editorialCalendar: incoming.editorialCalendar,
        weeklyRoutine: incoming.weeklyRoutine,
        exportContext: incoming.exportContext,
        clientCockpitUrl: incoming.clientCockpitUrl,
        clientCalendlyUrl: incoming.clientCalendlyUrl,
        clientEmailSubject: incoming.clientEmailSubject,
        clientEmailIntro: incoming.clientEmailIntro,
      },
    ),
    recommendedAgents: mergeAgents(current.recommendedAgents, incoming.recommendedAgents),
  }
}

function mergeAgents(current: RecommendedAgent[], incoming: RecommendedAgent[]): RecommendedAgent[] {
  const merged = [...current]
  incoming.forEach((agent) => {
    const index = merged.findIndex((existing) => existing.id === agent.id)
    if (index === -1) merged.push(agent)
    else merged[index] = { ...merged[index], ...agent }
  })
  return ensureAgentTemplates(merged)
}

function mergeTextRecord<T extends Record<string, string>>(current: T, incoming: T): T {
  return Object.keys(current).reduce<T>((merged, key) => {
    const field = key as keyof T
    merged[field] = (incoming[field] || current[field]) as T[keyof T]
    return merged
  }, { ...current })
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const merged = [...current]
  incoming.forEach((item) => {
    const index = merged.findIndex((existing) => existing.id === item.id)
    if (index === -1) merged.push(item)
    else merged[index] = item
  })
  return merged
}

function mergeDeliverables(current: Deliverable[], incoming: Deliverable[]): Deliverable[] {
  const merged = [...current]
  incoming.forEach((item) => {
    const index = merged.findIndex((existing) => existing.id === item.id || existing.label === item.label)
    if (index === -1) merged.push(item)
    else merged[index] = { ...merged[index], ...item, note: item.note || merged[index].note }
  })
  return merged
}

function sameClient(a: ClientRecord, b: ClientRecord): boolean {
  const emailA = a.profile.email.trim().toLowerCase()
  const emailB = b.profile.email.trim().toLowerCase()
  return Boolean(emailA && emailB && emailA === emailB) || a.id === b.id
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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


function normalizeSamPreparation(value?: Partial<SamPreparation>): SamPreparation {
  return {
    ...emptySamPreparation,
    ...value,
    clientCalendlyUrl: value?.clientCalendlyUrl?.trim() || defaultSamCalendlyUrl,
    recommendedAgents: ensureAgentTemplates(value?.recommendedAgents),
  }
}

function ensureAgentTemplates(agents: RecommendedAgent[] = []): RecommendedAgent[] {
  return agentTemplates.map((template) => normalizeRecommendedAgent(template, agents.find((agent) => agent.id === template.id)))
}

function normalizeRecommendedAgent(template: RecommendedAgent, saved?: Partial<RecommendedAgent> & { purpose?: string; link?: string }): RecommendedAgent {
  return {
    ...template,
    ...saved,
    url: saved?.url ?? saved?.link ?? template.url,
    description: saved?.description ?? saved?.purpose ?? template.description,
    enabled: saved?.enabled ?? template.enabled,
  }
}

function normalizeClient(value: Partial<ClientRecord>): ClientRecord {
  const diagnostics = (value.diagnostics ?? []).map(normalizeDiagnostic)
  return {
    id: value.id ?? createId('client'),
    profile: { status: 'prospect', name: '', email: '', activity: '', mainGoal: '', mainProblem: '', currentOffer: '', currentTarget: '', quickContext: '', ...value.profile },
    diagnostics,
    deliverables: value.deliverables?.length ? value.deliverables.map((deliverable) => ({ id: deliverable.id, label: deliverable.label, status: deliverable.status, note: deliverable.note })) : createDefaultDeliverables(),
    workspace: normalizeSamPreparation(value.workspace),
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
    workspace: normalizeSamPreparation(),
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

function capitalizeFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function getEffectiveStrategicPriority(diagnostic: ClientDiagnostic): string {
  return diagnostic.samAnalysis.realPriorityBlock.trim() || diagnostic.samAnalysis.strategicDecision.trim() || diagnostic.strategicPriority
}

function getEffectiveNextAction(diagnostic: ClientDiagnostic, client?: ClientRecord): string {
  return diagnostic.samAnalysis.nextActionBeforeMeeting.trim() || client?.workspace.nextActions.trim() || getNextAction(diagnostic.redZone)
}

function getEffectiveMeetingDecision(diagnostic: ClientDiagnostic): string {
  return diagnostic.samAnalysis.meetingDecision.trim() || diagnostic.samAnalysis.strategicDecision.trim()
}

function formatActionPlan(value: string): string {
  const cleaned = value.trim()
  if (!cleaned) return '- Action à préciser pendant le prochain échange.'

  const items = cleaned
    .split(/\n+|;|\s+puis\s+|\s+ensuite\s+/i)
    .map((item) => item.replace(/^[-•*]+\s*/, '').trim())
    .filter(Boolean)

  return (items.length ? items : [cleaned]).map((item) => `- ${item}`).join('\n')
}

function formatDeliverablesForSynthesis(deliverables: Deliverable[]): string {
  const visibleDeliverables = deliverables.filter((deliverable) => deliverable.status === 'doing' || deliverable.status === 'validated')
  if (visibleDeliverables.length === 0) return 'Aucun livrable BC14 n’est encore marqué comme en cours ou validé.'

  return visibleDeliverables
    .map((deliverable) => `✓ ${deliverable.label} — ${deliverableStatusLabels[deliverable.status]}`)
    .join('\n')
}


function getSelectedAgents(agents: RecommendedAgent[]): RecommendedAgent[] {
  return agents.filter((agent) => agent.enabled && agent.name.trim()).slice(0, 3)
}

function getAgentsForClientBlock(agents: RecommendedAgent[]) {
  return getSelectedAgents(agents).map((agent) => ({
    name: agent.name,
    url: agent.url,
    description: agent.description,
  }))
}

function formatAgentsForSynthesis(agents: RecommendedAgent[]): string {
  const selectedAgents = getSelectedAgents(agents)
  if (selectedAgents.length === 0) return 'Aucun agent IA n’est recommandé pour cette étape.'

  return selectedAgents.map((agent) => `### ${agent.name}\n\n${agent.description || 'Agent recommandé pour avancer sur la priorité actuelle.'}\n\nLien :\n${agent.url || 'Lien à demander à Sam.'}`).join('\n\n')
}

function formatAgentsForNotion(agents: RecommendedAgent[]): string {
  const selectedAgents = getSelectedAgents(agents)
  if (selectedAgents.length === 0) return '- Aucun agent IA recommandé pour cette étape.'

  return selectedAgents.map((agent) => `- **${agent.name}**\n  - ${agent.description || 'Agent recommandé pour avancer sur la priorité actuelle.'}\n  - Lien : ${agent.url || 'À demander à Sam'}`).join('\n')
}

function buildClientAppBlock(client: ClientRecord, diagnostic: ClientDiagnostic): string {
  const latestSynthesis = getLatestClientSynthesis(client, diagnostic)
  const nextAction = getEffectiveNextAction(diagnostic, client)
  const sessionDate = new Date().toISOString()
  const initialScore = client.diagnostics[0]?.scoreGlobal ?? diagnostic.scoreGlobal

  return createClientCockpitBlock({
    clientName: client.profile.name || 'Client',
    sessionDate,
    currentScore: diagnostic.scoreGlobal,
    initialScore,
    targetScore: 100,
    currentStage: dimensionLabels[diagnostic.redZone],
    priority: getEffectiveStrategicPriority(diagnostic),
    decision: getEffectiveMeetingDecision(diagnostic) || client.workspace.sharedDecisions.trim() || 'À compléter avec Sam.',
    summary: latestSynthesis,
    nextMeeting: '',
    bookingUrl: client.workspace.clientCalendlyUrl,
    actions: splitActionItems(nextAction).map((label, index) => ({
      id: `action-${index + 1}`,
      label,
      status: 'todo',
      due: '',
      note: '',
    })),
    deliverables: client.deliverables.map((deliverable) => ({
      name: deliverable.label,
      status: deliverable.status,
      note: deliverable.note,
    })),
    recommendedAgents: getAgentsForClientBlock(client.workspace.recommendedAgents),
    scoresByPillar: {
      clarte: diagnostic.consultantScores.clarte,
      offre: diagnostic.consultantScores.offre,
      tunnel: diagnostic.consultantScores.tunnel,
      contenu: diagnostic.consultantScores.contenu,
      execution: diagnostic.consultantScores.execution,
    },
  })
}

function getLatestClientSynthesis(client: ClientRecord, diagnostic: ClientDiagnostic): string {
  return diagnostic.syntheses[diagnostic.syntheses.length - 1]?.content || buildClientSynthesis(client, diagnostic)
}


function buildNotionClientBlock(client: ClientRecord, diagnostic: ClientDiagnostic): string {
  const latestSynthesis = diagnostic.syntheses[diagnostic.syntheses.length - 1]?.content || buildClientSynthesis(client, diagnostic)
  const nextAction = getEffectiveNextAction(diagnostic, client)
  const actionItems = formatNotionActions(nextAction)
  const deliverables = formatNotionDeliverables(client.deliverables)
  const agents = formatAgentsForNotion(client.workspace.recommendedAgents)
  const decision = getEffectiveMeetingDecision(diagnostic) || client.workspace.sharedDecisions.trim() || 'À compléter.'
  const activity = client.profile.activity || 'À compléter.'
  const mainGoal = client.profile.mainGoal || 'À compléter.'
  const priority = getEffectiveStrategicPriority(diagnostic)
  const pillar = dimensionLabels[diagnostic.redZone]

  return `# Carnet de Route BC14 — ${client.profile.name || 'Client'}

> Bloc généré depuis le Cockpit Sam — à coller dans la section "Synthèses RDV" de la page Notion client.

## Point de départ
- Activité : ${activity}
- Objectif principal : ${mainGoal}
- Score diagnostic : ${diagnostic.scoreGlobal}/100
- Priorité actuelle : ${priority}
- Pilier travaillé : ${pillar}

## Lecture du RDV
${extractSynthesisIntro(latestSynthesis)}

## Décision retenue
${decision}

## Actions avant le prochain RDV
${actionItems}

## Livrables BC14
${deliverables}

## Agents IA recommandés
${agents}

## Synthèse
${latestSynthesis}

## Prochain RDV
À compléter.`
}

function formatNotionActions(value: string): string {
  const items = splitActionItems(value)
  if (items.length === 0) return '- [ ] À compléter.'
  return items.map((item) => `- [ ] ${item}`).join('\n')
}

function formatNotionDeliverables(deliverables: Deliverable[]): string {
  const requiredLabels = [
    'Carte stratégique',
    'Offre 1 page',
    'Message central',
    'Tunnel simple',
    'Page de capture / vente',
    'Plan de contenu',
    'Séquence email',
    'Projet Bras Droit IA',
  ]

  return requiredLabels.map((label) => {
    const deliverable = findDeliverableForNotion(label, deliverables)
    const status = deliverable ? deliverableStatusLabels[deliverable.status] : 'À faire'
    return `- [ ] ${label} — ${status}`
  }).join('\n')
}

function findDeliverableForNotion(label: string, deliverables: Deliverable[]): Deliverable | undefined {
  if (label === 'Projet Bras Droit IA') {
    return deliverables.find((deliverable) => deliverable.label === 'Projet Bras Droit IA' || deliverable.label === 'Contexte exportable')
  }

  return deliverables.find((deliverable) => deliverable.label === label)
}

function splitActionItems(value: string): string[] {
  const cleaned = value.trim()
  if (!cleaned) return []

  const items = cleaned
    .split(/\n+|;|\s+puis\s+|\s+ensuite\s+/i)
    .map((item) => item.replace(/^[-•*]+\s*/, '').trim())
    .filter(Boolean)

  return items.length ? items : [cleaned]
}

function extractSynthesisIntro(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return 'Résumé à compléter.'

  const withoutTitle = trimmed.replace(/^# .*$/m, '').trim()
  const firstSection = withoutTitle.split(/\n## /)[0]?.trim()
  return firstSection || 'Résumé à compléter.'
}

function buildClientSynthesis(client: ClientRecord, diagnostic: ClientDiagnostic): string {
  const clientName = client.profile.name || 'le client'
  const redZoneReadable = dimensionDisplay(diagnostic.redZone)
  const redZoneSentenceLabel = capitalizeFirst(redZoneReadable)
  const solidDimensions = diagnosticDimensions.filter((dimension) => diagnostic.consultantScores[dimension.id] >= 14).map((dimension) => dimension.label)
  const clientNotes = Object.values(diagnostic.answers).map((answer) => answer?.clientNote?.trim()).filter(Boolean).slice(0, 3)
  const realPriorityBlock = diagnostic.samAnalysis.realPriorityBlock.trim()
  const priority = getEffectiveStrategicPriority(diagnostic)
  const meetingDecision = getEffectiveMeetingDecision(diagnostic)
  const nextAction = getEffectiveNextAction(diagnostic, client)
  const priorityExplanation = realPriorityBlock
    ? `La priorité est donc : ${realPriorityBlock}.`
    : priority
  const actionPlan = formatActionPlan(nextAction)
  const deliverablesList = formatDeliverablesForSynthesis(client.deliverables)
  const agentsList = formatAgentsForSynthesis(client.workspace.recommendedAgents)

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

${redZoneSentenceLabel} apparaît comme la zone la moins structurée dans le diagnostic. Cela ne veut pas dire qu’il faut la traiter seule : cette lecture sert surtout à comprendre où le système manque aujourd’hui de fluidité.

## 5. Priorité recommandée

${priorityExplanation}

Cette priorité sert à avancer dans le bon ordre, sans ajouter de complexité avant d’avoir consolidé le bloc qui conditionne la suite.

## 6. Décision retenue

${meetingDecision || 'Décision à préciser à l’issue du rendez-vous.'}

## 7. Plan d'action avant le prochain RDV

${actionPlan}

## 8. Livrables BC14

${deliverablesList}

## 9. Agents recommandés pour cette étape

${agentsList}

## 10. Conclusion

Ce diagnostic sert à clarifier, pas à juger. L’enjeu est de transformer progressivement une activité encore partiellement floue en système plus clair, plus structuré et plus facile à vendre.`
}
