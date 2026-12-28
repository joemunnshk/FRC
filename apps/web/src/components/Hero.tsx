import { Link } from '@tanstack/react-router'
import { cards, TAB_LABELS, type Tab } from '../lib/cards'
import { thumbSrc } from '../lib/cardImages'
import { retryImage } from '../lib/retryImage'

export function Hero({ tab }: { tab: Tab }) {
  const pokemon = tab === 'pokemon'
  const card = cards.find((c) => c.id === (pokemon ? 'pikachu-1996-club' : 'batman-1966-topps'))

  return (
    <section className="archive-intro">
      <div>
        <h1>{tab === 'rookies' ? 'The rookie card archive' : TAB_LABELS[tab]}</h1>
        <p>Explore the first official trading cards of fictional characters.</p>
        <Link to="/method/">What counts? ↗</Link>
      </div>
      {card && (
        <Link className="spotlight" to="/cards/$cardId/" params={{ cardId: card.id }}>
          <img
            width="140"
            height="196"
            fetchPriority="high"
            onError={retryImage}
            src={thumbSrc(card.image)}
            alt=""
          />
          <div>
            <small>In focus · {card.year}</small>
            <strong>{card.character}</strong>
            {pokemon ? 'Bandai Pokémon Club' : 'Topps “Black Bat” #1'}
            <span>{pokemon ? 'Part 1 sticker, Japan.' : 'Painted by Norman Saunders.'}</span>
          </div>
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M3 17 17 3M4 3h13v13" />
          </svg>
        </Link>
      )}
    </section>
  )
}
