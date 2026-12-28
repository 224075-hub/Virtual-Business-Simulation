// The game engine's endpoints:
//   POST /game/new    GET /day/today    POST /day/start    POST /day/close
//
// Usage in the main Worker (userId comes from Member 1's requireUser and
// getMarketEvent from Member 4):
//   const response = await handleGameRequest(request, env, { userId, getMarketEvent })
//   if (response) return response

import { CONFIG, INGREDIENTS, ITEMS, TOPPINGS } from './config.js'
import { buildCustomers, nextSupplierPrice, settleDay } from './formulas.js'

class GameError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function handleGameRequest(request, env, deps) {
  const path = new URL(request.url).pathname.replace(/^\/api(?=\/)/, '')
  const handler = {
    'POST /game/new': newGame,
    'GET /day/today': dayToday,
    'POST /day/start': dayStart,
    'POST /day/close': dayClose,
  }[`${request.method} ${path}`]
  if (!handler) return null

  const context = {
    request,
    env,
    db: env.DB,
    userId: deps.userId,
    getMarketEvent: deps.getMarketEvent,
    rng: deps.rng ?? Math.random,
    now: deps.now ?? Date.now,
  }
  try {
    return Response.json(await handler(context))
  } catch (error) {
    if (!(error instanceof GameError)) throw error
    return Response.json({ error: error.code, message: error.message }, { status: error.status })
  }
}

// ---------- Reading the database ----------

async function loadState({ db, userId }) {
  const state = await db.prepare('SELECT * FROM game_state WHERE user_id = ?').bind(userId).first()
  if (!state) throw new GameError(404, 'no_game', 'No saved game. Start a new game first.')
  return state
}

async function loadStock({ db, userId }) {
  const { results } = await db
    .prepare(
      'SELECT ingredient, quantity, avg_cost, supplier_price FROM ingredient_stock WHERE user_id = ?',
    )
    .bind(userId)
    .all()
  return Object.fromEntries(
    results.map((r) => [
      r.ingredient,
      { quantity: r.quantity, avgCost: r.avg_cost, supplierPrice: r.supplier_price },
    ]),
  )
}

// Portions the player has, for the stock counts on the screen.
const quantities = (stock) =>
  Object.fromEntries(Object.entries(stock).map(([ingredient, s]) => [ingredient, s.quantity]))

// Only active rows that have a recipe in config.js can be sold.
async function loadMenu({ db, userId }) {
  const { results } = await db
    .prepare('SELECT code, kind, price FROM menu_items WHERE user_id = ? AND active = 1')
    .bind(userId)
    .all()
  const pick = (kind, recipes) =>
    Object.fromEntries(
      results
        .filter((r) => r.kind === kind && Object.hasOwn(recipes, r.code))
        .map((r) => [r.code, r.price]),
    )
  return { items: pick('item', ITEMS), toppings: pick('topping', TOPPINGS) }
}

// ---------- POST /game/new (also used for reset) ----------

async function newGame({ db, userId }) {
  const run = (sql, ...values) => db.prepare(sql).bind(...values)
  const statements = [
    ...['market_events', 'day_log', 'purchases', 'ingredient_stock', 'menu_items', 'game_state'].map(
      (table) => run(`DELETE FROM ${table} WHERE user_id = ?`, userId),
    ),
    run(
      `INSERT INTO game_state (user_id, day, cash, phase, prices_day, next_event_day)
       VALUES (?, 1, ?, 'restock', 1, ?)`,
      userId,
      CONFIG.STARTING_CASH,
      CONFIG.FIRST_EVENT_DAY,
    ),
    ...Object.entries(INGREDIENTS).map(([ingredient, { basePrice }]) =>
      run(
        `INSERT INTO ingredient_stock (user_id, ingredient, quantity, avg_cost, supplier_price)
         VALUES (?, ?, 0, 0, ?)`,
        userId,
        ingredient,
        basePrice,
      ),
    ),
    ...[
      ['item', ITEMS],
      ['topping', TOPPINGS],
    ].flatMap(([kind, recipes]) =>
      Object.entries(recipes).map(([code, { name, fairPrice }]) =>
        run(
          `INSERT INTO menu_items (user_id, code, kind, name, price, active)
           VALUES (?, ?, ?, ?, ?, 1)`,
          userId,
          code,
          kind,
          name,
          fairPrice,
        ),
      ),
    ),
  ]
  await db.batch(statements) // all or nothing
  return { day: 1, cash: CONFIG.STARTING_CASH }
}

// ---------- GET /day/today ----------

