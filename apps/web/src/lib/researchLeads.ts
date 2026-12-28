import questions from '../../node_modules/.tmp/questions.json?raw'
import type { Card } from './cardBasics'
import { leadsFor } from './research'

const notes: Record<string, string> = JSON.parse(questions)

export function researchLeads(card: Card) {
  return leadsFor({ ...card, note: notes[card.id] ?? '' })
}
