import { useState } from 'react'

import MenuManagement from './MenuManagement'

import {
  CONFIG,
  ITEMS,
  TOPPINGS,
} from '../../worker/game/config.js'

import './business.css'

const initialMenu = [
  ...Object.entries(ITEMS).map(([code, item], index) => ({
    id: index + 1,
    code,
    kind: 'item',
    name: item.name,
    price: item.fairPrice,
    active: 1,
  })),

  ...Object.entries(TOPPINGS).map(([code, item], index) => ({
    id: index + Object.keys(ITEMS).length + 1,
    code,
    kind: 'topping',
    name: item.name,
    price: item.fairPrice,
    active: 1,
  })),
]

function validatePrice(price) {
  if (
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 1000
  ) {
    throw new Error('Please enter a valid selling price.')
  }

  return Math.round(price * 100) / 100
}

export default function BusinessPreview() {
  const [menu, setMenu] = useState(initialMenu)

  async function updateMenu(id, price) {
    const validPrice = validatePrice(price)

    setMenu(previous =>
      previous.map(item =>
        item.id === id
          ? { ...item, price: validPrice }
          : item
      )
    )
  }

  async function discontinueMenu(id) {
    setMenu(previous =>
      previous.map(item =>
        item.id === id
          ? { ...item, active: 0 }
          : item
      )
    )
  }

  async function addMenu(data) {

    const price = validatePrice(data.price)

    const recipes =
      data.kind === 'item' ? ITEMS : TOPPINGS

    const recipe = recipes[data.code]

    if (!recipe) {
      throw new Error('Unsupported menu item.')
    }

    setMenu(previous => {

      const existing = previous.find(item =>
        item.code === data.code &&
        item.kind === data.kind
      )

      if (existing) {
        return previous.map(item =>
          item.id === existing.id
            ? { ...item, active: 1, price }
            : item
        )
      }

      return [
        ...previous,
        {
          id: Math.max(0, ...previous.map(item => item.id)) + 1,
          ...data,
          name: recipe.name,
          price,
          active: 1,
        },
      ]

    })
  }

  return (
    <div className="cc-app">

      <header className="cc-header">

        <div className="cc-brand">
          <span className="cc-logo">🍗</span>

          <div>
            <h1>Chick & Co.</h1>
            <p>Pasar Malam Simulator</p>
          </div>
        </div>

        <div className="cc-header-stats">

          <div>
            <span>Business Day</span>
            <strong>01</strong>
          </div>

          <div>
            <span>Available Cash</span>
            <strong>
              RM {CONFIG.STARTING_CASH.toFixed(2)}
            </strong>
          </div>

        </div>

      </header>

      <main className="cc-main">

        <section className="cc-hero">

          <div>
            <p>STALL MANAGEMENT</p>
            <h2>Good food. Good business.</h2>
            <span>
              Prepare your menu before opening your stall.
            </span>
          </div>

          <div className="cc-hero-food">🍗</div>

        </section>

        <div className="cc-preview-note">
          Development preview — uses temporary mock data.
        </div>

        <MenuManagement
          menu={menu}
          onAdd={addMenu}
          onUpdate={updateMenu}
          onDiscontinue={discontinueMenu}
        />

      </main>

    </div>
  )
}

