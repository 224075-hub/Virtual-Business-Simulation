import { describe, expect, it } from 'vitest'
import { CONFIG, INGREDIENTS, ITEMS, TOPPINGS } from '../config.js'
import {
  buildCustomers,
  customerCount,
  ingredientsFor,
  nextSupplierPrice,
  orderPrice,
  planPurchase,
  priceDemand,
  settleDay,
} from '../formulas.js'

const middle = () => 0.5 // no random drift and no luck
const menu = { items: { ayam_gunting: 8, sosej: 3 }, toppings: { cheese: 1, chilli: 0.5, ori: 0 } }

// A repeatable random generator, so a failure can be reproduced.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

describe('config', () => {
  it('has popularity that adds up to 1 and recipes that use real ingredients', () => {
    for (const group of [ITEMS, TOPPINGS]) {
      const all = Object.values(group)
      expect(all.reduce((sum, x) => sum + x.popularity, 0)).toBeCloseTo(1)
      for (const x of all) for (const key of Object.keys(x.uses)) expect(INGREDIENTS).toHaveProperty(key)
    }
  })
})

describe('supplier prices', () => {
  const event = { category: 'ayam', priceChangePct: 12 }

  it('applies the event to that ingredient only', () => {
    expect(nextSupplierPrice('ayam', 6.2, event, middle)).toBe(6.94) // 6.20 * 1.12
    expect(nextSupplierPrice('sosej', 2.1, event, middle)).toBe(2.1)
    expect(nextSupplierPrice('oil', 7, { category: 'oil', priceChangePct: 10 }, middle)).toBe(7.7)
  })
  it('does nothing for news-only and unknown categories', () => {
    expect(nextSupplierPrice('ayam', 6.2, { category: 'none', priceChangePct: 0 }, middle)).toBe(6.2)
    expect(nextSupplierPrice('ayam', 6.2, { category: 'rice', priceChangePct: 30 }, middle)).toBe(6.2)
  })
  it('drifts by at most 4% from the base price', () => {
    expect(nextSupplierPrice('cheese_powder', 5, null, () => 0)).toBe(4.8)
    expect(nextSupplierPrice('cheese_powder', 5, null, () => 1)).toBe(5.2)
  })
  it('recovers towards the base price after a shock', () => {
    expect(nextSupplierPrice('cheese_powder', 6, null, middle)).toBe(5.85)
  })
  it('stays inside the limits however many events hit', () => {
    let price = 6.2
    for (let i = 0; i < 50; i++) price = nextSupplierPrice('ayam', price, { category: 'ayam', priceChangePct: 30 }, () => 1)
    expect(price).toBe(12.4)
    for (let i = 0; i < 50; i++) price = nextSupplierPrice('ayam', price, { category: 'ayam', priceChangePct: -30 }, () => 0)
    expect(price).toBe(3.1)
  })
})

describe('purchases', () => {
  const base = { ingredient: 'ayam', packs: 5, supplierPrice: 6.2, cash: 150, quantity: 0, avgCost: 0 }

  it('takes the cash and adds portions', () => {
    expect(planPurchase(base)).toEqual({ ok: true, total: 31, cash: 119, quantity: 10, avgCost: 3.1 })
  })
  it('averages the cost of old and new stock', () => {
    // 10 portions at 3.10 plus 10 portions at 4.10
    expect(planPurchase({ ...base, supplierPrice: 8.2, quantity: 10, avgCost: 3.1 }).avgCost).toBeCloseTo(3.6)
  })
  it('refuses bad purchases', () => {
    expect(planPurchase({ ...base, cash: 30.99 }).error).toBe('not_enough_cash')
    expect(planPurchase({ ...base, cash: 31 }).ok).toBe(true)
    for (const packs of [0, -5, 1.5, '3', NaN]) expect(planPurchase({ ...base, packs }).error).toBe('invalid_quantity')
    expect(planPurchase({ ...base, ingredient: 'toString' }).error).toBe('unknown_ingredient')
  })
})

