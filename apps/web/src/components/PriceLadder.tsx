import { sortedGradedPrices, type Card, type GradedPrice } from '../lib/cardBasics'

/**
 * What the card sells for, one row per grade.
 *
 * The list shows one figure, the median ungraded sale. Opening the card is
 * where the spread behind it belongs, and where a reader can see how much a
 * grade is worth: ungraded first, as the price the list quoted, then each
 * grade from the top. Every row says how many sales it rests on, because a
 * rung on one sale deserves less weight than a rung on twelve.
 */
export function PriceLadder({
  card,
  graded,
}: {
  card: Card
  graded: GradedPrice[] | undefined
}) {
  const hasRaw = card.priceBasis !== 'graded' && card.priceBasis !== 'sealed' && card.rawPriceUsd && card.rawPriceUsd !== '—'
  const rows = sortedGradedPrices(graded ?? [])
  if (!hasRaw && rows.length === 0) return null
  const rawLabel =
    card.priceBasis === 'asking' ? 'Asking' : card.priceBasis === 'set' ? 'Complete set' : 'Ungraded'
  const spread = card.rawMedian && card.rawPriceUsd !== card.rawMedian ? card.rawPriceUsd : null
  return (
    <div className="price-ladder">
      <dl>
        {hasRaw && (
          <div className="pl-row pl-raw">
            <dt>{rawLabel}</dt>
            <dd>
              <span className="pl-price">{card.rawMedian ?? card.rawPriceUsd}</span>
              {card.rawSales !== undefined && (
                <span className="pl-n">{card.rawSales === 1 ? '1 sale' : `${card.rawSales} sales`}</span>
              )}
            </dd>
          </div>
        )}
        {rows.map((g) => (
          <div className="pl-row" key={g.grade}>
            <dt translate="no">{g.grade}</dt>
            <dd>
              <span className="pl-price">{g.price}</span>
              {g.sales !== undefined && (
                <span className="pl-n">{g.sales === 1 ? '1 sale' : `${g.sales} sales`}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {hasRaw && spread && (
        <p className="pl-spread">
          {card.rawMedianFromRange
            ? `Midpoint of ${rawLabel.toLowerCase()} sales from ${spread.replace(' – ', ' to ')}.`
            : `Most ${rawLabel.toLowerCase()} copies sold between ${spread.replace(' – ', ' and ')}. The figure above is the median, in whatever condition they sold.`}
        </p>
      )}
    </div>
  )
}
