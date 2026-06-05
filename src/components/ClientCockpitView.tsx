import { useEffect, useMemo, useState } from 'react'
import {
  defaultSamCalendlyUrl,
  parseClientCockpitBlock,
  type ClientActionStatus,
  type ClientCockpitPayload,
  type ClientFollowUpDeliverable,
  type ClientRecommendedAgent,
} from '../lib/clientCockpitSync'
import { createBackupFilename, createClientBackup, downloadJsonBackup } from '../lib/clientBackupExport'

type ClientWorkspace = {
  weeklyActions: string
  ideas: string
  contentBacklog: string
  editorialCalendar: string
  weeklyRoutine: string
  aiContext: string
}

type ClientCockpitState = {
  clientName: string
  updates: ClientCockpitPayload[]
  workspace: ClientWorkspace
}

const storageKey = 'bc14-premium-client-cockpit-v1'

const emptyWorkspace: ClientWorkspace = {
  weeklyActions: '',
  ideas: '',
  contentBacklog: '',
  editorialCalendar: '',
  weeklyRoutine: '',
  aiContext: '',
}

const emptyState: ClientCockpitState = {
  clientName: '',
  updates: [],
  workspace: emptyWorkspace,
}

const actionStatusLabels: Record<ClientActionStatus, string> = {
  todo: 'À faire',
  doing: 'En cours',
  done: 'Fait',
}

const deliverableStatusLabels = {
  todo: 'À faire',
  doing: 'En cours',
  validated: 'Validé',
}

const pillarLabels = {
  clarte: 'Clarté',
  offre: 'Offre',
  tunnel: 'Tunnel',
  contenu: 'Contenu',
  execution: 'Exécution',
}