describe('customers', () => {
  it('turns price into demand', () => {
    expect(priceDemand(8, 8)).toBe(1)
    expect(priceDemand(8.8, 8)).toBeCloseTo(0.85)
    expect(priceDemand(16, 8)).toBe(0)
    expect(priceDemand(0.01, 8)).toBe(CONFIG.MAX_DEMAND)
  })
  it('sends fewer customers when prices are too high', () => {
    const at = (price) => customerCount({ ...menu, items: { ayam_gunting: price, sosej: 3 } }, null, middle)
    expect(at(8)).toBe(20)
    expect(at(10)).toBeLessThan(at(8))
    expect(at(14)).toBeLessThan(at(10))
  })
  it('sends nobody when everything is far too expensive', () => {
    const silly = { items: { ayam_gunting: 100 }, toppings: { ori: 0 } }
    expect(buildCustomers(silly, null)).toEqual([])
  })
  it('supports an optional customers event', () => {
    expect(customerCount(menu, { category: 'customers', priceChangePct: -30 }, middle)).toBe(14)
  })
  it('builds a valid list every time', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const list = buildCustomers(menu, null, seeded(seed * 7919))
      expect(list.map((c) => c.id)).toEqual(list.map((_, i) => i + 1))
      let previous = 0
      for (const c of list) {
        expect(c.arriveAt).toBeGreaterThanOrEqual(previous)
        previous = c.arriveAt
        expect(c.arriveAt).toBeLessThanOrEqual(CONFIG.SHIFT_SECONDS - CONFIG.LAST_ARRIVAL_BEFORE_END)
        const extra = 5 * (c.order.reduce((sum, l) => sum + l.qty, 0) - 1)
        expect(c.patience - extra).toBeGreaterThanOrEqual(55)
        expect(c.patience - extra).toBeLessThanOrEqual(65)
        const lines = c.order.map((l) => `${l.item}+${l.topping}`)
        expect(new Set(lines).size).toBe(lines.length)
        for (const l of c.order) expect(l.qty).toBeGreaterThanOrEqual(1)
      }
    }
  })
  it('never orders something that is off the menu', () => {
    const small = { items: { sosej: 3 }, toppings: { ori: 0 } }
    const orders = buildCustomers(small, null, seeded(42)).flatMap((c) => c.order)
    expect(orders.length).toBeGreaterThan(0)
    expect(orders.every((l) => l.item === 'sosej' && l.topping === 'ori')).toBe(true)
  })
})

describe('closing the day', () => {
  const customers = [
    { id: 1, arriveAt: 5, patience: 40, order: [{ item: 'ayam_gunting', topping: 'cheese', qty: 2 }] },
    { id: 2, arriveAt: 50, patience: 40, order: [{ item: 'sosej', topping: 'ori', qty: 1 }] },
    { id: 3, arriveAt: 200, patience: 40, order: [{ item: 'ayam_gunting', topping: 'chilli', qty: 1 }] },
  ]
  const stock = {
    ayam: { quantity: 10, avgCost: 3.1 },
    sosej: { quantity: 10, avgCost: 0.7 },
    cheese_powder: { quantity: 20, avgCost: 0.25 },
    chilli_powder: { quantity: 20, avgCost: 0.15 },
    ori_powder: { quantity: 20, avgCost: 0.15 },
    oil: { quantity: 20, avgCost: 0.35 },
  }
  const settle = (extra) =>
    settleDay({ customers, menu, stock, servedCustomerIds: [1, 2], elapsedSeconds: 240, ...extra })

  it('works out one order', () => {
    expect(ingredientsFor(customers[0].order)).toEqual({ ayam: 2, oil: 2, cheese_powder: 2 })
    expect(orderPrice(customers[0].order, menu)).toBe(18)
  })
  it('works out the whole day', () => {
    const r = settle()
    expect(r.revenue).toBe(21) // 18 + 3
    expect(r.ingredientCost).toBe(8.6) // 2*3.10 + 2*0.25 + 0.70 + 0.15 + 3*0.35
    expect(r.profit).toBe(12.4)
    expect([r.customersServed, r.customersLost]).toEqual([2, 1])
    expect(r.leftoverStock).toMatchObject({ ayam: 8, sosej: 9, cheese_powder: 18, ori_powder: 19, oil: 17 })
  })
  it('ignores repeated and invented ids', () => {
    const r = settle({ servedCustomerIds: [1, 1, 1, 99, '2', null] })
    expect(r.revenue).toBe(18)
    expect(r.rejected).toEqual([99, '2', null])
  })
  it('refuses customers who had not arrived yet', () => {
    expect(settle({ servedCustomerIds: [1, 2, 3], elapsedSeconds: 60 }).rejected).toEqual([3])
  })
  it('never sells more than the stock', () => {
    const r = settle({ servedCustomerIds: [1, 3], stock: { ...stock, ayam: { quantity: 2, avgCost: 3.1 } } })
    expect(r.rejected).toEqual([3])
    expect(r.leftoverStock.ayam).toBe(0)
  })
  it('counts wasted food once, and never below zero', () => {
    const r = settle({ servedCustomerIds: [1], wasted: { ayam: 999, sosej: 1 } })
    expect(r.leftoverStock).toMatchObject({ ayam: 0, sosej: 9 })
    expect(r.revenue).toBe(18)
  })
  it('ignores nonsense in the wasted list', () => {
    for (const wasted of [{ ayam: -5 }, { ayam: 1.5 }, { ayam: '3' }, { toString: 1 }, { gold: 9 }]) {
      expect(settle({ wasted })).toEqual(settle())
    }
  })
  it('cannot fry anything without oil', () => {
    const r = settle({ stock: { ...stock, oil: { quantity: 0, avgCost: 0 } } })
    expect(r).toMatchObject({ revenue: 0, rejected: [1, 2] })
  })
  it('handles a day with nobody served', () => {
    expect(settle({ servedCustomerIds: [] })).toMatchObject({ revenue: 0, profit: 0, customersLost: 3 })
  })
})
