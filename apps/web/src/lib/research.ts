import type { Card } from './cardBasics'

export const topics = {
  dates: 'Release dates',
  photos: 'Missing photos',
  checklist: 'Numbers & checklists',
  earlier: 'Earlier cards',
  research: 'Other questions',
}

type Topic = keyof typeof topics
export type Lead = { topic: Topic; question: string; context?: string }

const prompts = {
  dates: 'Can you confirm the release date with a dated checklist, advert or catalogue?',
  checklist: 'Can you verify the numbering with a full checklist or a scan of the card?',
  earlier: 'Can you show an earlier appearance with a dated source or a card scan?',
  research: 'Can you help confirm this identification with a scan or a published source?',
}

const requests: Record<string, Lead> = {
  'trapinch-2003-miracle-of-the-desert': {
    topic: 'earlier',
    context: 'Nintendo 2003 playing cards · Ruby 2♦ or Sapphire 8♦',
    question: 'Does either card show Trapinch? Please send a photo showing the suit and character together.',
  },
  'anorith-2003-miracle-of-the-desert': {
    topic: 'earlier',
    context: 'Nintendo 2003 playing cards · Ruby 8♠ or Sapphire 9♦. Other copies show different Pokémon at both positions.',
    question: 'Can you send a photo showing Anorith and the suit on either card?',
  },
  'luvdisc-2004-undone-seal': {
    topic: 'earlier',
    context: 'Nintendo 2003 Ruby playing cards · 7♥. Several checklists put Bellossom here.',
    question: 'Is there a version showing Luvdisc? Please send a photo of the card and box.',
  },
  'volbeat-2003-miracle-of-the-desert': {
    topic: 'earlier',
    context: 'Nintendo 2003 Ruby playing cards · J♥. The known version shows Camerupt.',
    question: 'Can you send a photo of a version showing Volbeat?',
  },
  'mario-1981-amada-donkey-kong-menko': {
    topic: 'dates',
    question: 'When was this rectangular menko printed? The copyright says 1981, but CGC now dates it to around 1985. A dated Amada catalogue or original packaging could settle it.',
  },
  'superman-1940-leader-novelty-1': {
    topic: 'dates',
    question: 'Can you find an advertisement for the Leader Novelty candy box dated before October 1940? That would help establish when the panel appeared.',
  },
  'mickey-mouse-1935-gum-inc': {
    topic: 'dates',
    question: 'Can you document the licence and issue date of the Spanish Juncosa Mickey Mouse cards? A dated wrapper, advert or Disney licensing record would help.',
  },
}

export function leadsFor(card: Card): Lead[] {
  if (!card.categories.some(k => ['rookies', 'pokemon', 'media', 'tcg'].includes(k))
    || card.virtual || card.setInfo.startsWith('No trading card release')) return []
  const leads: Lead[] = []
  const request = requests[card.id]
  if (request) leads.push(request)
  else if (card.estimatedYear || (card.note && card.noteKind !== 'info')) {
    const note = card.noteKind === 'info' ? '' : card.note
    const topic = card.estimatedYear || /\b(date[sd]?|dating|month|which came first|release order)\b/i.test(note)
      ? 'dates' : /\b(checklist|number(?:ed|s)?|numbering)\b/i.test(note)
      ? 'checklist' : /\b(earlier|older|before|predates?)\b/i.test(note)
      ? 'earlier' : 'research'
    if (topic === 'earlier' && card.franchise === 'Dexter' && note.includes('Promo 1 (2008)')) {
      leads.push({
        topic,
        context: 'Breygent’s 2008 Dexter Promo 1 shows seven cast members. We haven’t identified everyone in the photo.',
        question: `Is ${card.character} on Promo 1? Please send a clear scan of the group photo.`,
      })
    } else leads.push({ topic, question: prompts[topic], context: note })
  }
  if (!card.image && !card.setInfo.startsWith('No card identified')) {
    leads.push({ topic: 'photos', question: 'Do you own this issue? Send a clear photo of the full front and back, including the edges and any printed number.' })
  }
  return leads
}
