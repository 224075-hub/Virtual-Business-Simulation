
import { INGREDIENTS } from '../../worker/game/config.js'
import './business.css'

const ingredientIcons = {
  ayam: '🍗',
  sosej: '🌭',
  cheese_powder: '🧀',
  chilli_powder: '🌶️',
  ori_powder: '🧂',
  oil: '🛢️',
}

function money(value) {
  return `RM ${Number(value ?? 0).toFixed(2)}`
}

export default function DaySummary({
  summary,
  onContinue,
  onHistory,
}) {
  if (!summary) return null

  const profit = Number(summary.profit ?? 0)
  const profitable = profit >= 0

  const served = Number(summary.customersServed ?? 0)
  const lost = Number(summary.customersLost ?? 0)
  const totalCustomers = served + lost

  const serviceRate = totalCustomers > 0
    ? Math.round((served / totalCustomers) * 100)
    : 0

  const stock = Object.entries(
    summary.leftoverStock ?? {}
  )

  return (
    <section className="cc-day-summary">

      <div className="cc-summary-hero">

        <div className="cc-summary-emoji">
          {profitable ? '🎉' : '💪'}
        </div>

        <p className="cc-summary-label">
          CHICK & CO. — DAILY REPORT
        </p>

        <h2>
          Day {String(summary.day).padStart(2, '0')} Completed!
        </h2>

        <p>
          {profitable
            ? "Great work! Here's how your stall performed today."
            : "Every day is a chance to improve your business."}
        </p>

      </div>

      <div className="cc-summary-grid">

        <article className="cc-summary-card">

          <span className="cc-summary-card-icon">💵</span>

          <p>Total Revenue</p>

          <h3>{money(summary.revenue)}</h3>

          <small>Total income from customer orders</small>

        </article>

        <article className="cc-summary-card">

          <span className="cc-summary-card-icon">📦</span>

          <p>Ingredient Cost</p>

          <h3>{money(summary.ingredientCost)}</h3>

          <small>Ingredients used, including wasted food</small>

        </article>

        <article className="cc-summary-card">

          <span className="cc-summary-card-icon">
            {profitable ? '📈' : '📉'}
          </span>

          <p>Net Profit</p>

          <h3 className={
            profitable ? 'cc-positive' : 'cc-negative'
          }>
            {profit > 0 ? '+' : ''}
            {money(profit)}
          </h3>

          <small>Revenue minus ingredient cost</small>

        </article>

        <article className="cc-summary-card">

          <span className="cc-summary-card-icon">👛</span>

          <p>Available Cash</p>

          <h3>{money(summary.cash)}</h3>

          <small>Balance for your next business day</small>

        </article>

      </div>

      <section className="cc-summary-section">

        <h3>Customer Performance</h3>

        <div className="cc-customer-stats">

          <div>
            <span>😊</span>
            <strong className="cc-positive">
              {served}
            </strong>
            <p>Customers Served</p>
          </div>

          <div>
            <span>😔</span>
            <strong className="cc-negative">
              {lost}
            </strong>
            <p>Customers Lost</p>
          </div>

          <div>
            <span>⭐</span>
            <strong>{serviceRate}%</strong>
            <p>Service Rate</p>
          </div>

        </div>

        <div
          className="cc-service-track"
          role="progressbar"
          aria-label="Customer service rate"
          aria-valuenow={serviceRate}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="cc-service-fill"
            style={{ width: `${serviceRate}%` }}
          />
        </div>

      </section>

      <section className="cc-summary-section">

        <h3>Remaining Ingredients</h3>

        <p className="cc-summary-description">
          Leftover ingredients available for the next day.
        </p>

        {stock.length === 0 ? (

          <p>No remaining stock information.</p>

        ) : (

          <div className="cc-leftover-grid">

            {stock.map(([ingredient, quantity]) => (

              <article
                className="cc-leftover-card"
                key={ingredient}
              >

                <span className="cc-leftover-icon">
                  {ingredientIcons[ingredient] || '📦'}
                </span>

                <div>
                  <h4>
                    {INGREDIENTS[ingredient]?.name || ingredient}
                  </h4>

                  <p>
                    {quantity} portions remaining
                  </p>
                </div>

              </article>

            ))}

          </div>

        )}

      </section>

      <div className="cc-summary-actions">

        {onHistory && (
          <button
            type="button"
            className="cc-summary-history-button"
            onClick={onHistory}
          >
            📊 View History
          </button>
        )}

        {onContinue && (
          <button
            type="button"
            className="cc-summary-continue-button"
            onClick={onContinue}
          >
            Continue to Day {
              String(Number(summary.day) + 1).padStart(2, '0')
            } →
          </button>
        )}

      </div>

    </section>
  )
}
