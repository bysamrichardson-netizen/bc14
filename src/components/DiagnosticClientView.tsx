import { useMemo, useState } from 'react'
import {
  criterionKeys,
  diagnosticCriteria,
  diagnosticDimensions,
  type CriterionKey,
} from '../data/bc14Diagnostic'
import { calculateScoreSummary, type DiagnosticAnswers } from '../lib/diagnosticScoring'
import {
  createDiagnosticPayload,
  generateDiagnosticBlock,
  type DiagnosticClientIdentity,
} from '../lib/diagnosticImportExport'

const emptyClient: DiagnosticClientIdentity = {
  name: '',
  email: '',
  activity: '',
  appointmentGoal: '',
  generalNotes: '',
}

export function DiagnosticClientView() {
  const [client, setClient] = useState<DiagnosticClientIdentity>(emptyClient)
  const [selectedScores, setSelectedScores] = useState<Partial<Record<CriterionKey, number>>>({})
  const [notes, setNotes] = useState<Partial<Record<CriterionKey, string>>>({})
  const [generatedBlock, setGeneratedBlock] = useState('')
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
    setMessage('Bloc généré. Tu peux le copier et l’envoyer à Sam par email.')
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
