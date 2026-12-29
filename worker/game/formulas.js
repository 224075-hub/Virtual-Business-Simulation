// The game maths. No database and no network in this file: every function
// takes values in and gives values back, so each one can be unit tested.
// rng is a function that returns 0..1. Tests pass a fake one.

import { CONFIG, INGREDIENTS, ITEMS, TOPPINGS } from './config.js'

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const between = (min, max, rng) => min + (max - min) * rng()

function pickWeighted(choices, rng) {
  let roll = rng() * choices.reduce((sum, c) => sum + c.weight, 0)
  for (const choice of choices) {
    roll -= choice.weight
    if (roll < 0) return choice.value
  }
  return choices[choices.length - 1].value
}

// ---------- Supplier prices ----------

// newPrice = oldPrice * (1 + dailyDrift) * (1 + priceChangePct / 100)
export function nextSupplierPrice(ingredient, oldPrice, event, rng = Math.random) {
  const { basePrice } = INGREDIENTS[ingredient]
  const random = between(-CONFIG.DAILY_DRIFT, CONFIG.DAILY_DRIFT, rng)
  const recovery = CONFIG.PULL_TO_BASE * ((basePrice - oldPrice) / oldPrice)
  const dailyDrift = random + recovery
  const eventPct = event?.category === ingredient ? event.priceChangePct : 0

  const price = oldPrice * (1 + dailyDrift) * (1 + eventPct / 100)
  return round2(
    clamp(price, basePrice * CONFIG.MIN_PRICE_FACTOR, basePrice * CONFIG.MAX_PRICE_FACTOR),
  )
}

// ---------- Restocking (for Member 2's restock endpoint) ----------

// Works out one purchase. avgCost is the average price paid per portion, so
// that buying cheap really does give a better profit later.
export function planPurchase({ ingredient, packs, supplierPrice, cash, quantity, avgCost }) {
  if (!Object.hasOwn(INGREDIENTS, ingredient)) return { ok: false, error: 'unknown_ingredient' }
  if (!Number.isSafeInteger(packs) || packs < 1) return { ok: false, error: 'invalid_quantity' }

  const total = round2(packs * supplierPrice)
  if (total > cash) return { ok: false, error: 'not_enough_cash' }

  const added = packs * INGREDIENTS[ingredient].packSize
  return {
    ok: true,
    total,
    cash: round2(cash - total),
    quantity: quantity + added,
    avgCost: (quantity * avgCost + total) / (quantity + added),
  }
}

// ---------- Customers ----------

// 1 at the fair price, lower when expensive, 0 when far too expensive.
export function priceDemand(price, fairPrice) {
  const overpriced = price / fairPrice - 1
  return clamp(1 - CONFIG.PRICE_SENSITIVITY * overpriced, 0, CONFIG.MAX_DEMAND)
}

// menu: { items: { ayam_gunting: 8 }, toppings: { cheese: 1 } } (active only)
function menuChoices(menu) {
  const choices = []
  for (const [item, itemPrice] of Object.entries(menu.items)) {
    for (const [topping, toppingPrice] of Object.entries(menu.toppings)) {
      const popularity = ITEMS[item].popularity * TOPPINGS[topping].popularity
      const fairPrice = ITEMS[item].fairPrice + TOPPINGS[topping].fairPrice
      const weight = popularity * priceDemand(itemPrice + toppingPrice, fairPrice)
      if (weight > 0) choices.push({ value: { item, topping }, weight })
    }
  }
  return choices
}

export function customerCount(menu, event, rng = Math.random) {
  const demand = menuChoices(menu).reduce((sum, c) => sum + c.weight, 0)
  const eventPct = event?.category === 'customers' ? event.priceChangePct : 0
  const luck = 1 + between(-CONFIG.CUSTOMER_RANDOMNESS, CONFIG.CUSTOMER_RANDOMNESS, rng)
  return Math.round(CONFIG.BASE_CUSTOMERS * demand * (1 + eventPct / 100) * luck)
}

