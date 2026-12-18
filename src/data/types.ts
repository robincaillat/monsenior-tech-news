/** Ligne brute de l'onglet `prs` (toutes les valeurs sont des chaînes). */
export interface RawPR {
  repo: string
  produit: string
  numero: string
  titre: string
  url: string
  date_merge: string
  description: string
  tickets: string
  nb_commits: string
  /** P2 : champ optionnel prévu pour une vidéo de démo. */
  video_url?: string
}

/** Ligne brute de l'onglet `tickets`. */
export interface RawTicket {
  cle: string
  type: string
  titre: string
  statut: string
  date_production: string
  pole: string
  epic_cle: string
  epic_titre: string
  produit: string
  prs: string
  url: string
}

/** Ligne brute de l'onglet `journee` : le résumé rédigé d'une journée. */
export interface RawJournee {
  date: string
  prs?: string
  tickets?: string
  resume: string
}

/** Un morceau du résumé d'une journée, rattaché à un produit quand il commence par « Produit : ». */
export interface ResumePart {
  produit: string | null
  text: string
}

/** Une puce de la description d'une PR (section 4.5). */
export interface Item {
  key: string | null
  topic: string
  text: string | null
  /** La ligne Markdown d'origine, sans le `- ` de tête. */
  raw: string
  /** Contient du code inline : masqué dans la Journée et la Grille. */
  technical: boolean
}

export interface PR {
  /** `${repo}#${numero}` */
  id: string
  repo: string
  numero: string
  produit: string
  titre: string
  /** Titre sans les références Jira (vue Journée). */
  displayTitle: string
  url: string
  dateMerge: string
  /** `AAAA-MM-JJ` */
  day: string
  /** `HH:MM` */
  time: string
  description: string
  items: Item[]
  nbCommits: string
  technical: boolean
  videoUrl: string
  /** Clés des tickets liés (union des deux sens, dédoublonnée). */
  ticketKeys: string[]
}

export interface Ticket {
  cle: string
  type: string
  titre: string
  statut: string
  dateProduction: string
  day: string
  time: string
  poles: string[]
  pole: string
  epicCle: string
  epicTitre: string
  produit: string
  url: string
  /** Identifiants des PR liées (union des deux sens, dédoublonnée). */
  prIds: string[]
}

export type DayStatus = 'full' | 'tech' | 'empty'

export interface DayTopic {
  produit: string
  topic: string
}

export interface Day {
  date: string
  status: DayStatus
  /** PR du jour, de la plus récente à la plus ancienne. */
  prs: PR[]
  /** Tickets passés en production ce jour-là, du plus récent au plus ancien. */
  tickets: Ticket[]
  /** Produits non techniques présents ce jour-là, dans l'ordre de la config. */
  produits: string[]
  /** Topics non techniques, dans l'ordre d'affichage. */
  topics: DayTopic[]
  /** Résumé rédigé de l'onglet `journee`, vide s'il n'y en a pas. */
  resume: string
  /** Le résumé découpé par produit. */
  resumeParts: ResumePart[]
}
