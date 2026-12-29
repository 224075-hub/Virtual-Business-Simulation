
import { useState } from 'react'
import { businessApi } from './businessApi'
import { INGREDIENTS } from '../../worker/game/config.js'

const money = value =>
  `RM ${Number(value).toFixed(2)}`

const icons = {
  ayam: '🍗',
  sosej: '🌭',
  cheese_powder: '🧀',
  chilli_powder: '🌶️',
  ori_powder: '🧂',
  oil: '🫗',
}

export default function Restock({
  inventory,
  onRestocked,
}) {
  const [quantities, setQuantities] = useState({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  if (!inventory) {
    return <p>Loading supplier inventory...</p>
  }

  const { day, cash, phase, ingredients } = inventory

  const purchases = ingredients
    .filter(item => quantities[item.ingredient] > 0)
    .map(item => ({
      ingredient: item.ingredient,
      packs: quantities[item.ingredient],
      expectedPrice: item.supplierPrice,
    }))

  const total = Math.round(
    purchases.reduce(
      (sum, item) =>
        sum + item.packs * item.expectedPrice,
      0
    ) * 100
  ) / 100

  const remainingCash = cash - total

  function changeQuantity(ingredient, amount) {
    setQuantities(previous => ({
      ...previous,
      [ingredient]: Math.max(
        0,
        Math.min(
          100,
          (previous[ingredient] || 0) + amount
        )
      ),
    }))

    setMessage('')
  }

  async function buyIngredients() {
    if (
      !purchases.length ||
      total > cash ||
      phase !== 'restock' ||
      busy
    ) return

    setBusy(true)
    setMessage('')
    setError(false)

    try {
      const result = await businessApi.restock(
        day,
        purchases
      )

      onRestocked(result)
      setQuantities({})

      setMessage(
        `Purchase successful! ${money(
          result.purchaseTotal
        )} spent.`
      )
    } catch (err) {
      setError(true)
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cc-restock">

      <div className="cc-section-heading">
        <div>
          <h2>Supplier Market</h2>
          <p>
            Restock ingredients before opening
            your stall.
          </p>
        </div>

        <div className="cc-count">
          Day {day}
        </div>
      </div>

      {message && (
        <div
          role="status"
          className={
            error ? 'cc-alert error' : 'cc-alert'
          }
        >
          {message}
        </div>
      )}

      {phase !== 'restock' && (
        <div className="cc-alert error">
          Restocking is locked during
          the selling shift.
        </div>
      )}

      <div className="cc-restock-layout">

        <div className="cc-restock-grid">

          {ingredients.map(item => {
            const packs =
              quantities[item.ingredient] || 0

            const basePrice =
              INGREDIENTS[item.ingredient]?.basePrice

            const difference = basePrice
              ? (
                  (item.supplierPrice - basePrice)
                  / basePrice
                ) * 100
              : 0

            return (
              <article
                className="cc-restock-card"
                key={item.ingredient}
              >
                <div className="cc-restock-icon">
                  {icons[item.ingredient] || '📦'}
                </div>

                <h3>{item.name}</h3>

                <p>
                  In stock: {item.quantity} portions
                </p>

                <div className="cc-supplier-price">
                  {money(item.supplierPrice)}
                  <small> / pack</small>
                </div>

                <div className={
                  difference > 0
                    ? 'cc-negative'
                    : difference < 0
                      ? 'cc-positive'
                      : ''
                }>
                  {difference > 0.01
                    ? `▲ +${difference.toFixed(1)}%`
                    : difference < -0.01
                      ? `▼ ${difference.toFixed(1)}%`
                      : 'Normal price'}
                </div>

                <p className="cc-pack-info">
                  {item.packSize} portions per pack
                </p>

                <div className="cc-quantity-control">

                  <button
                    disabled={
                      busy ||
                      packs === 0 ||
                      phase !== 'restock'
                    }
                    onClick={() =>
                      changeQuantity(
                        item.ingredient, -1
                      )
                    }
                  >
                    −
                  </button>

                  <strong>{packs}</strong>

                  <button
                    disabled={
                      busy ||
                      packs >= 100 ||
                      phase !== 'restock'
                    }
                    onClick={() =>
                      changeQuantity(
                        item.ingredient, 1
                      )
                    }
                  >
                    +
                  </button>

                </div>

                <small>
                  +{packs * item.packSize} portions
                </small>

                <strong>
                  {money(packs * item.supplierPrice)}
                </strong>

              </article>
            )
          })}

        </div>

        <aside className="cc-purchase-summary">

          <h2>Purchase Summary</h2>

          <div>
            <span>Available cash</span>
            <strong>{money(cash)}</strong>
          </div>

          <div>
            <span>Selected packs</span>
            <strong>
              {purchases.reduce(
                (sum, item) => sum + item.packs,
                0
              )}
            </strong>
          </div>

          <div>
            <span>Total purchase</span>
            <strong>{money(total)}</strong>
          </div>

          <hr />

          <div>
            <span>Remaining cash</span>
            <strong className={
              remainingCash < 0
                ? 'cc-negative'
                : 'cc-positive'
            }>
              {money(remainingCash)}
            </strong>
          </div>

          {total > cash && (
            <p className="cc-negative">
              Insufficient cash.
            </p>
          )}

          <button
            className="cc-primary"
            disabled={
              busy ||
              !purchases.length ||
              total > cash ||
              phase !== 'restock'
            }
            onClick={buyIngredients}
          >
            {busy
              ? 'Processing...'
              : 'Confirm Purchase'}
          </button>

        </aside>

      </div>

    </section>
  )
}
