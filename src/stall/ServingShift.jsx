// The GAME RULES: timer, pause, stock, cooking steps, burning and serving.
// shift is the reply from POST /day/start. onEnd gets the body for POST /day/close.
import { useEffect, useRef, useState } from 'react'
import { INGREDIENTS, ITEMS, TOPPINGS } from '../../worker/game/config.js'
import { ingredientsFor } from '../../worker/game/formulas.js'
import StallScene from './StallScene'

const FRY_SECONDS = 5 // cooked after this long in the oil
const BURN_SECONDS = 20 // burnt after this long in the oil
const FRYER_SPACES = 3

const shortName = (item) => (item === 'ayam_gunting' ? 'Ayam' : 'Sosej')

// The order as single portions, for example ['sosej+chilli', 'sosej+chilli']
const portions = (order) => order.flatMap((l) => Array(l.qty).fill(`${l.item}+${l.topping}`))

// Food that was used but not given to a customer
function wastedFood(startStock, stock, servedOrders) {
  const needed = ingredientsFor(servedOrders.flat())
  const wasted = {}
  for (const name of Object.keys(startStock)) {
    const lost = startStock[name] - stock[name] - (needed[name] ?? 0)
    if (lost > 0) wasted[name] = lost
  }
  return wasted
}

export default function ServingShift({ shift, onEnd }) {
  const [time, setTime] = useState(0)
  const [paused, setPaused] = useState(false)
  const [stock, setStock] = useState(shift.stock)
  const [fryer, setFryer] = useState([]) // food in the oil
  const [board, setBoard] = useState(null) // food on the cutting board
  const [bags, setBags] = useState([]) // finished food waiting to be given
  const [served, setServed] = useState([])
  const [given, setGiven] = useState({}) // bags each customer has received
  const [message, setMessage] = useState('Click raw ayam or sosej to start frying.')
  const ended = useRef(false)

  const over = time >= shift.shiftSeconds
  const stopped = over || paused // no cooking or serving while this is true

  useEffect(() => {
    if (stopped) return
    const timer = setInterval(() => setTime((t) => t + 1), 1000)
    return () => clearInterval(timer)
  }, [stopped])

  // The shift is over: report it once
  useEffect(() => {
    if (!over || ended.current) return
    ended.current = true
    const orders = shift.customers.filter((c) => served.includes(c.id)).map((c) => c.order)
    onEnd({
      day: shift.day,
      servedCustomerIds: served,
      wasted: wastedFood(shift.stock, stock, orders),
    })
  }, [over, shift, served, stock, onEnd])

  const waiting = over ? [] : shift.customers.filter(
    (c) => time >= c.arriveAt && time < c.arriveAt + c.patience && !served.includes(c.id),
  )
  const left = shift.customers.filter(
    (c) => time >= c.arriveAt + c.patience && !served.includes(c.id),
  ).length

  // Takes the ingredients, or says what has run out
  function takeIngredients(ingredients) {
    const short = Object.keys(ingredients).find((name) => stock[name] < ingredients[name])
    if (short) {
      setMessage(`Out of ${INGREDIENTS[short].name}!`)
      return false
    }
    const next = { ...stock }
    for (const [name, amount] of Object.entries(ingredients)) next[name] -= amount
    setStock(next)
    return true
  }

  // Step 1: raw food goes into the fryer
  function fry(item) {
    if (stopped) return
    if (fryer.length >= FRYER_SPACES) return setMessage('The fryer is full!')
    if (!takeIngredients(ITEMS[item].uses)) return
    // find an empty space in the fryer
    const space = [0, 1, 2].find((n) => !fryer.some((f) => f.space === n))
    setFryer([...fryer, { space, item, doneAt: time + FRY_SECONDS, burnAt: time + BURN_SECONDS }])
    setMessage('Frying... take it out when it says READY, before it burns.')
  }

  // Step 2: cooked food goes to the cutting board
  function takeOut(food) {
    if (stopped) return
    if (time >= food.burnAt) return setMessage('This is burnt! Click the bin to throw it away.')
    if (time < food.doneAt) return setMessage('Not cooked yet!')
    if (board) return setMessage('The cutting board is busy.')
    setFryer(fryer.filter((f) => f.space !== food.space))
    setBoard({ item: food.item, cut: false, topping: null })
    setMessage('Now click the scissors to gunting it.')
  }

  // Step 3: gunting
  function cut() {
    if (stopped) return
    if (!board) return setMessage('Nothing to cut yet.')
    if (board.cut) return setMessage('Already cut. Add a topping.')
    setBoard({ ...board, cut: true })
    setMessage('Now click a topping jar.')
  }

  // Step 4: topping
  function addTopping(topping) {
    if (stopped) return
    if (!board) return setMessage('Nothing to season yet.')
    if (!board.cut) return setMessage('Gunting it first!')
    if (board.topping) return setMessage('It already has a topping.')
    if (!takeIngredients(TOPPINGS[topping].uses)) return
    setBoard({ ...board, topping })
    setMessage('Now click the paper bags to pack it with a lidi.')
  }

  // Step 5: bag and lidi
  function pack() {
    if (stopped) return
    if (!board?.topping) return setMessage('Cut it and add a topping first.')
    if (bags.length >= 3) return setMessage('Too many bags! Give one away first.')
    setBags([...bags, { item: board.item, topping: board.topping }])
    setBoard(null)
    setMessage('Packed! Drag the bag to the customer who ordered it.')
  }

  // Step 6: give ONE bag to the customer
  function give(customer, index) {
    if (stopped) return
    const bag = bags[index]
    const got = given[customer.id] ?? []
    // what this customer is still waiting for
    const need = portions(customer.order)
    for (const food of got) need.splice(need.indexOf(food), 1)

    const food = `${bag.item}+${bag.topping}`
    if (!need.includes(food)) return setMessage('This customer did not order that.')
    setGiven({ ...given, [customer.id]: [...got, food] })
    setBags(bags.filter((_, i) => i !== index))
    if (need.length === 1) {
      setServed([...served, customer.id])
      setMessage(`Thank you! Customer ${customer.id} is happy.`)
    } else {
      setMessage(`Good! Customer ${customer.id} still needs ${need.length - 1} more.`)
    }
  }

  // The bin takes burnt food first, then the cutting board, then the bags
  function throwAway() {
    if (stopped) return
    if (fryer.some((f) => time >= f.burnAt)) {
      setFryer(fryer.filter((f) => time < f.burnAt))
      return setMessage('Burnt food thrown away.')
    }
    if (board) {
      setBoard(null)
      return setMessage('Threw away the food on the cutting board.')
    }
    if (bags.length) {
      setBags([])
      return setMessage('Threw away the packed bags.')
    }
    setMessage('Nothing to throw away.')
  }

  return (
    <div>
      <div className="game-bar">
        <b>Day {shift.day}</b>
        <span>Time left: {Math.max(0, shift.shiftSeconds - time)}s</span>
        <span>Served: {served.length}</span>
        <span>Left: {left}</span>
        <button onClick={() => setPaused(!paused)} disabled={over}>{paused ? 'Resume' : 'Pause'}</button>
      </div>

      <div className="game-stage">
        <StallScene
          time={time}
          waiting={waiting}
          served={served}
          given={given}
          fryer={fryer}
          board={board}
          bags={bags}
          onFry={fry}
          onTakeOut={takeOut}
          onCut={cut}
          onTopping={addTopping}
          onPack={pack}
          onGive={give}
          onBin={throwAway}
          onRegister={() => !stopped && setMessage('You can restock after the stall closes.')}
        />
        {paused && (
          <div className="game-overlay">
            <div className="game-card">
              <h2>Paused</h2>
              <button onClick={() => setPaused(false)}>Resume</button>
            </div>
          </div>
        )}
      </div>

      <p className="game-message" role="status">{message}</p>
      <p>Stock: {Object.entries(stock).map(([k, v]) => `${INGREDIENTS[k].name} ${v}`).join(' · ')}</p>
      <p>Bags ready: {bags.map((b) => `${shortName(b.item)} (${b.topping})`).join(', ') || 'none'}</p>
    </div>
  )
}
