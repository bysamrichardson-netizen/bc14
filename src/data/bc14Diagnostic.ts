export const diagnosticVersion = 'bc14-diagnostic-v1'

export type DimensionKey = 'clarte' | 'offre' | 'tunnel' | 'contenu' | 'execution'

export type DiagnosticChoice = {
  score: number
  text: string
}

export type DiagnosticCriterion = {
  id: CriterionKey
  dimension: DimensionKey
  label: string
  maxScore: number
  question: string
  hint?: string
  choices: DiagnosticChoice[]
  recommendations: Record<number, string>
}

export type DiagnosticDimension = {
  id: DimensionKey
  label: string
  criteria: CriterionKey[]
}

export const dimensionLabels: Record<DimensionKey, string> = {
  clarte: 'Clarté',
  offre: 'Offre',
  tunnel: 'Tunnel',
  contenu: 'Contenu',
  execution: 'Exécution',
}

export const dimensionPriorities: Record<DimensionKey, string> = {
  clarte: 'Clarifier le positionnement, la cible et le message avant toute optimisation du système.',
  offre: 'Reformuler l’offre pour rendre la promesse, les livrables et la valeur immédiatement lisibles.',
  tunnel: 'Construire un parcours simple entre la découverte, la capture, le suivi et la décision.',
  contenu: 'Aligner les contenus sur le positionnement, l’offre et une intention claire de conversion.',
  execution: 'Simplifier le système pour qu’il soit tenable dans la vraie semaine du client.',
}

export const dimensionNextActions: Record<DimensionKey, string> = {
  clarte: 'Formuler une phrase de positionnement qui nomme la cible, le problème et la transformation.',
  offre: 'Lister les livrables concrets et reformuler la promesse autour du résultat obtenu.',
  tunnel: 'Dessiner les 3 à 4 étapes minimales entre contenu, contact et rendez-vous qualifié.',
  contenu: 'Choisir trois piliers éditoriaux et une action de sortie claire pour chaque contenu.',
  execution: 'Fixer une seule priorité de la semaine avec un créneau dédié et une version allégée.',
}

