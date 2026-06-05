import { clientCockpitEndMarker, clientCockpitStartMarker } from './clientCockpitSync'

export const defaultClientEmailSubject = 'Ton cockpit BC14 + synthèse du point'

type ClientEmailInput = {
  appBlock: string
  clientName: string
  cockpitUrl: string
  introduction: string
  subject: string
  synthesis: string
}

export function buildClientEmail({
  appBlock,
  clientName,
  cockpitUrl,
  introduction,
  subject,
  synthesis,
}: ClientEmailInput): string {
  const firstName = getClientFirstName(clientName)
  const optionalIntroduction = introduction.trim() ? `\n${introduction.trim()}\n` : ''
  const reminder = buildSynthesisReminder(synthesis)

  return `Objet : ${subject.trim() || defaultClientEmailSubject}

Bonjour ${firstName},
${optionalIntroduction}
Je t’envoie la synthèse de notre point, ainsi que le bloc à copier-coller dans ton cockpit BC14.

L’objectif est simple : te permettre de suivre ta priorité, tes actions, tes livrables et les agents IA à utiliser avant notre prochain RDV.

Rappel simple de notre point :
${reminder}

Voici le lien de ton cockpit :
${cockpitUrl.trim() || '[LIEN COCKPIT CLIENT]'}

Une fois sur la page :

1. colle le bloc ci-dessous dans la zone prévue ;
2. clique sur “Mettre à jour mon cockpit” ;
3. ton espace affichera automatiquement ta progression, tes actions et tes livrables.

Important : copie bien tout le bloc, depuis :
${clientCockpitStartMarker}
jusqu’à :
${clientCockpitEndMarker}

Bloc à copier-coller :

${appBlock}

À bientôt,

Samuel`
}

export function buildClientWhatsApp(clientName: string): string {
  return `${getClientFirstName(clientName)}, je t’ai envoyé par mail la synthèse de notre point + le bloc à coller dans ton cockpit BC14.

Comme le bloc est assez long, c’est plus propre par mail.

Tu auras simplement à ouvrir le lien, coller le bloc, puis ton cockpit affichera ta priorité, tes actions, tes livrables et les agents IA à utiliser avant le prochain RDV.`
}

function getClientFirstName(clientName: string): string {
  return clientName.trim().split(/\s+/)[0] || 'Bonjour'
}

function buildSynthesisReminder(synthesis: string): string {
  const sections = [
    extractSection(synthesis, /priorité recommandée/i),
    extractSection(synthesis, /décision retenue/i),
    extractSection(synthesis, /plan d['’]action/i),
  ].filter(Boolean)

  const reminder = sections.length ? sections.join('\n') : stripMarkdown(synthesis)
  return truncate(reminder || 'La synthèse détaillée est reprise dans ton cockpit.', 700)
}

function extractSection(value: string, titlePattern: RegExp): string {
  const lines = value.split('\n')
  const startIndex = lines.findIndex((line) => /^#{1,6}\s+/.test(line) && titlePattern.test(line))
  if (startIndex === -1) return ''

  const sectionLines = lines.slice(startIndex + 1)
  const endIndex = sectionLines.findIndex((line) => /^#{1,6}\s+/.test(line))
  return stripMarkdown(sectionLines.slice(0, endIndex === -1 ? undefined : endIndex).join('\n'))
}

function stripMarkdown(value: string): string {
  return value
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*✓•]\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value
  return `${value.slice(0, maxLength).trimEnd()}…`
}