async function dayToday(context) {
  const { env, db, userId, getMarketEvent, rng } = context
  const state = await loadState(context)
  const event = await getMarketEvent(env, userId, state.day)
  let stock = await loadStock(context)

  // The first visit of the day moves the prices. The prices_day check sits
  // inside the SQL, so refreshing or double-loading never moves them twice.
  if (state.prices_day < state.day) {
    const updates = Object.entries(stock).map(([ingredient, { supplierPrice }]) =>
      db
        .prepare(
          `UPDATE ingredient_stock SET supplier_price = ?
           WHERE user_id = ? AND ingredient = ?
             AND EXISTS (SELECT 1 FROM game_state
                         WHERE user_id = ? AND day = ? AND prices_day < day)`,
        )
        .bind(
          nextSupplierPrice(ingredient, supplierPrice, event, rng),
          userId,
          ingredient,
          userId,
          state.day,
        ),
    )
    await db.batch([
      ...updates,
      db
        .prepare('UPDATE game_state SET prices_day = day WHERE user_id = ? AND day = ?')
        .bind(userId, state.day),
    ])
    stock = await loadStock(context)
  }

  return {
    day: state.day,
    phase: state.phase,
    cash: state.cash,
    supplierPrices: Object.fromEntries(
      Object.entries(stock).map(([ingredient, s]) => [ingredient, s.supplierPrice]),
    ),
    stock: quantities(stock),
    event: event && {
      headline: event.headline,
      category: event.category,
      priceChangePct: event.priceChangePct,
    },
  }
}

// ---------- POST /day/start ----------

async function dayStart(context) {
  const { env, db, userId, getMarketEvent, rng, now } = context
  let state = await loadState(context)

  if (state.phase === 'restock') {
    if (state.prices_day < state.day) {
      throw new GameError(409, 'day_not_opened', 'Open the day overview before starting the shift.')
    }
    const menu = await loadMenu(context)
    if (!Object.keys(menu.items).length || !Object.keys(menu.toppings).length) {
      throw new GameError(409, 'empty_menu', 'Put at least one item and one topping on the menu.')
    }
    const event = await getMarketEvent(env, userId, state.day)
    const customers = buildCustomers(menu, event, rng)

    // The menu is saved with the list, so changing a price in the middle of
    // a shift does not change what these customers pay.
    await db
      .prepare(
        `UPDATE game_state SET phase = 'selling', shift_json = ?, shift_started_at = ?
         WHERE user_id = ? AND day = ? AND phase = 'restock'`,
      )
      .bind(JSON.stringify({ customers, menu }), now(), userId, state.day)
      .run()
    state = await loadState(context)
  }

  // Calling start again returns the same list, so nobody can keep
  // restarting until they get better customers.
  if (state.phase !== 'selling') {
    throw new GameError(409, 'shift_changed', 'The game changed in another tab. Please reload.')
  }
  return {
    day: state.day,
    shiftSeconds: CONFIG.SHIFT_SECONDS,
    customers: JSON.parse(state.shift_json).customers,
    stock: quantities(await loadStock(context)),
  }
}

// ---------- POST /day/close ----------

async function dayClose(context) {
  const { request, db, userId, now } = context
  const body = await request.json().catch(() => null)
  const { day, servedCustomerIds, wasted } = body ?? {}
  if (!Number.isSafeInteger(day) || !Array.isArray(servedCustomerIds)) {
    throw new GameError(400, 'invalid_body', 'Send { day, servedCustomerIds: [] }.')
  }

  const state = await loadState(context)
  if (day < state.day) return savedSummary(context, day) // a retry or double click
  if (day > state.day || state.phase !== 'selling') {
    throw new GameError(409, 'shift_not_running', 'There is no running shift for this day.')
  }

  const { customers, menu } = JSON.parse(state.shift_json)
  const result = settleDay({
    customers,
    menu,
    stock: await loadStock(context),
    servedCustomerIds,
    wasted: wasted ?? {},
    elapsedSeconds: (now() - state.shift_started_at) / 1000,
  })

  try {
    await db.batch([
      // UNIQUE (user_id, day) makes a second close fail here, and then the
      // whole batch is undone. A day can never be paid twice.
      db
        .prepare(
          `INSERT INTO day_log (user_id, day, revenue, ingredient_cost, profit,
             customers_served, customers_lost, leftover_json, cash_after)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ROUND(cash + ?, 2) FROM game_state WHERE user_id = ?`,
        )
        .bind(
          userId,
          day,
          result.revenue,
          result.ingredientCost,
          result.profit,
          result.customersServed,
          result.customersLost,
          JSON.stringify(result.leftoverStock),
          result.revenue,
          userId,
        ),
      ...Object.entries(result.used).map(([ingredient, amount]) =>
        db
          .prepare(
            'UPDATE ingredient_stock SET quantity = quantity - ? WHERE user_id = ? AND ingredient = ?',
          )
          .bind(amount, userId, ingredient),
      ),
      db
        .prepare(
          `UPDATE game_state SET cash = ROUND(cash + ?, 2), day = day + 1, phase = 'restock',
             shift_json = NULL, shift_started_at = NULL
           WHERE user_id = ? AND day = ?`,
        )
        .bind(result.revenue, userId, day),
    ])
  } catch (error) {
    const latest = await loadState(context)
    if (latest.day <= day) throw error // a real failure, not a double click
  }
  return savedSummary(context, day)
}

async function savedSummary({ db, userId }, day) {
  const row = await db
    .prepare('SELECT * FROM day_log WHERE user_id = ? AND day = ?')
    .bind(userId, day)
    .first()
  if (!row) throw new GameError(404, 'day_not_found', 'That day has no summary.')
  return {
    day: row.day,
    revenue: row.revenue,
    ingredientCost: row.ingredient_cost,
    profit: row.profit,
    customersServed: row.customers_served,
    customersLost: row.customers_lost,
    leftoverStock: JSON.parse(row.leftover_json),
    cash: row.cash_after,
  }
}
