// Runs the real endpoints against a real (local) D1 database.
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { handleGameRequest, isGameRequest } from '../routes.js'
import { buy, openTestDb } from './testdb.js'

let db, close, clock, events
beforeAll(async () => ({ db, close } = await openTestDb()))
afterAll(() => close())

async function call(user, method, path, body) {
  const request = new Request(`http://local${path}`, { method, body: body && JSON.stringify(body) })
  const response = await handleGameRequest(request, { DB: db }, {
    userId: user,
    getMarketEvent: async (_env, _user, day) => events[day] ?? null,
    now: () => clock,
  })
  return { status: response.status, data: await response.json() }
}
const row = (sql, ...values) => db.prepare(sql).bind(...values).first()

async function stockUp(user) {
  await buy(db, user, 'ayam', 15)
  await buy(db, user, 'sosej', 8)
  for (const powder of ['cheese_powder', 'chilli_powder', 'ori_powder', 'oil']) await buy(db, user, powder, 2)
}
async function playDay(user) {
  const { data } = await call(user, 'POST', '/day/start')
  clock += 240_000
  return call(user, 'POST', '/day/close', { day: data.day, servedCustomerIds: data.customers.map((c) => c.id) })
}

beforeEach(async () => {
  clock = 1_000_000
  events = {}
  await call('a', 'POST', '/game/new')
  await call('b', 'POST', '/game/new')
})

it('leaves other routes to the rest of the Worker', async () => {
  const request = new Request('http://local/menu')
  expect(await handleGameRequest(request, { DB: db }, { userId: 'a' })).toBeNull()
})

it('knows which requests belong to the game', () => {
  const is = (method, path) => isGameRequest(new Request(`http://local${path}`, { method }))
  expect(is('GET', '/api/day/today')).toBe(true)
  expect(is('POST', '/day/close')).toBe(true)
  expect(is('POST', '/api/auth/login')).toBe(false)
  expect(is('POST', '/api/day/today')).toBe(false)
})

it('answers 404 when there is no saved game', async () => {
  expect(await call('stranger', 'GET', '/day/today')).toMatchObject({ status: 404, data: { error: 'no_game' } })
})

it('returns the agreed /day/today shape', async () => {
  expect((await call('a', 'GET', '/api/day/today')).data).toEqual({
    day: 1,
    phase: 'restock',
    cash: 150,
    supplierPrices: { ayam: 6.2, sosej: 2.1, cheese_powder: 5, chilli_powder: 3, ori_powder: 3, oil: 7 },
    stock: { ayam: 0, sosej: 0, cheese_powder: 0, chilli_powder: 0, ori_powder: 0, oil: 0 },
    event: null,
  })
})

it('plays a day and keeps cash, stock and the log in step', async () => {
  await stockUp('a')
  const before = await row("SELECT cash FROM game_state WHERE user_id = 'a'")
  const { status, data } = await playDay('a')
  expect(status).toBe(200)
  expect(data.revenue).toBeGreaterThan(0)
  expect(data.profit).toBeCloseTo(data.revenue - data.ingredientCost)
  expect(data.cash).toBeCloseTo(before.cash + data.revenue)

  const today = (await call('a', 'GET', '/day/today')).data
  expect(today).toMatchObject({ day: 2, phase: 'restock', cash: data.cash })
  const ayam = await row("SELECT quantity FROM ingredient_stock WHERE user_id = 'a' AND ingredient = 'ayam'")
  expect(ayam.quantity).toBe(data.leftoverStock.ayam)
})

it('moves prices once a day, even with refreshes at the same moment', async () => {
  await playDay('a')
  events = { 2: { day: 2, source: 'ai', headline: 'Up', category: 'ayam', priceChangePct: 30 } }
  const all = await Promise.all([1, 2, 3, 4].map(() => call('a', 'GET', '/day/today')))
  const prices = all.map((r) => r.data.supplierPrices.ayam)
  expect(new Set(prices).size).toBe(1)
  expect(prices[0]).toBeGreaterThan(7.7) // 6.20 * 0.96 * 1.30
  expect(prices[0]).toBeLessThan(8.4) // 6.20 * 1.04 * 1.30
  expect(all[0].data.event).toEqual({ headline: 'Up', category: 'ayam', priceChangePct: 30 })
})