function makeOrder(choices, rng) {
  const quantities = Object.entries(CONFIG.QTY_WEIGHTS).map(([qty, weight]) => ({
    value: Number(qty),
    weight,
  }))
  const lineCount = rng() < CONFIG.SECOND_LINE_CHANCE ? 2 : 1
  const order = []
  for (let i = 0; i < lineCount; i++) {
    const { item, topping } = pickWeighted(choices, rng)
    const qty = pickWeighted(quantities, rng)
    const same = order.find((line) => line.item === item && line.topping === topping)
    if (same) same.qty += qty
    else order.push({ item, topping, qty })
  }
  return order
}

export function buildCustomers(menu, event, rng = Math.random) {
  const count = customerCount(menu, event, rng)
  const choices = menuChoices(menu)
  const lastArrival = CONFIG.SHIFT_SECONDS - CONFIG.LAST_ARRIVAL_BEFORE_END
  const gap = (lastArrival - CONFIG.FIRST_ARRIVAL) / count

  // One customer per time slot, at a random moment inside the slot.
  return Array.from({ length: count }, (_, i) => {
    const order = makeOrder(choices, rng)
    const things = order.reduce((sum, line) => sum + line.qty, 0)
    const patience = between(CONFIG.PATIENCE.min, CONFIG.PATIENCE.max, rng)
    return {
      id: i + 1,
      arriveAt: Math.floor(CONFIG.FIRST_ARRIVAL + gap * (i + rng())),
      patience: Math.round(patience) + CONFIG.EXTRA_PATIENCE * (things - 1), // bigger orders get more time
      order,
    }
  })
}

// ---------- Closing the day ----------

export function ingredientsFor(order) {
  const needed = {}
  for (const { item, topping, qty } of order) {
    for (const uses of [ITEMS[item].uses, TOPPINGS[topping].uses]) {
      for (const [ingredient, amount] of Object.entries(uses)) {
        needed[ingredient] = (needed[ingredient] ?? 0) + amount * qty
      }
    }
  }
  return needed
}

export function orderPrice(order, menu) {
  return order.reduce(
    (sum, { item, topping, qty }) => sum + (menu.items[item] + menu.toppings[topping]) * qty,
    0,
  )
}

// stock: { ayam: { quantity, avgCost }, ... }
// Never trusts the browser: an id only counts if this customer exists, had
// already arrived, was not counted before, and there is stock for the order.
// wasted: { ayam: 2 } is food that was used but not served (burnt or thrown
// away). It can only cost the player money, so the browser may report it.
export function settleDay({
  customers,
  menu,
  stock,
  servedCustomerIds,
  wasted = {},
  elapsedSeconds,
}) {
  const byId = new Map(customers.map((c) => [c.id, c]))
  const left = Object.fromEntries(Object.entries(stock).map(([k, s]) => [k, s.quantity]))
  const used = {}
  const served = []
  const rejected = []
  let revenue = 0

  for (const id of new Set(servedCustomerIds)) {
    const customer = byId.get(id)
    const arrived =
      customer && customer.arriveAt <= elapsedSeconds + CONFIG.CLOCK_GRACE_SECONDS
    const needed = arrived ? Object.entries(ingredientsFor(customer.order)) : []
    const enough = needed.every(([ingredient, amount]) => (left[ingredient] ?? 0) >= amount)
    if (!arrived || !enough) {
      rejected.push(id)
      continue
    }
    for (const [ingredient, amount] of needed) {
      left[ingredient] -= amount
      used[ingredient] = (used[ingredient] ?? 0) + amount
    }
    revenue += orderPrice(customer.order, menu)
    served.push(id)
  }

  for (const [ingredient, amount] of Object.entries(wasted)) {
    if (!Object.hasOwn(left, ingredient) || !Number.isSafeInteger(amount) || amount < 1) continue
    const lost = Math.min(amount, left[ingredient])
    if (lost === 0) continue
    left[ingredient] -= lost
    used[ingredient] = (used[ingredient] ?? 0) + lost
  }

  const cost = Object.entries(used).reduce((sum, [k, qty]) => sum + qty * stock[k].avgCost, 0)
  revenue = round2(revenue)
  const ingredientCost = round2(cost)
  return {
    revenue,
    ingredientCost,
    profit: round2(revenue - ingredientCost),
    customersServed: served.length,
    customersLost: customers.length - served.length,
    leftoverStock: left,
    used,
    rejected,
  }
}
