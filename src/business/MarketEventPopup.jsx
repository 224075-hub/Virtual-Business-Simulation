
import { INGREDIENTS } from '../../worker/game/config.js'

export default function MarketEventPopup({
  day,
  event,
  onClose,
}) {
  if (!event) return null

  const percentage = Number(event.priceChangePct)

  const increased = percentage > 0
  const decreased = percentage < 0

  const ingredient =
    INGREDIENTS[event.category]?.name ||
    event.category

  const hasPriceChange =
    Number.isFinite(percentage) &&
    percentage !== 0

  return (
    <div className="cc-modal-overlay">

      <section
        className="cc-event-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cc-event-title"
      >

        <div className="cc-news-label">
          ● BREAKING NEWS
        </div>

        <p className="cc-event-day">
          DAY {String(day).padStart(2, '0')}
          {' · '}MARKET UPDATE
        </p>

        <div className="cc-event-icon">
          📰
        </div>

        <h2 id="cc-event-title">
          {event.headline}
        </h2>

        <p className="cc-event-description">
          A new market event has occurred!
          Stay informed and adjust your business
          strategy accordingly.
        </p>

        {hasPriceChange ? (
          <div className={
            `cc-price-change ${
              increased ? 'increase' : 'decrease'
            }`
          }>

            <span className="cc-event-impact-label">
              SUPPLIER PRICE IMPACT
            </span>

            <strong>
              {increased ? '▲' : '▼'}
              {' '}{ingredient}
              {' · '}
              {increased ? '+' : ''}
              {percentage}%
            </strong>

            <small>
              {increased
                ? 'Supplier price increase'
                : 'Supplier price decrease'}
            </small>

          </div>
        ) : (
          <div className="cc-price-change">
            <strong>Market Update</strong>

            <small>
              Check today's market conditions
              before opening your stall.
            </small>
          </div>
        )}

        <div className="cc-event-tip">
          💡 Review your supplier prices and available
          cash before purchasing ingredients.
        </div>

        <button
          type="button"
          className="cc-event-button"
          onClick={onClose}
        >
          Continue to Restock →
        </button>

        <p className="cc-event-footer">
          CHICK & CO. · DAILY MARKET NEWS
        </p>

      </section>

    </div>
  )
}