export function ClientCockpitView({ onOpenDiagnostic }: { onOpenDiagnostic?: () => void }) {
  const [state, setState] = useState<ClientCockpitState>(() => loadClientCockpit())
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState('')

  const latestUpdate = state.updates[state.updates.length - 1] ?? null
  const bookingUrl = latestUpdate ? latestUpdate.bookingUrl || defaultSamCalendlyUrl : defaultSamCalendlyUrl
  const scoreProgress = latestUpdate ? getPercent(latestUpdate.currentScore, latestUpdate.targetScore) : 0
  const scoreGain = latestUpdate ? Math.max(0, latestUpdate.currentScore - latestUpdate.initialScore) : 0
  const scoreRemaining = latestUpdate ? Math.max(0, latestUpdate.targetScore - latestUpdate.currentScore) : 0
  const doneActions = latestUpdate?.actions.filter((action) => action.status === 'done').length ?? 0
  const totalActions = latestUpdate?.actions.length ?? 0
  const actionProgress = getPercent(doneActions, totalActions || 1)

  const visibleDeliverables = useMemo(
    () => latestUpdate?.deliverables.filter((deliverable) => deliverable.status === 'doing' || deliverable.status === 'validated') ?? [],
    [latestUpdate],
  )
  const visibleAgents = useMemo(
    () => (latestUpdate?.recommendedAgents ?? []).slice(0, 3),
    [latestUpdate],
  )

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(state))
  }, [state])

  const importFollowUp = () => {
    const result = parseClientCockpitBlock(importText)
    if (!result.ok) {
      setMessage(result.error)
      return
    }

    const payload = result.payload
    setState((current) => ({
      ...current,
      clientName: payload.clientName || current.clientName,
      updates: upsertUpdate(current.updates, payload),
    }))
    setImportText('')
    setMessage('Cockpit BC14 mis à jour. Tes priorités, actions et livrables sont enregistrés localement.')
  }

  const updateActionStatus = (actionId: string, status: ClientActionStatus) => {
    if (!latestUpdate) return
    setState((current) => ({
      ...current,
      updates: current.updates.map((update) => update.sessionDate === latestUpdate.sessionDate ? {
        ...update,
        actions: update.actions.map((action) => action.id === actionId ? { ...action, status } : action),
      } : update),
    }))
  }

  const updateWorkspace = (field: keyof ClientWorkspace, value: string) => {
    setState((current) => ({
      ...current,
      workspace: { ...current.workspace, [field]: value },
    }))
  }

  const exportClientCockpitBackup = () => {
    const exportedAt = new Date().toISOString()
    const actions = state.updates.flatMap((update) =>
      update.actions.map((action) => ({
        ...action,
        sessionDate: update.sessionDate,
        priority: update.priority,
      })),
    )
    const deliverables = state.updates.flatMap((update) =>
      update.deliverables.map((deliverable) => ({
        ...deliverable,
        sessionDate: update.sessionDate,
      })),
    )
    const recommendedAgents = state.updates.flatMap((update) =>
      update.recommendedAgents.map((agent) => ({
        ...agent,
        sessionDate: update.sessionDate,
      })),
    )
    const meetingHistory = state.updates.map((update) => ({
      sessionDate: update.sessionDate,
      currentScore: update.currentScore,
      initialScore: update.initialScore,
      targetScore: update.targetScore,
      currentStage: update.currentStage,
      priority: update.priority,
      decision: update.decision,
      summary: update.summary,
      nextMeeting: update.nextMeeting,
      bookingUrl: update.bookingUrl || defaultSamCalendlyUrl,
      scoresByPillar: update.scoresByPillar,
    }))
    const backup = createClientBackup('client-cockpit', {
      clientName: state.clientName,
      importedSamBlocks: state.updates,
      actions,
      deliverables,
      recommendedAgents,
      personalNotes: state.workspace,
      meetingHistory,
      exportedAt,
    }, exportedAt)

    downloadJsonBackup(createBackupFilename('cockpit-bc14', state.clientName, exportedAt), backup)
    setMessage('Cockpit BC14 exporté en JSON. Conserve ce fichier dans ton dossier de sauvegarde.')
  }

  const resetClientSpace = () => {
    if (!window.confirm('Réinitialiser ce Cockpit Client BC14 local ?')) return
    window.localStorage.removeItem(storageKey)
    setState(emptyState)
    setImportText('')
    setMessage('Cockpit client réinitialisé sur ce navigateur.')
  }

  return (
    <main className="app-shell client-cockpit-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">BC14 · tableau de bord client</p>
          <h1>Cockpit Client BC14</h1>
        </div>
        <nav className="topbar-actions" aria-label="Navigation client BC14">
          {onOpenDiagnostic ? <button className="ghost-button" type="button" onClick={onOpenDiagnostic}>Diagnostic</button> : null}
          <button className="ghost-button active-nav" type="button" aria-current="page">Mon Cockpit BC14</button>
          <button className="ghost-button" type="button" onClick={exportClientCockpitBackup}>Exporter mon cockpit BC14</button>
          <span className="save-state">Sauvegarde locale</span>
        </nav>
      </header>

      <section className="hero-panel client-space-hero" aria-label="Accueil cockpit client">
        <div>
          <p className="section-kicker">Bonjour {state.clientName || 'à toi'}</p>
          <h2>{latestUpdate ? 'Voici ton cap BC14 du moment' : 'Colle ton premier bloc de suivi BC14'}</h2>
          <p className="muted">
            Ton cockpit BC14 t’aide à garder le cap entre deux RDV. Chaque mise à jour reçue après un échange te montre ta priorité, tes actions et ta progression.
          </p>
        </div>
        {latestUpdate ? (
          <div className="global-score" aria-label={`Score actuel ${latestUpdate.currentScore} sur ${latestUpdate.targetScore}`}>
            <span>{latestUpdate.currentScore}</span>
            <small>/{latestUpdate.targetScore}</small>
          </div>
        ) : (
          <div className="global-score pending">
            <strong>Suivi à importer</strong>
            <small>Le score et les actions apparaîtront après le premier bloc Sam.</small>
          </div>
        )}
      </section>

      {latestUpdate ? (
        <>
          <div className="client-dashboard-grid client-focus-grid">
            <section className="panel recommendation-panel" aria-labelledby="client-priority-title">
              <p className="section-kicker">Priorité actuelle</p>
              <h2 id="client-priority-title">Ce qui compte maintenant</h2>
              <div className="priority-block">
                <span>Pilier en cours</span>
                <strong>{latestUpdate.currentStage}</strong>
                <p>{latestUpdate.priority}</p>
              </div>
              <div className="priority-block action">
                <span>Décision prise au dernier RDV</span>
                <p>{latestUpdate.decision || 'Décision à préciser avec Sam.'}</p>
              </div>
              <div className="priority-block empty">
                <span>Prochain RDV</span>
                <p>{latestUpdate.nextMeeting || 'À compléter avec Sam.'}</p>
                <a className="primary-button client-booking-button" href={bookingUrl} rel="noreferrer" target="_blank">Réserver le prochain RDV</a>
              </div>
            </section>

            <section className="panel client-booking-panel" aria-labelledby="client-booking-title">
              <p className="section-kicker">Prochain échange</p>
              <h2 id="client-booking-title">Réserver le prochain RDV</h2>
              <p className="muted">Choisis directement un créneau avec Sam quand tu es prêt à caler le prochain point.</p>
              <a className="primary-button client-booking-button wide-booking-button" href={bookingUrl} rel="noreferrer" target="_blank">Ouvrir le Calendly</a>
              <a className="client-booking-url" href={bookingUrl} rel="noreferrer" target="_blank">{bookingUrl}</a>
            </section>

            <section className="panel" aria-labelledby="client-actions-title">
              <div className="panel-heading">
                <div>
                  <p className="section-kicker">Avant le prochain RDV</p>
                  <h2 id="client-actions-title">Actions à réaliser</h2>
                </div>
                <p className="muted compact">{doneActions} / {totalActions} terminées</p>
              </div>
              <div className="client-checklist">
                {latestUpdate.actions.length > 0 ? latestUpdate.actions.map((action) => (
                  <article className={`client-action-row ${action.status}`} key={action.id}>
                    <div>
                      <strong>{action.label}</strong>
                      {action.due ? <p>Échéance : {action.due}</p> : null}
                      {action.note ? <p>{action.note}</p> : null}
                    </div>
                    <select value={action.status} onChange={(event) => updateActionStatus(action.id, event.target.value as ClientActionStatus)}>
                      {Object.entries(actionStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </article>
                )) : <p className="muted">Aucune action précisée dans le dernier bloc.</p>}
              </div>
            </section>
          </div>

          <section className="panel diagnosis-panel" aria-labelledby="client-progress-title">
            <div className="panel-heading">
              <div>
                <p className="section-kicker">Progression générale</p>
                <h2 id="client-progress-title">Où tu en es</h2>
              </div>
              <p className="muted compact">Dernière mise à jour : {formatDate(latestUpdate.sessionDate)}</p>
            </div>
            <div className="client-progress-grid compact-progress-grid">
              <ProgressCard label="Score actuel" value={`${latestUpdate.currentScore}/100`} />
              <ProgressCard label="Objectif" value={`${latestUpdate.targetScore}/100`} />
              <ProgressCard label="Progression" value={`+${scoreGain}`} detail={`${scoreRemaining} points restants`} />
            </div>
            <ProgressBar label="Progression vers le score cible" percent={scoreProgress} />
            <ProgressBar label={`Actions avant prochain RDV : ${doneActions} / ${totalActions} terminées`} percent={actionProgress} />
          </section>

          <section className="panel diagnosis-panel" aria-labelledby="client-agents-title">
            <div className="panel-heading">
              <div>
                <p className="section-kicker">Agents IA</p>
                <h2 id="client-agents-title">Agents IA à utiliser</h2>
              </div>
              <p className="muted compact">Utilise uniquement les agents recommandés ici. L’objectif n’est pas de tout faire, mais d’avancer dans le bon ordre.</p>
            </div>
            {visibleAgents.length === 0 ? <p className="muted">Aucun agent IA recommandé pour cette étape. Avance d’abord sur les actions du RDV.</p> : null}
            <div className="client-agent-grid">
              {visibleAgents.map((agent) => <AgentCard agent={agent} key={agent.name} />)}
            </div>
          </section>

          <section className="panel diagnosis-panel" aria-labelledby="client-deliverables-title">
            <div className="panel-heading">
              <div>
                <p className="section-kicker">Livrables BC14</p>
                <h2 id="client-deliverables-title">Ce qui avance</h2>
              </div>
            </div>
            <div className="client-deliverable-grid">
              {(visibleDeliverables.length > 0 ? visibleDeliverables : latestUpdate.deliverables).map((deliverable) => (
                <DeliverableCard deliverable={deliverable} key={deliverable.name} />
              ))}
            </div>
          </section>

          <section className="panel diagnosis-panel" aria-labelledby="client-workspace-title">
            <div className="panel-heading">
              <div>
                <p className="section-kicker">Notes personnelles</p>
                <h2 id="client-workspace-title">Tes notes entre deux RDV</h2>
              </div>
              <p className="muted compact">Ces champs restent dans ton navigateur.</p>
            </div>
            <div className="analysis-grid">
              <label>Actions de la semaine<textarea value={state.workspace.weeklyActions} onChange={(event) => updateWorkspace('weeklyActions', event.target.value)} rows={4} /></label>
              <label>Routine hebdomadaire<textarea value={state.workspace.weeklyRoutine} onChange={(event) => updateWorkspace('weeklyRoutine', event.target.value)} rows={4} /></label>
              <label>Idées à garder<textarea value={state.workspace.ideas} onChange={(event) => updateWorkspace('ideas', event.target.value)} rows={4} /></label>
              <label>Contenus à préparer<textarea value={state.workspace.contentBacklog} onChange={(event) => updateWorkspace('contentBacklog', event.target.value)} rows={4} /></label>
              <label>Calendrier éditorial simple<textarea value={state.workspace.editorialCalendar} onChange={(event) => updateWorkspace('editorialCalendar', event.target.value)} rows={4} /></label>
              <label>Contexte Projet Bras Droit IA<textarea value={state.workspace.aiContext} onChange={(event) => updateWorkspace('aiContext', event.target.value)} rows={4} /></label>
            </div>
          </section>

          <section className="panel diagnosis-panel" aria-labelledby="client-start-title">
            <details className="client-accordion">
              <summary><span>Mon point de départ BC14</span><small>Diagnostic résumé</small></summary>
              <div className="client-start-grid">
                <ProgressCard label="Score initial" value={`${latestUpdate.initialScore}/100`} />
                <ProgressCard label="Score actuel" value={`${latestUpdate.currentScore}/100`} />
                <ProgressCard label="Pilier prioritaire" value={latestUpdate.currentStage} />
                <ProgressCard label="Date du diagnostic" value={formatDate(latestUpdate.sessionDate)} />
              </div>
              <div className="pillar-score-grid">
                {Object.entries(latestUpdate.scoresByPillar).map(([pillar, score]) => (
                  <span key={pillar}><strong>{pillarLabels[pillar as keyof typeof pillarLabels]}</strong>{score}/20</span>
                ))}
              </div>
            </details>
          </section>

          <section className="panel diagnosis-panel" aria-labelledby="client-summary-title">
            <details className="client-accordion">
              <summary><span>Voir la synthèse complète du dernier RDV</span><small>{formatDate(latestUpdate.sessionDate)}</small></summary>
              <div className="client-summary-block">
                <p>{latestUpdate.summary || 'Synthèse à compléter.'}</p>
              </div>
            </details>
          </section>
        </>
      ) : null}

      {state.updates.length > 0 ? (
        <section className="panel diagnosis-panel" aria-labelledby="client-history-title">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Historique</p>
              <h2 id="client-history-title">RDV importés</h2>
            </div>
          </div>
          <div className="client-history-grid">
            {[...state.updates].reverse().map((update) => (
              <article className="history-card" key={update.sessionDate}>
                <div>
                  <p className="section-kicker">{formatDate(update.sessionDate)}</p>
                  <strong>{update.priority}</strong>
                </div>
                <span className="status-chip">{update.currentScore}/100</span>
                <details className="history-details">
                  <summary>Voir la synthèse</summary>
                  <p>{update.summary}</p>
                </details>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="panel diagnosis-panel import-panel" aria-labelledby="client-import-title">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Mise à jour</p>
            <h2 id="client-import-title">Importer un bloc envoyé par Sam</h2>
          </div>
          <p className="muted compact">Colle le bloc complet reçu après le RDV, puis mets à jour ton cockpit.</p>
        </div>
        <textarea
          className="structured-output import-input"
          onChange={(event) => setImportText(event.target.value)}
          placeholder="Colle ici le bloc ---BC14-SUIVI-CLIENT-v1--- envoyé par Sam."
          rows={7}
          value={importText}
        />
        <div className="actions-row">
          <button className="primary-button" type="button" onClick={importFollowUp}>Mettre à jour mon cockpit</button>
          <button className="ghost-button" type="button" onClick={() => setImportText('')}>Vider</button>
          <button className="ghost-button" type="button" onClick={resetClientSpace}>Réinitialiser ce navigateur</button>
        </div>
        {message ? <p className="feedback-message">{message}</p> : null}
      </section>
    </main>
  )
}

function ProgressCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <article className="client-progress-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <p>{detail}</p> : null}
    </article>
  )
}

function ProgressBar({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="client-progress-bar-block">
      <div className="client-progress-bar-label"><span>{label}</span><strong>{percent}%</strong></div>
      <div className="client-progress-track"><div style={{ width: `${percent}%` }} /></div>
    </div>
  )
}

function AgentCard({ agent }: { agent: ClientRecommendedAgent }) {
  return (
    <article className="client-agent-card recommended">
      <span>Agent recommandé</span>
      <strong>{agent.name}</strong>
      {agent.description ? <p>{agent.description}</p> : null}
      {agent.url ? <a className="primary-button agent-link-button" href={agent.url} rel="noreferrer" target="_blank">Ouvrir l’agent</a> : <em>Demande le lien à Sam</em>}
    </article>
  )
}

function DeliverableCard({ deliverable }: { deliverable: ClientFollowUpDeliverable }) {
  return (
    <article className={`client-deliverable-card ${deliverable.status}`}>
      <span>{deliverableStatusLabels[deliverable.status]}</span>
      <strong>{deliverable.name}</strong>
      {deliverable.note ? <p>{deliverable.note}</p> : null}
    </article>
  )
}

function loadClientCockpit(): ClientCockpitState {
  try {
    const saved = window.localStorage.getItem(storageKey)
    if (!saved) return emptyState
    const parsed = JSON.parse(saved) as Partial<ClientCockpitState>
    return {
      clientName: parsed.clientName || '',
      updates: Array.isArray(parsed.updates) ? parsed.updates.filter(isSavedFollowUp) : [],
      workspace: { ...emptyWorkspace, ...parsed.workspace },
    }
  } catch {
    return emptyState
  }
}

function isSavedFollowUp(value: unknown): value is ClientCockpitPayload {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const candidate = value as Partial<ClientCockpitPayload>
  return typeof candidate.sessionDate === 'string'
    && typeof candidate.currentScore === 'number'
    && typeof candidate.initialScore === 'number'
    && typeof candidate.targetScore === 'number'
    && typeof candidate.priority === 'string'
    && Array.isArray(candidate.actions)
    && Array.isArray(candidate.deliverables)
}

function upsertUpdate(updates: ClientCockpitPayload[], payload: ClientCockpitPayload): ClientCockpitPayload[] {
  const existingIndex = updates.findIndex((update) => update.sessionDate === payload.sessionDate)
  if (existingIndex === -1) return [...updates, payload]

  const existingUpdate = updates[existingIndex]
  const mergedPayload = {
    ...payload,
    actions: payload.actions.map((action) => {
      const existingAction = existingUpdate.actions.find((item) => item.id === action.id)
      return existingAction ? { ...action, status: existingAction.status } : action
    }),
  }

  return updates.map((update, index) => index === existingIndex ? mergedPayload : update)
}

function getPercent(value: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)))
}

function formatDate(value: string): string {
  if (!value) return 'Date non précisée'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}
