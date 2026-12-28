// The GAME RULES: timer, stock, cooking steps and serving.
import { useEffect, useState } from 'react'
import StallScene from './StallScene'

const FRY_SECONDS = 5
const FRYER_SPACES = 3

// FAKE DATA: same shape as POST /day/start. Replace with the real call later.
const FAKE_DAY = {
  day: 1,
  shiftSeconds: 180,
  customers: [
    { id: 1, arriveAt: 2, patience: 50, order: [{ item: 'ayam_gunting', topping: 'cheese', qty: 1 }] },
    { id: 2, arriveAt: 15, patience: 60, order: [{ item: 'sosej', topping: 'chilli', qty: 2 }] },
    { id: 3, arriveAt: 45, patience: 55, order: [{ item: 'ayam_gunting', topping: 'ori', qty: 1 }] },
    { id: 4, arriveAt: 70, patience: 60, order: [{ item: 'ayam_gunting', topping: 'chilli', qty: 1 }, { item: 'sosej', topping: 'cheese', qty: 1 }] },
  ],
}
// FAKE STOCK in portions. Ingredient names match worker/game/config.js
const FAKE_STOCK = { ayam: 8, sosej: 8, cheese_powder: 8, chilli_powder: 8, ori_powder: 8 }
const INGREDIENT = {
  ayam_gunting: 'ayam', sosej: 'sosej',
  cheese: 'cheese_powder', chilli: 'chilli_powder', ori: 'ori_powder',
}
const NAMES = { ayam: 'Chicken', sosej: 'Sausage', cheese_powder: 'Cheese', chilli_powder: 'Chilli', ori_powder: 'Ori' }
const shortName = (item) => (item === 'ayam_gunting' ? 'Ayam' : 'Sosej')

// Do the bags match what the customer ordered?
function matches(bags, order) {
  const wanted = order.flatMap((l) => Array(l.qty).fill(`${l.item}+${l.topping}`)).sort().join()
  const made = bags.map((b) => `${b.item}+${b.topping}`).sort().join()
  return wanted === made
}

export default function ServingShift() {
  const [time, setTime] = useState(0)
  const [stock, setStock] = useState(FAKE_STOCK)
  const [fryer, setFryer] = useState([]) // food in the oil
  const [board, setBoard] = useState(null) // food on the cutting board
  const [bags, setBags] = useState([]) // finished food waiting to be given
  const [served, setServed] = useState([])
  const [message, setMessage] = useState('Click raw ayam or sosej to start frying.')

  const over = time >= FAKE_DAY.shiftSeconds

  useEffect(() => {
    if (over) return
    const timer = setInterval(() => setTime((t) => t + 1), 1000)
    return () => clearInterval(timer)
  }, [over])

  const waiting = over ? [] : FAKE_DAY.customers.filter(
    (c) => time >= c.arriveAt && time < c.arriveAt + c.patience && !served.includes(c.id),
  )

  const use = (name) => setStock((s) => ({ ...s, [name]: s[name] - 1 }))

  // Step 1: raw food goes into the fryer
  function fry(item) {
    if (over) return
    if (fryer.length >= FRYER_SPACES) return setMessage('The fryer is full!')
    if (stock[INGREDIENT[item]] < 1) return setMessage(`Out of ${NAMES[INGREDIENT[item]]}!`)
    use(INGREDIENT[item])
    // find an empty space in the fryer
    const space = [0, 1, 2].find((n) => !fryer.some((f) => f.space === n))
    setFryer([...fryer, { space, item, doneAt: time + FRY_SECONDS }])
    setMessage('Frying... wait until it says READY.')
  }

  // Step 2: cooked food goes to the cutting board
  function takeOut(food) {
    if (over) return
    if (time < food.doneAt) return setMessage('Not cooked yet!')
    if (board) return setMessage('The cutting board is busy.')
    setFryer(fryer.filter((f) => f.space !== food.space))
    setBoard({ item: food.item, cut: false, topping: null })
    setMessage('Now click the scissors to gunting it.')
  }

  // Step 3: gunting
  function cut() {
    if (over || !board) return setMessage('Nothing to cut yet.')
    if (board.cut) return setMessage('Already cut. Add a topping.')
    setBoard({ ...board, cut: true })
    setMessage('Now click a topping jar.')
  }

  // Step 4: topping
  function addTopping(topping) {
    if (over || !board) return setMessage('Nothing to season yet.')
    if (!board.cut) return setMessage('Gunting it first!')
    if (board.topping) return setMessage('It already has a topping.')
    const name = INGREDIENT[topping]
    if (stock[name] < 1) return setMessage(`Out of ${NAMES[name]}!`)
    use(name)
    setBoard({ ...board, topping })
    setMessage('Now click the paper bags to pack it with a lidi.')
  }

  // Step 5: bag and lidi
  function pack() {
    if (over || !board?.topping) return setMessage('Cut it and add a topping first.')
    setBags([...bags, { item: board.item, topping: board.topping }])
    setBoard(null)
    setMessage('Packed! Click the customer who ordered it.')
  }

  // Step 6: give it to the customer
  function give(customer) {
    if (over) return
    if (!matches(bags, customer.order)) return setMessage('That is not what this customer ordered.')
    setServed([...served, customer.id])
    setBags([])
    setMessage(`Thank you! Customer ${customer.id} is happy.`)
  }

  function throwAway() {
    setBoard(null)
    setBags([])
    setMessage('Thrown away.')
  }

  return (
    <div>
      <h2>Day {FAKE_DAY.day}</h2>
      <p>Time left: {FAKE_DAY.shiftSeconds - time}s | Served: {served.length}</p>
      <p>Stock: {Object.entries(stock).map(([k, v]) => `${NAMES[k]} ${v}`).join(' · ')}</p>

      <StallScene
        time={time}
        waiting={waiting}
        fryer={fryer}
        board={board}
        bags={bags}
        onFry={fry}
        onTakeOut={takeOut}
        onCut={cut}
        onTopping={addTopping}
        onPack={pack}
        onGive={give}
      />

      <p><b>{message}</b></p>
      <p>Bags ready: {bags.map((b) => `${shortName(b.item)} (${b.topping})`).join(', ') || 'none'}</p>
      <button onClick={throwAway}>Throw away</button>

      {over && <p>Shift over. Send to /day/close: {JSON.stringify({ day: FAKE_DAY.day, servedCustomerIds: served })}</p>}
    </div>
  )
}