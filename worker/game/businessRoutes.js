// ============================================================
// CHICK & CO.
// Member 2: Database, Menu CRUD, Inventory, Restock & History
// ============================================================

import { INGREDIENTS, ITEMS, TOPPINGS } from './config.js'

// ============================================================
// ERROR HANDLING
// ============================================================

class BusinessError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

const fail = (status, code, message) => {
  throw new BusinessError(status, code, message)
}

const money = n => Math.round((n + Number.EPSILON) * 100) / 100

const changed = result => Number(result.meta?.changes ?? 0)

// ============================================================
// VALIDATION
// ============================================================

const recipe = (kind, code) => {
  const recipes =
    kind === 'item'
      ? ITEMS
      : kind === 'topping'
        ? TOPPINGS
        : null

  return recipes &&
    typeof code === 'string' &&
    Object.hasOwn(recipes, code)
    ? recipes[code]
    : null
}

function priceValue(value) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1000 ||
    Math.abs(value - money(value)) > 1e-7
  ) {
    fail(
      400,
      'invalid_price',
      'Enter a price from RM0 to RM1000, with up to two decimal places.'
    )
  }

  return money(value)
}

async function readBody(request) {
  const body = await request.json().catch(() => null)

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fail(400, 'invalid_body', 'Send a JSON object.')
  }

  return body
}

// ============================================================
// GAME STATE
// ============================================================

async function getState(db, userId) {
  const state = await db
    .prepare('SELECT * FROM game_state WHERE user_id = ?')
    .bind(userId)
    .first()

  if (!state) {
    fail(404, 'no_game', 'Start a new game first.')
  }

  return state
}

function requireRestock(state) {
  if (state.phase !== 'restock') {
    fail(
      409,
      'shift_running',
      'Menu and restock are locked during the selling shift.'
    )
  }
}

// ============================================================
// GET MENU
// GET /menu
// ============================================================

async function menu(db, userId) {
  const { results } = await db
    .prepare(`
      SELECT id, code, kind, name, price, active
      FROM menu_items
      WHERE user_id = ?
      ORDER BY kind, id
    `)
    .bind(userId)
    .all()

  return results
}

// ============================================================
// GET INVENTORY
// GET /inventory
// ============================================================

async function inventory(db, userId) {
  const state = await getState(db, userId)

  const { results } = await db
    .prepare(`
      SELECT ingredient, quantity, avg_cost, supplier_price
      FROM ingredient_stock
      WHERE user_id = ?
      ORDER BY ingredient
    `)
    .bind(userId)
    .all()

  return {
    day: state.day,
    phase: state.phase,
    cash: state.cash,

    ingredients: results
      .filter(r => Object.hasOwn(INGREDIENTS, r.ingredient))
      .map(r => ({
        ingredient: r.ingredient,
        name: INGREDIENTS[r.ingredient].name,
        quantity: r.quantity,
        avgCost: r.avg_cost,
        supplierPrice: r.supplier_price,
        packSize: INGREDIENTS[r.ingredient].packSize,
      })),
  }
}

// Database-level guard against changes during selling.

const restockGuard = `
  EXISTS (
    SELECT 1
    FROM game_state
    WHERE user_id = ?
      AND phase = 'restock'
      AND day = ?
  )
`

// ============================================================
// CREATE MENU ITEM
// POST /menu
// ============================================================

async function addMenu(db, userId, request) {
  const body = await readBody(request)
  const state = await getState(db, userId)

  requireRestock(state)

  const item = recipe(body.kind, body.code)

  if (!item) {
    fail(
      400,
      'unknown_recipe',
      'Choose a supported food item or topping.'
    )
  }

  const price = priceValue(body.price)

  // Discontinued items can be reactivated.
  // Duplicate active items are rejected.

  const result = await db
    .prepare(`
      INSERT INTO menu_items (
        user_id,
        kind,
        code,
        name,
        price,
        active
      )

      SELECT ?, ?, ?, ?, ?, 1

      WHERE ${restockGuard}

      ON CONFLICT (user_id, kind, code)

      DO UPDATE SET
        name = excluded.name,
        price = excluded.price,
        active = 1

      WHERE menu_items.active = 0
    `)
    .bind(
      userId,
      body.kind,
      body.code,
      item.name,
      price,
      userId,
      state.day
    )
    .run()

  if (!changed(result)) {
    fail(
      409,
      'menu_conflict',
      'Already active or the game phase changed. Refresh and try again.'
    )
  }

  return menu(db, userId)
}

// ============================================================
// UPDATE / DISCONTINUE MENU ITEM
// PUT /menu/:id
// DELETE /menu/:id
// ============================================================

