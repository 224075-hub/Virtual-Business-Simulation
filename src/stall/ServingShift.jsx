import { useEffect, useState } from 'react'

// FAKE DATA: same shape as POST /day/start. Replace with the real call later.
const FAKE_DAY = {
  day: 1,
  shiftSeconds: 90,
  customers: [
    { id: 1, arriveAt: 2, patience: 30, order: [{ item: 'ayam_gunting', topping: 'cheese', qty: 1 }] },
    { id: 2, arriveAt: 10, patience: 30, order: [{ item: 'sosej', topping: 'chilli', qty: 2 }] },
    { id: 3, arriveAt: 25, patience: 25, order: [{ item: 'ayam_gunting', topping: 'ori', qty: 1 }] },
  ],
}
// FAKE STOCK in portions. Ingredient names match worker/game/config.js
const FAKE_STOCK = { ayam: 5, sosej: 5, cheese_powder: 5, chilli_powder: 5, ori_powder: 5 }
// Which ingredient each thing uses (1 portion each, same as config.js)
const INGREDIENT = {
  ayam_gunting: 'ayam', sosej: 'sosej',
  cheese: 'cheese_powder', chilli: 'chilli_powder', ori: 'ori_powder',
}

const ITEMS = ['ayam_gunting', 'sosej']
const TOPPINGS = ['cheese', 'chilli', 'ori']

// Turns a list of order lines into one comparable string
const orderKey = (lines) =>
  lines.map((l) => `${l.item}+${l.topping}x${l.qty}`).sort().join('|')

// How much of each ingredient the tray uses
function usage(lines) {
  const used = {}
  for (const l of lines) {
    for (const name of [INGREDIENT[l.item], INGREDIENT[l.topping]]) {
      used[name] = (used[name] || 0) + l.qty
    }
  }
  return used
}

export default function ServingShift() {
  const [time, setTime] = useState(0)
  const [stock, setStock] = useState(FAKE_STOCK)
  const [item, setItem] = useState(null)
  const [tray, setTray] = useState([])
  const [served, setServed] = useState([])
  const [message, setMessage] = useState('Pick an item, then a topping.')

  const over = time >= FAKE_DAY.shiftSeconds

  useEffect(() => {
    if (over) return
    const timer = setInterval(() => setTime((t) => t + 1), 1000)
    return () => clearInterval(timer)
  }, [over])

  const waiting = over ? [] : FAKE_DAY.customers.filter(
    (c) => time >= c.arriveAt && time < c.arriveAt + c.patience && !served.includes(c.id),
  )

  function addTopping(topping) {
    if (!item) return setMessage('Pick an item first.')
    const next = tray.map((l) => ({ ...l }))
    const line = next.find((l) => l.item === item && l.topping === topping)
    if (line) line.qty += 1
    else next.push({ item, topping, qty: 1 })

    const short = Object.entries(usage(next)).find(([name, n]) => n > stock[name])
    if (short) return setMessage(`Out of ${short[0]}!`)

    setTray(next)
    setItem(null)
    setMessage('Added to tray.')
  }

  function serve(customer) {
    if (orderKey(tray) !== orderKey(customer.order)) return setMessage('Wrong order!')
    const left = { ...stock }
    for (const [name, n] of Object.entries(usage(tray))) left[name] -= n
    setStock(left)
    setServed([...served, customer.id])
    setTray([])
    setMessage(`Served customer ${customer.id}.`)
  }

  return (
    <div>
      <h2>Day {FAKE_DAY.day}</h2>
      <p>Time left: {FAKE_DAY.shiftSeconds - time}s | Served: {served.length}</p>
      <p>Stock: {Object.entries(stock).map(([k, v]) => `${k} ${v}`).join(', ')}</p>

      <div>
        {ITEMS.map((i) => (
          <button key={i} disabled={over} onClick={() => setItem(i)}>
            {item === i ? `[${i}]` : i}
          </button>
        ))}
      </div>
      <div>
        {TOPPINGS.map((t) => (
          <button key={t} disabled={over} onClick={() => addTopping(t)}>{t}</button>
        ))}
      </div>

      <p>Tray: {tray.map((l) => `${l.qty} ${l.item} (${l.topping})`).join(', ') || 'empty'}</p>
      <button onClick={() => setTray([])}>Clear tray</button>
      <p>{message}</p>

      {waiting.map((c) => (
        <div key={c.id}>
          Customer {c.id} wants {c.order.map((l) => `${l.qty} ${l.item} (${l.topping})`).join(', ')}{' '}
          <progress max={c.patience} value={c.arriveAt + c.patience - time} />{' '}
          <button onClick={() => serve(c)}>Serve</button>
        </div>
      ))}

      {over && <p>Shift over. Send to /day/close: {JSON.stringify({ day: FAKE_DAY.day, servedCustomerIds: served })}</p>}
    </div>
  )
}
