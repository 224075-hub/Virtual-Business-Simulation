import { useState } from 'react'
import { ITEMS, TOPPINGS } from '../../worker/game/config.js'

const catalog = [
  ...Object.entries(ITEMS).map(([code, item]) => ({
    code,
    kind: 'item',
    name: item.name,
    price: item.fairPrice,
  })),

  ...Object.entries(TOPPINGS).map(([code, item]) => ({
    code,
    kind: 'topping',
    name: item.name,
    price: item.fairPrice,
  })),
]

const foodIcons = {
  ayam_gunting: '🍗',
  sosej: '🌭',
  cheese: '🧀',
  chilli: '🌶️',
  ori: '🧂',
}

function MenuCard({ item, onUpdate, onDiscontinue, busy }) {
  const [price, setPrice] = useState(String(item.price))

  return (
    <article className="cc-menu-card">
      <div className="cc-food-icon">
        {foodIcons[item.code] || '🍽️'}
      </div>

      <div className="cc-menu-info">
        <span className="cc-category">
          {item.kind === 'item' ? 'Main item' : 'Topping'}
        </span>

        <h3>{item.name}</h3>

        <span className="cc-active">Available for sale</span>
      </div>

      <label className="cc-price-label">
        Selling price

        <div className="cc-price-input">
          <span>RM</span>

          <input
            type="number"
            min="0"
            max="1000"
            step="0.01"
            value={price}
            onChange={e => setPrice(e.target.value)}
          />
        </div>
      </label>

      <div className="cc-card-actions">
        <button
          className="cc-primary"
          disabled={busy || price.trim() === ''}
          onClick={() => onUpdate(item.id, Number(price))}
        >
          Save Price
        </button>

        <button
          className="cc-secondary"
          disabled={busy}
          onClick={() => onDiscontinue(item.id)}
        >
          Discontinue
        </button>
      </div>
    </article>
  )
}

export default function MenuManagement({
  menu,
  onAdd,
  onUpdate,
  onDiscontinue,
}) {
  const [selected, setSelected] = useState('')
  const [newPrice, setNewPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  const activeMenu = menu.filter(item => item.active)

  const availableRecipes = catalog.filter(recipe =>
    !activeMenu.some(item =>
      item.code === recipe.code &&
      item.kind === recipe.kind
    )
  )

  async function perform(action, successMessage) {
    setBusy(true)
    setMessage('')
    setError(false)

    try {
      await action()
      setMessage(successMessage)
    } catch (err) {
      setError(true)
      setMessage(err.message || 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function selectRecipe(value) {
    setSelected(value)

    const recipe = catalog.find(item =>
      `${item.kind}:${item.code}` === value
    )

    setNewPrice(
      recipe ? String(recipe.price) : ''
    )
  }

  async function addItem(e) {
    e.preventDefault()

    const selectedRecipe = availableRecipes.find(item =>
      `${item.kind}:${item.code}` === selected
    )

    if (!selectedRecipe) return

    await perform(async () => {
      await onAdd({
        kind: selectedRecipe.kind,
        code: selectedRecipe.code,
        price: Number(newPrice),
      })

      setSelected('')
      setNewPrice('')
    }, 'Menu item added successfully!')
  }

  return (
    <div className="cc-menu-page">

      <div className="cc-section-heading">
        <div>
          <h2>My Stall Menu</h2>
          <p>Manage food, toppings and selling prices.</p>
        </div>

        <div className="cc-count">
          {activeMenu.length} active items
        </div>
      </div>

      {message && (
        <div
          role="status"
          className={error ? 'cc-alert error' : 'cc-alert'}
        >
          {message}
        </div>
      )}

      {['item', 'topping'].map(kind => (
        <section className="cc-menu-section" key={kind}>

          <h2>
            {kind === 'item' ? 'Main Menu' : 'Toppings'}
          </h2>

          <div className="cc-menu-grid">

            {activeMenu
              .filter(item => item.kind === kind)
              .map(item => (
                <MenuCard
                  key={`${item.id}-${item.price}`}
                  item={item}
                  busy={busy}
                  onUpdate={(id, price) =>
                    perform(
                      () => onUpdate(id, price),
                      'Selling price updated!'
                    )
                  }
                  onDiscontinue={id =>
                    perform(
                      () => onDiscontinue(id),
                      'Menu item discontinued.'
                    )
                  }
                />
              ))}

            {!activeMenu.some(item => item.kind === kind) && (
              <p>No active items. Add one below.</p>
            )}

          </div>

        </section>
      ))}

      <section className="cc-add-section">

        <h2>Add Menu Item</h2>

        <p>Choose a supported recipe to add to your stall.</p>

        <form onSubmit={addItem} className="cc-add-form">

          <select
            required
            value={selected}
            onChange={e => selectRecipe(e.target.value)}
          >
            <option value="">Select an item</option>

            {availableRecipes.map(item => (
              <option
                key={`${item.kind}:${item.code}`}
                value={`${item.kind}:${item.code}`}
              >
                {item.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0"
            max="1000"
            step="0.01"
            placeholder="Price (RM)"
            required
            value={newPrice}
            onChange={e => setNewPrice(e.target.value)}
          />

          <button
            className="cc-primary"
            type="submit"
            disabled={busy || !selected}
          >
            + Add Item
          </button>

        </form>

        {availableRecipes.length === 0 && (
          <p>All supported recipes are currently active.</p>
        )}

      </section>

    </div>
  )
}