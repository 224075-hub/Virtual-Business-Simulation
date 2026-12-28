// A local D1 database in memory, for the tests and the demo only.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { getPlatformProxy } from 'wrangler'
import { planPurchase } from '../formulas.js'

export async function openTestDb() {
  const { env, dispose } = await getPlatformProxy({
    configPath: fileURLToPath(new URL('./wrangler.test.jsonc', import.meta.url)),
    persist: false,
    remoteBindings: false,
  })
  const db = env.DB
  const sql = await readFile(new URL('../schema.proposed.sql', import.meta.url), 'utf8')
  const statements = sql.replace(/--.*$/gm, '').split(';').filter((s) => s.trim())
  await db.batch(statements.map((s) => db.prepare(s)))
  return { db, close: dispose }
}

// Stand-in for Member 2's restock endpoint.
export async function buy(db, userId, ingredient, packs) {
  const row = await db
    .prepare(
      `SELECT s.*, g.cash FROM ingredient_stock s JOIN game_state g ON g.user_id = s.user_id
       WHERE s.user_id = ? AND s.ingredient = ?`,
    )
    .bind(userId, ingredient)
    .first()
  const plan = planPurchase({
    ingredient,
    packs,
    supplierPrice: row.supplier_price,
    cash: row.cash,
    quantity: row.quantity,
    avgCost: row.avg_cost,
  })
  if (!plan.ok) throw new Error(plan.error)
  await db.batch([
    db.prepare('UPDATE game_state SET cash = ? WHERE user_id = ?').bind(plan.cash, userId),
    db
      .prepare(
        'UPDATE ingredient_stock SET quantity = ?, avg_cost = ? WHERE user_id = ? AND ingredient = ?',
      )
      .bind(plan.quantity, plan.avgCost, userId, ingredient),
  ])
  return plan
}