async function changeMenu(db, userId, request, id, remove) {
  const state = await getState(db, userId)

  requireRestock(state)

  const body = remove ? null : await readBody(request)

  const result = remove

    // DELETE: Soft delete / discontinue.

    ? await db
        .prepare(`
          UPDATE menu_items
          SET active = 0
          WHERE user_id = ?
            AND id = ?
            AND active = 1
            AND ${restockGuard}
        `)
        .bind(
          userId,
          id,
          userId,
          state.day
        )
        .run()

    // PUT: Update selling price.

    : await db
        .prepare(`
          UPDATE menu_items
          SET price = ?
          WHERE user_id = ?
            AND id = ?
            AND active = 1
            AND ${restockGuard}
        `)
        .bind(
          priceValue(body.price),
          userId,
          id,
          userId,
          state.day
        )
        .run()

  if (!changed(result)) {
    fail(
      404,
      'menu_not_found',
      'Active menu item not found or the shift has changed.'
    )
  }

  return menu(db, userId)
}

// ============================================================
// RESTOCK INGREDIENTS
// POST /restock
// ============================================================

async function purchase(db, userId, request) {
  const body = await readBody(request)
  const state = await getState(db, userId)

  requireRestock(state)

  // Prevent purchasing with an outdated day or supplier price.

  if (
    body.day !== state.day ||
    state.prices_day !== state.day
  ) {
    fail(
      409,
      'day_changed',
      'Open today’s overview and refresh the supplier prices.'
    )
  }

  if (
    !Array.isArray(body.purchases) ||
    body.purchases.length === 0 ||
    body.purchases.length > Object.keys(INGREDIENTS).length
  ) {
    fail(
      400,
      'invalid_purchase',
      'Select at least one ingredient.'
    )
  }

  const current = await inventory(db, userId)

  const stock = new Map(
    current.ingredients.map(i => [i.ingredient, i])
  )

  const seen = new Set()

  // Validate all selected ingredients.

  const lines = body.purchases.map(line => {
    if (
      !line ||
      typeof line.ingredient !== 'string' ||
      !Object.hasOwn(INGREDIENTS, line.ingredient) ||
      seen.has(line.ingredient) ||
      !Number.isSafeInteger(line.packs) ||
      line.packs < 1 ||
      line.packs > 100
    ) {
      fail(
        400,
        'invalid_purchase',
        'Use unique ingredients and 1–100 whole packs each.'
      )
    }

    seen.add(line.ingredient)

    const item = stock.get(line.ingredient)

    if (!item) {
      fail(
        409,
        'missing_stock',
        'Ingredient stock is not initialized.'
      )
    }

    if (
      typeof line.expectedPrice !== 'number' ||
      Math.abs(line.expectedPrice - item.supplierPrice) > 1e-7
    ) {
      fail(
        409,
        'price_changed',
        'Supplier prices changed. Refresh and confirm again.'
      )
    }

    return {
      ...item,
      packs: line.packs,
      portions: line.packs * item.packSize,
      total: money(line.packs * item.supplierPrice),
    }
  })

  // Calculate purchase total on the Worker.

  const total = money(
    lines.reduce((sum, line) => sum + line.total, 0)
  )

  // Check available cash.

  if (total > current.cash) {
    fail(
      409,
      'insufficient_cash',
      'Not enough cash for this purchase.'
    )
  }

  // ==========================================================
  // ATOMIC DATABASE PURCHASE
  // ==========================================================
  // All cash, purchase records and stock updates are executed
  // together using D1 batch.
  //
  // If cash, day, phase or supplier prices change before the
  // purchase is completed, the cash >= 0 database constraint
  // causes the entire batch to roll back.
  // ==========================================================

  const predicates = lines
    .map(() => `
      EXISTS (
        SELECT 1
        FROM ingredient_stock
        WHERE user_id = ?
          AND ingredient = ?
          AND supplier_price = ?
      )
    `)
    .join(' AND ')

  const binds = lines.flatMap(line => [
    userId,
    line.ingredient,
    line.supplierPrice,
  ])

  // Deduct cash safely.

  const guard = db
    .prepare(`
      UPDATE game_state

      SET cash = CASE

        WHEN phase = 'restock'
          AND day = ?
          AND prices_day = day
          AND cash >= ?
          AND ${predicates}

        THEN ROUND(cash - ?, 2)

        ELSE -1

      END

      WHERE user_id = ?
    `)
    .bind(
      state.day,
      total,
      ...binds,
      total,
      userId
    )

  const statements = [guard]

  // Record purchases and update ingredient quantities.

  for (const line of lines) {
    statements.push(

      // Save purchase record.

      db
        .prepare(`
          INSERT INTO purchases (
            user_id,
            day,
            ingredient,
            packs,
            total
          )

          SELECT ?, ?, ?, ?, ?

          FROM game_state

          WHERE user_id = ?
            AND day = ?
            AND phase = 'restock'
        `)
        .bind(
          userId,
          state.day,
          line.ingredient,
          line.packs,
          line.total,
          userId,
          state.day
        ),

      // Update available stock and weighted average cost.

      db
        .prepare(`
          UPDATE ingredient_stock

          SET avg_cost =
            (quantity * avg_cost + ?) / (quantity + ?),

            quantity = quantity + ?

          WHERE user_id = ?
            AND ingredient = ?
            AND ${restockGuard}
        `)
        .bind(
          line.total,
          line.portions,
          line.portions,
          userId,
          line.ingredient,
          userId,
          state.day
        )
    )
  }

  let results

  try {
    results = await db.batch(statements)
  } catch (error) {
    if (
      /CHECK constraint failed|SQLITE_CONSTRAINT_CHECK/i.test(
        String(error)
      )
    ) {
      fail(
        409,
        'purchase_conflict',
        'Cash, prices or game phase changed. Refresh and try again.'
      )
    }

    throw error
  }

  if (!changed(results[0])) {
    fail(
      409,
      'game_changed',
      'Game changed. Refresh and try again.'
    )
  }

  // Return updated inventory and remaining cash.

  return {
    ...await inventory(db, userId),
    purchaseTotal: total,
  }
}

