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
  earlier: 'Do you have a dated source that shows which card came first?',
  research: 'Can you help confirm this identification with a scan or a published source?',
}

const requests: Record<string, Lead> = {
  'mario-1981-amada-donkey-kong-menko': {
    topic: 'dates',
    question: 'When was this rectangular menko printed? The copyright says 1981, but CGC now dates it to around 1985. A dated Amada catalogue or original packaging could settle it.',
  },
  'superman-1940-leader-novelty-1': {
    topic: 'dates',
    question: 'Can you find an advertisement for the Leader Novelty candy box dated before October 1940? That would help establish when the panel appeared.',
  },
  'mickey-mouse-1935-gum-inc': {
    topic: 'earlier',
    question: 'Can you document the licence and issue date of the Spanish Juncosa Mickey Mouse cards? A dated wrapper, advert or Disney licensing record would help.',
  },
}

export function leadsFor(card: Card): Lead[] {
  if (!card.categories.some(k => ['rookies', 'pokemon', 'media', 'tcg'].includes(k))
    || card.virtual || card.setInfo.startsWith('No trading card release')) return []
  const leads: Lead[] = []
  const request = requests[card.id]
  if (request) leads.push(request)
  else if (card.estimatedYear || (card.note && !card.noteKind)) {
    const note = card.noteKind ? '' : card.note
    const topic = card.estimatedYear || /\b(date[sd]?|dating|month|which came first|release order)\b/i.test(note)
      ? 'dates' : /\b(checklist|number(?:ed|s)?|numbering)\b/i.test(note)
      ? 'checklist' : /\b(earlier|older|before|predates?)\b/i.test(note)
      ? 'earlier' : 'research'
    leads.push({ topic, question: prompts[topic], context: note })
  }
  if (!card.image && !card.setInfo.startsWith('No card identified')) {
    leads.push({ topic: 'photos', question: 'Do you own this issue? Send a clear photo of the full front and back, including the edges and any printed number.' })
  }
  return leads
}
