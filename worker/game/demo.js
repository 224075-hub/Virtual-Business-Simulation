// npm run demo (in worker/game)
// Plays 10 days through the real endpoints on a local database, with a player
// who serves about 80% of customers. Use it to check the game balance.
import { handleGameRequest } from './routes.js'
import { INGREDIENTS } from './config.js'
import { buy, openTestDb } from './tests/testdb.js'

const EVENTS = {
  2: { headline: 'Chicken feed costs jump', category: 'ayam', priceChangePct: 12 },
  4: { headline: 'Local team wins the cup', category: 'none', priceChangePct: 0 },
  6: { headline: 'Cooking oil prices climb', category: 'oil', priceChangePct: 13 },
  8: { headline: 'Sausage factory has a sale', category: 'sosej', priceChangePct: -20 },
}
const TARGET = { ayam: 26, sosej: 16, cheese_powder: 24, chilli_powder: 16, ori_powder: 12, oil: 40 }

const { db, close } = await openTestDb()
let clock = Date.now()
const call = async (method, path, body) => {
  const request = new Request(`http://local${path}`, { method, body: body && JSON.stringify(body) })
  const response = await handleGameRequest(request, { DB: db }, {
    userId: 'demo',
    getMarketEvent: async (_env, _userId, day) => EVENTS[day] ?? null,
    now: () => clock,
  })
  const data = await response.json()
  if (!response.ok) throw new Error(`${path}: ${data.message}`)
  return data
}

await call('POST', '/game/new')
let stock = {}
const table = []
for (let i = 0; i < 10; i++) {
  const today = await call('GET', '/day/today')
  if (today.event) console.log(`Day ${today.day} headline: ${today.event.headline}`)
  let { cash } = today
  for (const [ingredient, target] of Object.entries(TARGET)) {
    const missing = target - (stock[ingredient] ?? 0)
    const affordable = Math.floor(cash / today.supplierPrices[ingredient])
    const packs = Math.min(Math.ceil(missing / INGREDIENTS[ingredient].packSize), affordable)
    if (packs > 0) cash = (await buy(db, 'demo', ingredient, packs)).cash
  }
  const { customers, shiftSeconds } = await call('POST', '/day/start')
  clock += shiftSeconds * 1000
  const servedCustomerIds = customers.filter(() => Math.random() < 0.8).map((c) => c.id)
  const summary = await call('POST', '/day/close', { day: today.day, servedCustomerIds })
  stock = summary.leftoverStock
  table.push({
    day: summary.day,
    'ayam RM/pack': today.supplierPrices.ayam,
    'sosej RM/pack': today.supplierPrices.sosej,
    'oil RM/pack': today.supplierPrices.oil,
    served: summary.customersServed,
    lost: summary.customersLost,
    revenue: summary.revenue,
    cost: summary.ingredientCost,
    profit: summary.profit,
    cash: summary.cash,
  })
}
console.table(table)
await close()
