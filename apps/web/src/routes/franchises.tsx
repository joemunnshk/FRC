import { SUBMISSIONS_OPEN } from '../lib/submit'
import { franchiseLabel } from '../lib/franchiseLabel'
import { createFileRoute, Link } from '@tanstack/react-router'
import list from '../../node_modules/.tmp/franchise-index.json'
import { FRANCHISES_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/franchises')({
  component: FranchisesIndex,
})

/** Every franchise with a page, A to Z, with how many characters each holds. */
function FranchisesIndex() {
  usePageTitle(FRANCHISES_TITLE)
  return (
    <div className="new-page franchise-index">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>
      <h1>Franchises</h1>
      <p className="new-lede">
        Every franchise with three or more characters in the collection. Each page shows every character’s first card, oldest first.
      </p>
      <ul className="franchise-list">
        {list.map((f) => (
          <li key={f.slug}>
            <Link to="/franchise/$slug/" params={{ slug: f.slug }}>
              {franchiseLabel(f.name)} <span className="franchise-list-count">{f.count}</span>
            </Link>
          </li>
        ))}
      </ul>
      <section aria-labelledby="research-titles">
        <h2 id="research-titles">Franchises under research</h2>
        <p>These sets have been reported, but we still need individual card numbers or earlier issues.</p>
        <ul>
          <li>
            <a href="https://collection.sina.com.cn/zlxx/20131023/1432130932.shtml?from=wap">{franchiseLabel('Romance of the Three Kingdoms')}</a>
            {' '}and {franchiseLabel('Investiture of the Gods')} — collector Feng Yiyou dates the numbered Three Kingdoms cards to around 1921 and recalls a later Fengshen series.
          </li>
          <li>
            <a href="https://collection.sina.com.cn/zlxx/20131023/1428130930.shtml?from=wap">{franchiseLabel('Dream of the Red Chamber')}</a>
            {' '}— Feng’s collection includes 20 cigarette card series. Dated wrappers could help put them in order.
          </li>
          <li>
            <a href="https://www.sohu.com/a/692910116_121119368">{franchiseLabel('Boonie Bears')}</a>
            {' '}— the June 2023 anniversary announcement mentions earlier cards. Look for the first Classic packs marked XCM-A01-01.
          </li>
          <li>
            <a href="https://xyy.huijiwiki.com/wiki/羊羊卡牌">{franchiseLabel('Pleasant Goat and Big Big Wolf')}</a>
            {' '}— we’re looking for licensed cards that predate the July 2024 film set.
          </li>
        </ul>
        {SUBMISSIONS_OPEN && <Link to="/contribute/">Share a card or correction</Link>}
      </section>
    </div>
  )
}