// ============================================================
// BUSINESS HISTORY
// GET /history
// ============================================================

async function history(db, userId) {
  const { results } = await db
    .prepare(`
      SELECT
        day,
        revenue,
        ingredient_cost,
        profit,
        customers_served,
        customers_lost,
        leftover_json,
        cash_after

      FROM day_log

      WHERE user_id = ?

      ORDER BY day DESC
    `)
    .bind(userId)
    .all()

  return results.map(row => ({
    day: row.day,
    revenue: row.revenue,
    ingredientCost: row.ingredient_cost,
    profit: row.profit,
    customersServed: row.customers_served,
    customersLost: row.customers_lost,
    leftoverStock: JSON.parse(row.leftover_json),
    cash: row.cash_after,
  }))
}

// ============================================================
// CHECK BUSINESS ROUTES
// ============================================================

export function isBusinessRequest(request) {
  const path = new URL(request.url)
    .pathname
    .replace(/^\/api(?=\/)/, '')

  return (
    [
      '/menu',
      '/inventory',
      '/restock',
      '/history',
    ].includes(path) ||

    /^\/menu\/\d+$/.test(path)
  )
}

// ============================================================
// MAIN BUSINESS REQUEST HANDLER
// ============================================================
// userId must come from Auni's authenticated requireUser helper.
// Never obtain userId directly from the request body.
// ============================================================

export async function handleBusinessRequest(
  request,
  env,
  { userId } = {}
) {
  if (!isBusinessRequest(request)) {
    return null
  }

  try {

    // Authentication check.

    if (
      typeof userId !== 'string' ||
      !userId.trim()
    ) {
      fail(
        401,
        'unauthorized',
        'Please log in.'
      )
    }

    const db = env.DB

    const path = new URL(request.url)
      .pathname
      .replace(/^\/api(?=\/)/, '')

    const method = request.method

    let data

    // GET /menu

    if (path === '/menu' && method === 'GET') {
      await getState(db, userId)

      data = await menu(db, userId)
    }

    // POST /menu

    else if (path === '/menu' && method === 'POST') {
      data = await addMenu(
        db,
        userId,
        request
      )
    }

    // PUT /menu/:id
    // DELETE /menu/:id

    else if (
      /^\/menu\/\d+$/.test(path) &&
      ['PUT', 'DELETE'].includes(method)
    ) {
      const id = Number(
        path.split('/').at(-1)
      )

      if (
        !Number.isSafeInteger(id) ||
        id < 1
      ) {
        fail(
          400,
          'invalid_id',
          'Invalid menu ID.'
        )
      }

      data = await changeMenu(
        db,
        userId,
        request,
        id,
        method === 'DELETE'
      )
    }

    // GET /inventory

    else if (
      path === '/inventory' &&
      method === 'GET'
    ) {
      data = await inventory(
        db,
        userId
      )
    }

    // POST /restock

    else if (
      path === '/restock' &&
      method === 'POST'
    ) {
      data = await purchase(
        db,
        userId,
        request
      )
    }

    // GET /history

    else if (
      path === '/history' &&
      method === 'GET'
    ) {
      data = await history(
        db,
        userId
      )
    }

    // Unsupported request method.

    else {
      fail(
        405,
        'method_not_allowed',
        'Method not allowed.'
      )
    }

    return Response.json(data, {
      headers: {
        'Cache-Control': 'no-store',
      },
    })

  } catch (error) {

    if (error instanceof BusinessError) {
      return Response.json(
        {
          error: error.code,
          message: error.message,
        },
        {
          status: error.status,
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      )
    }

    // Unexpected database errors are handled by the main Worker.
    // Do not expose internal SQL errors to the player.

    throw error
  }
}