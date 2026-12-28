// Introduce the card on screen before any competing issue or comparison.
export function shortIntro(card) {
  const date = card.estimatedYear ? `around ${card.year}` : card.year
  return card.noteKind === 'open'
    ? `Is this ${card.character} card from ${date} the first licensed issue?`
    : `This is ${card.character}'s first licensed trading card, from ${date}.`
}