it('returns the agreed /day/start shape with the real stock', async () => {
  await stockUp('a')
  const { data } = await call('a', 'POST', '/day/start')
  expect(Object.keys(data)).toEqual(['day', 'shiftSeconds', 'customers', 'stock'])
  expect(data).toMatchObject({ day: 1, shiftSeconds: 240 })
  expect(data.stock).toEqual({
    ayam: 30, sosej: 24, cheese_powder: 40, chilli_powder: 40, ori_powder: 40, oil: 40,
  })
})

it('takes wasted food out of the stock and the profit', async () => {
  await stockUp('a')
  await call('a', 'POST', '/day/start')
  clock += 240_000
  const { data } = await call('a', 'POST', '/day/close', {
    day: 1, servedCustomerIds: [], wasted: { ayam: 2, oil: 2 },
  })
  expect(data).toMatchObject({ revenue: 0, ingredientCost: 6.9, profit: -6.9 }) // 2*3.10 + 2*0.35
  expect(data.leftoverStock).toMatchObject({ ayam: 28, oil: 38, sosej: 24 })
})

it('gives the same customers when start is called again', async () => {
  const [one, two] = await Promise.all([call('a', 'POST', '/day/start'), call('a', 'POST', '/day/start')])
  const three = await call('a', 'POST', '/day/start')
  expect(two.data).toEqual(one.data)
  expect(three.data).toEqual(one.data)
})

it('pays a day only once, even with a double click', async () => {
  await stockUp('a')
  const { data } = await call('a', 'POST', '/day/start')
  clock += 240_000
  const body = { day: 1, servedCustomerIds: data.customers.map((c) => c.id) }
  const closes = await Promise.all([1, 2, 3].map(() => call('a', 'POST', '/day/close', body)))
  closes.push(await call('a', 'POST', '/day/close', body))
  for (const c of closes) expect(c).toEqual(closes[0])
  expect(await row("SELECT day, cash FROM game_state WHERE user_id = 'a'")).toEqual({ day: 2, cash: closes[0].data.cash })
})

it('uses the prices from the start of the shift', async () => {
  await stockUp('a')
  const { data } = await call('a', 'POST', '/day/start')
  await db.prepare("UPDATE menu_items SET price = 999 WHERE user_id = 'a'").run()
  clock += 240_000
  const closed = await call('a', 'POST', '/day/close', { day: 1, servedCustomerIds: data.customers.map((c) => c.id) })
  expect(closed.data.revenue).toBeLessThan(999)
})

it('earns nothing by closing instantly', async () => {
  await stockUp('a')
  const { data } = await call('a', 'POST', '/day/start')
  const last = data.customers.at(-1)
  const closed = await call('a', 'POST', '/day/close', { day: 1, servedCustomerIds: [last.id] })
  expect(closed.data).toMatchObject({ revenue: 0, customersServed: 0 })
})

it('refuses bad or badly timed requests', async () => {
  for (const body of [undefined, {}, { day: 1 }, { day: '1', servedCustomerIds: [] }, { day: 1, servedCustomerIds: 'all' }]) {
    expect((await call('a', 'POST', '/day/close', body)).status).toBe(400)
  }
  expect((await call('a', 'POST', '/day/close', { day: 1, servedCustomerIds: [] })).status).toBe(409)
  await db.prepare("UPDATE menu_items SET active = 0 WHERE user_id = 'a' AND kind = 'item'").run()
  expect((await call('a', 'POST', '/day/start')).data.error).toBe('empty_menu')
})

it('asks for the day overview before the shift', async () => {
  await playDay('a')
  expect((await call('a', 'POST', '/day/start')).data.error).toBe('day_not_opened')
})

it('resets one player and leaves the other alone', async () => {
  for (const user of ['a', 'b']) {
    await db
      .prepare("INSERT INTO market_events (user_id, day, headline, category, price_change_pct, source) VALUES (?, 2, 'x', 'none', 0, 'ai')")
      .bind(user)
      .run()
    await playDay(user)
    await db.prepare('UPDATE game_state SET next_event_day = 9 WHERE user_id = ?').bind(user).run()
  }
  await call('a', 'POST', '/game/new')
  const count = async (table, user) => (await row(`SELECT COUNT(*) n FROM ${table} WHERE user_id = ?`, user)).n
  const next = async (user) => (await row('SELECT day, next_event_day FROM game_state WHERE user_id = ?', user))
  expect([await count('market_events', 'a'), await count('day_log', 'a')]).toEqual([0, 0])
  expect(await next('a')).toEqual({ day: 1, next_event_day: 2 })
  expect([await count('market_events', 'b'), await count('day_log', 'b')]).toEqual([1, 1])
  expect(await next('b')).toEqual({ day: 2, next_event_day: 9 })
})