export const diagnosticCriteria = {
  positionnement: {
    id: 'positionnement',
    dimension: 'clarte',
    label: 'Positionnement',
    maxScore: 5,
    question: "Quand quelqu'un découvre ton activité, que comprend-il rapidement de ce que tu proposes ?",
    choices: [
      { score: 1, text: 'Il ne comprend pas vraiment ce que je propose ni à quoi cela sert.' },
      { score: 2, text: 'Il comprend mon domaine, mais pas encore mon angle précis ni ma différence.' },
      { score: 3, text: 'Il comprend globalement ce que je fais, mais cela reste encore assez général.' },
      { score: 4, text: 'Il comprend pour qui je travaille, quel problème j’aide à résoudre et avec quelle approche.' },
      { score: 5, text: 'Il peut reformuler clairement mon activité, le public concerné et le résultat recherché.' },
    ],
    recommendations: {
      1: 'Priorité absolue : le positionnement est invisible. Reformuler en partant du client et du problème résolu.',
      2: "Clarifier l'angle distinctif. Pourquoi cette personne plutôt qu'une autre ?",
      3: 'Ajouter une précision sur la transformation ou la méthode pour dépasser le générique.',
      4: 'Presque là. Affiner la spécificité du type de client ou du système proposé.',
      5: 'Positionnement solide. Maintenir la cohérence dans tous les supports.',
    },
  },
  cible: {
    id: 'cible',
    dimension: 'clarte',
    label: 'Cible',
    maxScore: 5,
    question: 'À qui s’adresse principalement ton service, ton accompagnement ou ton expertise ?',
    choices: [
      { score: 1, text: 'À des personnes très différentes, avec des besoins variés.' },
      { score: 2, text: 'À une grande catégorie de personnes, mais sans situation précise.' },
      { score: 3, text: 'À un profil identifiable, même si son contexte et son niveau de maturité restent encore flous.' },
      { score: 4, text: 'À un profil reconnaissable, avec une situation, un besoin et un moment de décision assez clairs.' },
      { score: 5, text: 'À une personne que je peux reconnaître rapidement, avec son contexte, son problème, ses attentes et son déclencheur.' },
    ],
    recommendations: {
      1: 'La cible est trop large pour être actionnable. Commencer par nommer un profil et une situation.',
      2: 'Réduire la cible à un type de profil avec un critère de maturité ou de contexte.',
      3: 'La cible existe mais reste abstraite. Décrire la situation vécue, pas seulement le profil.',
      4: "Ajouter un déclencheur précis : qu'est-ce qui fait qu'on cherche de l'aide maintenant ?",
      5: 'Cible claire et reconnaissable. Vérifier que tous les supports parlent à cette personne.',
    },
  },
  probleme: {
    id: 'probleme',
    dimension: 'clarte',
    label: 'Problème',
    maxScore: 5,
    question: 'Quel est le vrai problème que tu aides ton client à résoudre ?',
    hint: 'Choisis la réponse qui décrit le mieux le problème que tu aides réellement ton client à résoudre.',
    choices: [
      { score: 1, text: 'Je parle surtout d’un besoin assez vague : aller mieux, progresser, changer, se développer ou améliorer quelque chose.' },
      { score: 2, text: 'J’identifie un problème concret, mais il reste encore formulé de manière assez générale.' },
      { score: 3, text: 'Je sais décrire le problème principal de mon client, mais j’ai encore du mal à expliquer clairement sa cause profonde.' },
      { score: 4, text: 'Je sais décrire le problème, sa cause probable, et pourquoi il bloque mon client dans sa situation actuelle.' },
      { score: 5, text: 'Je peux formuler précisément le problème, sa cause profonde, ses conséquences, et le résultat que mon client cherche vraiment à obtenir.' },
    ],
    recommendations: {
      1: "Le problème n'est pas encore nommé. Explorer les symptômes concrets que le client observe.",
      2: "Le problème est nommé mais sans cause. Creuser : pourquoi n'arrive-t-il pas à vendre ?",
      3: 'Identifier la cause profonde derrière le problème de clarté.',
      4: 'Relier le problème à son impact business concret : perte de temps, relances, mauvais clients.',
      5: "Problème bien cerné. S'assurer que cette formulation est au cœur du message et de l'offre.",
    },
  },
  message: {
    id: 'message',
    dimension: 'clarte',
    label: 'Message',
    maxScore: 5,
    question: 'Quelle idée principale veux-tu que ton client potentiel retienne de ton travail ?',
    choices: [
      { score: 1, text: 'Un message assez générique : j’aide les personnes à avancer, progresser ou se sentir mieux.' },
      { score: 2, text: 'Un message compréhensible, mais encore très large ou proche de ce que beaucoup d’autres pourraient dire.' },
      { score: 3, text: 'Un message qui relie mon aide à un problème clair, mais sans encore montrer précisément la transformation.' },
      { score: 4, text: 'Un message clair sur le problème, la personne concernée et le changement recherché.' },
      { score: 5, text: 'Une phrase précise, mémorisable et directement reliée au problème, à la transformation et au résultat attendu.' },
    ],
    recommendations: {
      1: 'Aucun message distinctif. Repartir du problème réel et de la transformation pour construire une phrase forte.',
      2: 'Le message existe mais reste trop large. Ajouter la cible et la spécificité.',
      3: 'Compréhensible mais sans tension. Ajouter un angle ou un paradoxe qui accroche.',
      4: 'Presque solide. Ajouter la direction concrète : vers quoi la transformation mène-t-elle ?',
      5: "Message solide. Vérifier qu'il est utilisé partout de façon cohérente.",
    },
  },
  promesse: {
    id: 'promesse',
    dimension: 'offre',
    label: 'Promesse',
    maxScore: 5,
    question: 'Quel résultat concret ton client peut-il attendre de ton service, accompagnement ou expertise ?',
    choices: [
      { score: 1, text: 'Un mieux-être ou une amélioration générale, mais difficile à décrire précisément.' },
      { score: 2, text: 'Un progrès dans sa situation, même si le résultat reste encore assez large.' },
      { score: 3, text: 'Un résultat principal identifiable, mais pas encore très concret ou facilement vérifiable.' },
      { score: 4, text: 'Un résultat clair, observable et utile dans sa situation actuelle.' },
      { score: 5, text: 'Un résultat précis, concret, vérifiable et directement relié au problème qu’il veut résoudre.' },
    ],
    recommendations: {
      1: 'Promesse immatérielle et non vérifiable. Reformuler en termes d’output concret et utilisable.',
      2: "Trop général. Préciser ce que 'mieux structurer' signifie concrètement.",
      3: "La direction est bonne. Ajouter la tangibilité : qu'est-ce qu'il possède concrètement ?",
      4: "Solide. Ajouter le lien à l'usage commercial pour atteindre le niveau supérieur.",
      5: "Promesse claire, concrète et commercialement reliée. Vérifier que l'offre le tient.",
    },
  },
  lisibilite: {
    id: 'lisibilite',
    dimension: 'offre',
    label: 'Lisibilité',
    maxScore: 5,
    question: 'Ton service, accompagnement ou expertise est-il facile à comprendre sans explication longue ?',
    choices: [
      { score: 1, text: 'Non, j’ai presque toujours besoin de l’expliquer longuement pour que ce soit compris.' },
      { score: 2, text: 'La direction générale est comprise, mais le contenu, le format ou le résultat restent flous.' },
      { score: 3, text: 'Les grandes lignes sont compréhensibles, mais certains éléments importants demandent encore des précisions.' },
      { score: 4, text: 'La personne comprend à qui cela s’adresse, ce qui se passe concrètement et ce qu’elle peut en attendre.' },
      { score: 5, text: 'La personne comprend rapidement le public concerné, le problème traité, le format, les étapes et la valeur.' },
    ],
    recommendations: {
      1: "L'offre ne se lit pas seule. Créer une page ou une description qui répond aux 4 questions : quoi, pour qui, comment, quoi exactement.",
      2: 'Ajouter un contenu concret : que fait-on ensemble, dans quel format ?',
      3: 'Nommer explicitement les livrables et le déroulé.',
      4: 'Ajouter la cible dans la présentation et clarifier le résultat final.',
      5: 'Offre lisible en autonomie. Tester avec un prospect froid pour valider.',
    },
  },
  livrable: {
    id: 'livrable',
    dimension: 'offre',
    label: 'Livrable',
    maxScore: 4,
    question: 'Qu’est-ce que ton client obtient, comprend, sait faire ou peut utiliser à la fin ?',
    choices: [
      { score: 1, text: 'Un ressenti positif ou une prise de conscience, mais rien de très tangible.' },
      { score: 2, text: 'Une meilleure compréhension de sa situation ou de ce qu’il doit améliorer.' },
      { score: 3, text: 'Un plan, une méthode, des repères ou des actions concrètes pour avancer.' },
      { score: 4, text: 'Des éléments clairs, utilisables et transférables : plan, méthode, décisions, supports, routine ou prochaines étapes.' },
    ],
    recommendations: {
      1: 'Pas de livrable tangible. Définir ce que le client possède et peut utiliser à la fin.',
      2: 'Nommer l’objet concret : un document, un script, une structure, un plan.',
      3: 'Les livrables existent mais restent génériques. Les définir précisément.',
      4: "Livrables clairs et exploitables. Vérifier qu'ils sont bien communiqués dans l'offre.",
    },
  },
  valeur: {
    id: 'valeur',
    dimension: 'offre',
    label: 'Valeur',
    maxScore: 4,
    question: 'Pourquoi ton service, accompagnement ou expertise a-t-il de la valeur pour ton client ?',
    choices: [
      { score: 1, text: 'Parce que je m’implique, j’écoute et j’apporte de l’aide.' },
      { score: 2, text: 'Parce que cela lui fait gagner du temps, de l’énergie ou lui évite certaines erreurs.' },
      { score: 3, text: 'Parce que cela l’aide à résoudre un problème concret ou à franchir une étape importante.' },
      { score: 4, text: 'Parce que cela produit un impact clair sur sa vie, son activité, ses décisions, ses résultats ou sa capacité à avancer.' },
    ],
    recommendations: {
      1: 'La valeur est déclarée mais non démontrée. Relier à un coût évité ou un gain concret.',
      2: 'Bénéfices génériques. Préciser le problème évité et l’impact sur l’activité.',
      3: 'Plus concrète. Ajouter la conséquence business : qu’est-ce que ça change pour les revenus ou le temps ?',
      4: "Valeur bien articulée. S'assurer qu'elle est visible dans la page offre et les échanges commerciaux.",
    },
  },
  prix: {
    id: 'prix',
    dimension: 'offre',
    label: 'Prix',
    maxScore: 2,
    question: 'Ton prix est-il relié clairement à la valeur apportée ?',
    choices: [
      { score: 0, text: 'Je n’ai pas vraiment de logique de prix : j’ai choisi ce qui me semblait acceptable ou raisonnable.' },
      { score: 1, text: 'Le prix est surtout relié au temps passé, à mon effort ou à ce que je fournis.' },
      { score: 2, text: 'Le prix est relié au problème traité, au résultat attendu, au contexte du client et à la valeur créée.' },
    ],
    recommendations: {
      0: 'Aucune logique tarifaire. Construire le prix à partir de la valeur créée et du client ciblé.',
      1: 'Prix centré prestataire. Refaire le calcul du point de vue du client : que lui coûte ne pas régler ce problème ?',
      2: "Prix cohérent. Vérifier régulièrement la cohérence avec l'évolution de l'offre.",
    },
  },
  chemin: {
    id: 'chemin',
    dimension: 'tunnel',
    label: 'Chemin client',
    maxScore: 5,
    question: 'Quel chemin suit une personne entre le moment où elle te découvre et le moment où elle décide de passer à l’action ?',
    choices: [
      { score: 1, text: 'Elle me découvre, puis la suite dépend surtout du hasard ou de son initiative.' },
      { score: 2, text: 'Elle peut me suivre, regarder ce que je fais ou me contacter, mais le chemin reste peu structuré.' },
      { score: 3, text: 'Il existe quelques étapes possibles entre la découverte et le premier échange, mais elles ne sont pas encore bien reliées.' },
      { score: 4, text: 'Le chemin est assez clair : découverte, compréhension du problème, premier lien, puis prochaine étape.' },
      { score: 5, text: 'La personne suit un parcours intentionnel qui l’aide à se reconnaître, comprendre l’intérêt et choisir l’action adaptée.' },
    ],
    recommendations: {
      1: 'Pas de parcours structuré. Définir les 3-4 étapes minimales entre découverte et vente.',
      2: 'Les étapes ne sont pas reliées. Créer un lien logique entre contenu, capture et contact.',
      3: 'La structure existe mais reste passive. Ajouter un suivi entre la capture et le passage à l’action.',
      4: 'Bon parcours. Ajouter une logique de qualification pour orienter vers la bonne action.',
      5: 'Tunnel clair et intentionnel. Tester sur les 10 derniers prospects pour valider.',
    },
  },
  conversion: {
    id: 'conversion',
    dimension: 'tunnel',
    label: 'Prochaine étape',
    maxScore: 5,
    question: 'Quelle est la prochaine étape claire pour une personne intéressée ?',
    choices: [
      { score: 1, text: 'Elle doit deviner quoi faire si elle est intéressée.' },
      { score: 2, text: 'Elle peut me contacter ou demander plus d’informations, mais l’action reste assez générale.' },
      { score: 3, text: 'Une action claire existe, par exemple écrire, réserver un échange, répondre à une question ou demander un premier point.' },
      { score: 4, text: 'La prochaine étape est claire et reliée à sa situation ou à son niveau de besoin.' },
      { score: 5, text: 'La personne sait exactement quelle action choisir selon son contexte, son besoin et son niveau de décision.' },
    ],
    recommendations: {
      1: "Pas d'action de conversion définie. Choisir une seule action claire et la rendre visible partout.",
      2: "L'action existe mais est générique. La relier à une étape du parcours.",
      3: "L'action est claire mais sans contexte de déclenchement. Ajouter un 'quand' et un 'pourquoi maintenant'.",
      4: 'Bien. Ajouter un critère de qualification pour orienter vers la bonne option.',
      5: 'Conversion claire, contextualisée et adaptée au niveau de maturité. Maintenir la cohérence.',
    },
  },
  capture: {
    id: 'capture',
    dimension: 'tunnel',
    label: 'Maintien du lien',
    maxScore: 4,
    question: 'Comment gardes-tu le lien avec une personne intéressée ?',
    choices: [
      { score: 1, text: 'Je ne garde pas vraiment le lien : la personne doit revenir d’elle-même.' },
      { score: 2, text: 'Je garde parfois le lien par message, échange, formulaire ou ressource, mais ce n’est pas systématique.' },
      { score: 3, text: 'J’ai un point d’entrée clair pour rester en contact avec les personnes intéressées.' },
      { score: 4, text: 'J’ai un point d’entrée utile, relié à leur problème, qui prépare naturellement la prochaine étape.' },
    ],
    recommendations: {
      1: "Pas de capture : l'attention reste anonyme. Créer un premier mécanisme de récupération de contact.",
      2: 'Le mécanisme existe mais est irrégulier. Le rendre systématique et visible.',
      3: 'La capture fonctionne. Aligner la ressource sur le problème prioritaire de la cible.',
      4: 'Capture solide et reliée au problème. Vérifier que la suite du parcours est aussi structurée.',
    },
  },
  suivi: {
    id: 'suivi',
    dimension: 'tunnel',
    label: 'Suivi',
    maxScore: 4,
    question: 'Que se passe-t-il après un premier contact ou un premier signe d’intérêt ?',
    choices: [
      { score: 1, text: 'Rien de très précis : la suite dépend surtout de la personne ou du moment.' },
      { score: 2, text: 'Je relance ou réponds parfois, mais sans rythme ni structure vraiment définis.' },
      { score: 3, text: 'Il existe un suivi simple pour expliquer mon approche, répondre aux questions et maintenir le lien.' },
      { score: 4, text: 'Le suivi aide la personne à clarifier son besoin, comprendre la suite possible et décider sereinement.' },
    ],
    recommendations: {
      1: "Pas de suivi : les opportunités dépendent de l'initiative du prospect. Créer une séquence minimale.",
      2: 'Le suivi est irrégulier. Le rendre automatique et systématique.',
      3: 'Le suivi informe mais ne guide pas. Ajouter un fil conducteur vers une action concrète.',
      4: 'Suivi orienté décision. Tester les taux de réponse et ajuster les messages.',
    },
  },
  appel: {
    id: 'appel',
    dimension: 'tunnel',
    label: 'Appel',
    maxScore: 2,
    question: 'Si tu proposes un échange, quel est son rôle exact ?',
    choices: [
      { score: 0, text: 'Je n’ai pas d’échange structuré : les personnes me contactent surtout pour discuter ou poser des questions.' },
      { score: 1, text: 'L’échange sert à comprendre la demande, répondre aux questions et voir si je peux aider.' },
      { score: 2, text: 'L’échange sert à clarifier la situation, vérifier l’adéquation, expliquer la suite et aider à prendre une décision.' },
    ],
    recommendations: {
      0: "Pas d'appel — vérifier que la conversion est suffisamment claire sans appel.",
      1: "L'appel existe mais sans rôle commercial défini. Lui donner une structure : diagnostic, confirmation, décision.",
      2: "Appel bien structuré. S'assurer que le prospect arrive qualifié grâce au suivi précédent.",
    },
  },
  coherence: {
    id: 'coherence',
    dimension: 'contenu',
    label: 'Cohérence',
    maxScore: 5,
    question: 'Tes prises de parole renforcent-elles une image claire de ton expertise ?',
    choices: [
      { score: 1, text: 'Je parle de sujets assez variés selon mes idées du moment.' },
      { score: 2, text: 'Je parle souvent de mon domaine, mais l’image globale reste encore large ou dispersée.' },
      { score: 3, text: 'Mes prises de parole montrent mon expertise et certains problèmes récurrents de mes clients.' },
      { score: 4, text: 'Mes prises de parole relient clairement mon expertise, les besoins de mes clients et mon approche.' },
      { score: 5, text: 'Chaque prise de parole renforce une perception claire : pour qui j’interviens, sur quel problème, avec quelle approche et vers quel résultat.' },
    ],
    recommendations: {
      1: "Le contenu disperse la perception. Choisir 3-4 sujets piliers et s'y tenir.",
      2: 'La thématique est là mais trop large. Concentrer sur le problème de la cible et la méthode.',
      3: "Cohérence partielle. Ajouter des liens explicites vers l'offre dans les contenus.",
      4: "Bonne cohérence. Éliminer les contenus qui s'écartent des sujets piliers.",
      5: 'Contenu stratégiquement cohérent. Maintenir la discipline editoriale.',
    },
  },
  intention: {
    id: 'intention',
    dimension: 'contenu',
    label: 'Intention',
    maxScore: 5,
    question: 'Quand tu communiques, sais-tu à quoi sert chaque prise de parole ?',
    choices: [
      { score: 1, text: 'Je communique surtout quand j’ai une idée, une envie ou quelque chose à partager.' },
      { score: 2, text: 'Je communique surtout pour être visible ou montrer ce que je sais faire.' },
      { score: 3, text: 'Je sais parfois si une prise de parole sert à informer, rassurer, expliquer ou faire passer à l’action.' },
      { score: 4, text: 'La plupart de mes prises de parole ont un rôle clair dans la compréhension, la confiance ou la décision.' },
      { score: 5, text: 'Ma communication est pensée comme un parcours : elle aide la bonne personne à comprendre, se reconnaître et avancer.' },
    ],
    recommendations: {
      1: 'Publication réactive sans intention. Définir les 5 rôles possibles et commencer à les assigner.',
      2: "L'intention de visibilité ne suffit pas. Ajouter des rôles de prise de conscience et de conversion.",
      3: 'Les rôles existent. Les relier aux étapes du parcours client.',
      4: "Bonne intentionnalité. Vérifier l'équilibre entre les rôles : attirer / éduquer / convertir.",
      5: 'Contenu pensé comme système. Maintenir la discipline à chaque publication.',
    },
  },
  angles: {
    id: 'angles',
    dimension: 'contenu',
    label: 'Angles',
    maxScore: 4,
    question: 'Sais-tu présenter ton sujet sous plusieurs angles utiles pour ton client ?',
    choices: [
      { score: 1, text: 'Je parle des sujets comme ils me viennent, sans angles vraiment définis.' },
      { score: 2, text: 'Je reviens souvent sur les mêmes idées, avec peu de variation dans la façon de les aborder.' },
      { score: 3, text: 'Je varie les angles : erreurs, conseils, exemples, objections, situations vécues ou prises de conscience.' },
      { score: 4, text: 'Je choisis mes angles selon le besoin du client : comprendre, se reconnaître, se rassurer, comparer ou passer à l’action.' },
    ],
    recommendations: {
      1: 'Pas d’angles définis. Lister 5-6 angles récurrents et les assigner à des rôles.',
      2: 'Les angles sont pauvres. Introduire des formats plus variés : cas client, contre-exemple, diagnostic.',
      3: 'Bonne variété. Relier chaque angle à une intention claire dans le parcours.',
      4: "Angles variés et intentionnels. Créer un calendrier éditorial pour maintenir l'équilibre.",
    },
  },
  cta: {
    id: 'cta',
    dimension: 'contenu',
    label: 'Action suivante',
    maxScore: 4,
    question: 'Après t’avoir lu, écouté ou rencontré, la personne sait-elle quoi faire ensuite ?',
    choices: [
      { score: 1, text: 'Il n’y a souvent pas d’action suivante claire.' },
      { score: 2, text: 'Je propose parfois une action générale : répondre, commenter, écrire, cliquer ou demander plus d’informations.' },
      { score: 3, text: 'La personne a généralement une action claire à faire si elle veut avancer.' },
      { score: 4, text: 'L’action suivante est cohérente avec son niveau d’intérêt, son besoin et l’étape du chemin de décision.' },
    ],
    recommendations: {
      1: 'Pas de CTA ou CTA générique. Définir une action spécifique pour chaque contenu.',
      2: 'Le CTA existe mais est irrégulier. Le rendre systématique et relié au sujet du contenu.',
      3: 'CTA clairs. Les aligner avec les étapes du tunnel : certains CTA doivent amener à la capture.',
      4: 'CTA stratégiques. Tester les taux de réponse pour identifier les plus efficaces.',
    },
  },
  regularite: {
    id: 'regularite',
    dimension: 'contenu',
    label: 'Régularité',
    maxScore: 2,
    question: 'As-tu un rythme de communication que tu peux réellement tenir ?',
    choices: [
      { score: 0, text: 'Je communique quand j’ai le temps, l’énergie ou une idée.' },
      { score: 1, text: 'J’essaie d’être régulier, mais le rythme reste fragile ou difficile à tenir.' },
      { score: 2, text: 'J’ai un rythme simple, réaliste et durable que je peux répéter sans m’épuiser.' },
    ],
    recommendations: {
      0: 'Pas de rythme. Choisir une fréquence minimale réaliste : 1 publication par semaine suffit pour commencer.',
      1: "L'intention existe. Choisir un format répétable et bloquer un créneau fixe.",
      2: "Rythme en place. Le maintenir et ne pas chercher à accélérer avant d'avoir de la marge.",
    },
  },
  simplicite: {
    id: 'simplicite',
    dimension: 'execution',
    label: 'Simplicité',
    maxScore: 5,
    question: 'Ton fonctionnement est-il assez simple pour être répété sans repartir de zéro ?',
    choices: [
      { score: 1, text: 'Je fonctionne surtout au cas par cas selon les demandes, les périodes ou les situations.' },
      { score: 2, text: 'J’ai quelques habitudes, mais elles ne forment pas encore un fonctionnement clair.' },
      { score: 3, text: 'J’ai un début de méthode, mais elle demande encore beaucoup d’adaptation à chaque fois.' },
      { score: 4, text: 'J’ai un fonctionnement clair que je peux suivre et adapter sans tout réinventer.' },
      { score: 5, text: 'J’ai un système court, clair et répétable qui limite les décisions inutiles et facilite l’action.' },
    ],
    recommendations: {
      1: 'Tout est ad hoc. Identifier les 3-5 étapes récurrentes et les formaliser.',
      2: "Un début de structure. Formaliser ce qui fonctionne déjà et l'éliminer le reste.",
      3: 'Le système existe mais est lourd. Simplifier en éliminant une étape sur deux.',
      4: "Bon système. Identifier ce qui prend le plus de temps et l'alléger ou l'automatiser.",
      5: 'Système simple et répétable. Protéger cette simplicité face aux nouvelles idées.',
    },
  },
  tenir: {
    id: 'tenir',
    dimension: 'execution',
    label: 'Capacité à tenir',
    maxScore: 5,
    question: 'Ton organisation peut-elle tenir dans ta vraie vie professionnelle ?',
    choices: [
      { score: 1, text: 'Je peux tenir quand je suis motivé, disponible ou dans une bonne période.' },
      { score: 2, text: 'Je pense pouvoir tenir, mais mon organisation reste fragile dès que l’agenda se charge.' },
      { score: 3, text: 'Je peux tenir si je reste organisé, mais cela demande encore beaucoup d’effort ou de vigilance.' },
      { score: 4, text: 'Mon organisation est réaliste, avec quelques routines simples et de la marge d’ajustement.' },
      { score: 5, text: 'Mon organisation reste tenable même en période chargée, avec une version allégée prévue si nécessaire.' },
    ],
    recommendations: {
      1: 'Le système repose sur la motivation. Réduire la charge jusqu’à ce que ça devienne automatique.',
      2: 'Trop ambitieux pour être tenable. Commencer par une version réduite à 50% du plan.',
      3: 'Possible mais fragile. Identifier la partie la plus lourde et la simplifier.',
      4: 'Tenable. Créer une version allégée explicite pour les semaines difficiles.',
      5: 'Système résilient. Documenter la version allégée pour ne pas improviser en période chargée.',
    },
  },
  priorite: {
    id: 'priorite',
    dimension: 'execution',
    label: "Priorité d'action",
    maxScore: 4,
    question: 'Sais-tu quoi faire en premier pour avancer concrètement ?',
    choices: [
      { score: 1, text: 'J’ai beaucoup de choses à faire et je ne sais pas clairement par où commencer.' },
      { score: 2, text: 'Je vois plusieurs actions possibles, mais elles semblent toutes importantes en même temps.' },
      { score: 3, text: 'Je sais quelle action faire en premier parce qu’elle peut débloquer une étape importante.' },
      { score: 4, text: 'Je sais précisément quoi faire, pourquoi cette action est prioritaire, ce qu’elle débloque et quelle sera l’étape suivante.' },
    ],
    recommendations: {
      1: 'Dispersion totale. Identifier une seule action pour cette semaine et ignorer le reste.',
      2: 'Trop de priorités simultanées. Appliquer le test : quelle action, si faite cette semaine, change le plus la situation ?',
      3: 'Bonne priorité. Séquencer les 3 actions suivantes pour maintenir la clarté.',
      4: 'Clarté d’action totale. Maintenir ce niveau de précision semaine par semaine.',
    },
  },
  temps: {
    id: 'temps',
    dimension: 'execution',
    label: 'Temps disponible',
    maxScore: 3,
    question: 'As-tu identifié le temps nécessaire pour avancer ?',
    choices: [
      { score: 0, text: 'Je verrai quand j’ai le temps : rien n’est vraiment identifié.' },
      { score: 1, text: 'Je pense pouvoir trouver du temps, mais sans créneau précis ni engagement clair.' },
      { score: 2, text: 'J’ai identifié des moments possibles, mais ils restent fragiles, irréguliers ou facilement repoussés.' },
      { score: 3, text: 'J’ai des créneaux simples, réalistes et protégés, adaptés à ma charge actuelle.' },
    ],
    recommendations: {
      0: 'Aucun créneau prévu. Bloquer 2h dans l’agenda cette semaine avant de faire quoi que ce soit d’autre.',
      1: 'L’intention existe mais sans engagement. Convertir l’intention en créneau bloqué dans l’agenda.',
      2: 'Les créneaux sont là mais fragiles. Les protéger en les traitant comme des rendez-vous clients.',
      3: 'Temps bien géré. Vérifier que les créneaux couvrent toutes les tâches du système.',
    },
  },
  outils: {
    id: 'outils',
    dimension: 'execution',
    label: 'Outils',
    maxScore: 3,
    question: 'Tes outils t’aident-ils à avancer simplement ?',
    choices: [
      { score: 0, text: 'Je n’ai pas d’outils clairs, ou j’en ai trop sans logique simple entre eux.' },
      { score: 1, text: 'J’ai des outils, mais je ne sais pas toujours lequel utiliser, quand, ni dans quel ordre.' },
      { score: 2, text: 'Mes outils principaux sont utiles, mais certains usages restent à simplifier ou stabiliser.' },
      { score: 3, text: 'J’ai peu d’outils, chacun a un rôle clair, et ils m’aident à avancer sans me disperser.' },
    ],
    recommendations: {
      0: 'Chaos d’outils ou absence totale. Choisir un outil par fonction : 1 pour écrire, 1 pour gérer, 1 pour communiquer.',
      1: "Les outils créent de la friction. Définir quel outil pour quelle tâche et s'y tenir.",
      2: 'Globalement utilisable. Identifier les 1-2 outils qui créent encore de la confusion et les simplifier.',
      3: 'Stack minimaliste et clair. Résister à l’ajout de nouveaux outils sans supprimer un existant.',
    },
  },
} as const

export type CriterionKey = keyof typeof diagnosticCriteria

export const diagnosticDimensions: DiagnosticDimension[] = [
  { id: 'clarte', label: 'Clarté', criteria: ['positionnement', 'cible', 'probleme', 'message'] },
  { id: 'offre', label: 'Offre', criteria: ['promesse', 'lisibilite', 'livrable', 'valeur', 'prix'] },
  { id: 'tunnel', label: 'Tunnel', criteria: ['chemin', 'conversion', 'capture', 'suivi', 'appel'] },
  { id: 'contenu', label: 'Contenu', criteria: ['coherence', 'intention', 'angles', 'cta', 'regularite'] },
  { id: 'execution', label: 'Exécution', criteria: ['simplicite', 'tenir', 'priorite', 'temps', 'outils'] },
]

export const criterionKeys = Object.keys(diagnosticCriteria) as CriterionKey[]
export const dimensionKeys = diagnosticDimensions.map((dimension) => dimension.id)
