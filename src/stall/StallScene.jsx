// The 3D stall. It only SHOWS things and reports clicks.
// All the game rules stay in ServingShift.jsx.
import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { Box, Label, Clickable, Ghost } from './parts'
import Scenery from './Scenery'
import Food from './Food'
import Arrow from './Arrow'
import Customer, { slotX } from './Customer'
import { Hands, Head, ACTION_MS } from './Hands'

const TOP = 1.06 // height of the counter top

function Counter() {
  return (
    <>
      <Box position={[0, 0.5, 0]} size={[11.4, 1, 1.5]} color="#c0392b" />
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} position={[-5.28 + i * 0.96, 0.5, 0.76]} size={[0.45, 1, 0.02]} color="#e74c3c" />
      ))}
      <Box position={[0, 1.02, 0]} size={[11.6, 0.08, 1.7]} color="#dfe6e9" />
    </>
  )
}

function RawTray({ item, x, onFry }) {
  return (
    <Clickable position={[x, TOP, 0.15]} onClick={() => onFry(item)}>
      <Box position={[0, 0.04, 0]} size={[0.8, 0.08, 0.9]} color="#95a5a6" />
      <group position={[0, 0.08, -0.2]}><Food item={item} /></group>
      <group position={[0, 0.08, 0.2]}><Food item={item} /></group>
      <Label position={[0, 0.55, 0]} text={item === 'ayam_gunting' ? '1. Raw ayam' : '1. Raw sosej'} />
    </Clickable>
  )
}

// Oil bubbles that move up and down
function Bubbles() {
  const group = useRef()
  useFrame(({ clock }) => {
    group.current?.children.forEach((b, i) => {
      b.position.y = 0.2 + Math.abs(Math.sin(clock.elapsedTime * 4 + i)) * 0.07
    })
  })
  return (
    <group ref={group}>
      {[-0.15, 0, 0.15].map((x) => (
        <mesh key={x} position={[x, 0.2, 0.18]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#ffe08a" />
        </mesh>
      ))}
    </group>
  )
}

function Fryer({ fryer, time, onTakeOut }) {
  return (
    <group position={[-1.75, TOP, 0]}>
      <Box position={[0, 0.08, 0]} size={[2, 0.16, 1.1]} color="#636e72" />
      <Box position={[0, 0.17, 0]} size={[1.85, 0.04, 0.95]} color="#e1a32a" />
      <Label position={[0, 0.16, 0.66]} text="2. Fryer" />
      {fryer.map((f) => {
        const ready = time >= f.doneAt
        const burnt = time >= f.burnAt
        const soon = ready && !burnt && f.burnAt - time <= 5
        const color = burnt ? '#c0392b' : soon ? '#d35400' : ready ? '#27ae60' : '#2d3436'
        const text = burnt ? 'BURNT' : soon ? `BURNS IN ${f.burnAt - time}s` : ready ? 'READY' : `${f.doneAt - time}s`
        return (
          <Clickable key={f.space} position={[(f.space - 1) * 0.62, 0, 0]} onClick={() => onTakeOut(f)}>
            <group position={[0, 0.18, 0]}><Food item={f.item} cooked={ready} burnt={burnt} /></group>
            {!ready && <Bubbles />}
            <Html position={[0, 0.6, 0]} center>
              <div onClick={() => onTakeOut(f)} style={{ background: color, color: 'white', padding: '3px 7px', borderRadius: 6, fontSize: 11, fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {text}
              </div>
            </Html>
          </Clickable>
        )
      })}
    </group>
  )
}

function CuttingBoard({ board, onCut }) {
  return (
    <>
      <Box position={[0.05, TOP + 0.04, 0.05]} size={[1.1, 0.08, 1]} color="#c8955c" />
      {board && (
        <group position={[0.05, TOP + 0.08, 0.05]}>
          <Food item={board.item} cooked cut={board.cut} topping={board.topping} />
        </group>
      )}
      {/* scissors */}
      <Clickable position={[0.85, TOP, 0.2]} onClick={onCut}>
        {[-1, 1].map((side) => (
          <group key={side} rotation={[0, side * 0.35, 0]}>
            <Box position={[0, 0.05, -0.18]} size={[0.06, 0.05, 0.45]} color="#ecf0f1" />
            <mesh position={[0, 0.05, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.1, 0.035, 8, 20]} />
              <meshStandardMaterial color="#e84393" />
            </mesh>
          </group>
        ))}
        {/* invisible box, so the scissors are easy to click */}
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[0.55, 0.45, 0.9]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <Label position={[0, 0.45, 0]} text="3. Gunting" />
      </Clickable>
    </>
  )
}

const JARS = [
  { id: 'cheese', name: 'Cheese', color: '#f5b400', x: 1.55 },
  { id: 'chilli', name: 'Chilli', color: '#d62d20', x: 2.15 },
  { id: 'ori', name: 'Ori', color: '#e9d9a8', x: 2.75 },
]

function Jar({ jar, onTopping }) {
  return (
    <Clickable position={[jar.x, TOP, 0]} onClick={() => onTopping(jar.id)}>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.48, 20]} />
        <meshStandardMaterial color={jar.color} />
      </mesh>
      <Box position={[0, 0.52, 0]} size={[0.32, 0.08, 0.32]} color="#333333" />
      <Label position={[0, 0.8, 0]} text={`4. ${jar.name}`} />
    </Clickable>
  )
}

// A paper bag with a lidi stick poking out
function Bag({ position }) {
  return (
    <group position={position}>
      <Box position={[0, 0.2, 0]} size={[0.28, 0.4, 0.18]} color="#c9a36b" />
      <mesh position={[0.05, 0.5, 0]} rotation={[0, 0, -0.3]}>
        <cylinderGeometry args={[0.015, 0.015, 0.45, 6]} />
        <meshStandardMaterial color="#f5deb3" />
      </mesh>
    </group>
  )
}

function BagStation({ onPack }) {
  return (
    <Clickable position={[3.55, TOP, 0.2]} onClick={onPack}>
      {[0, 1, 2].map((i) => (
        <Box key={i} position={[0, 0.03 + i * 0.05, 0]} size={[0.5, 0.04, 0.6]} color={i % 2 ? '#b78f57' : '#d4ad72'} />
      ))}
      <Label position={[0, 0.5, 0]} text="5. Bag + lidi" />
    </Clickable>
  )
}

// The cash register. Click it before opening to buy ingredients.
function Register({ onRegister }) {
  return (
    <Clickable position={[0.4, TOP, -0.62]} onClick={onRegister}>
      <Box position={[0, 0.12, 0]} size={[0.9, 0.24, 0.5]} color="#2d3436" />
      <mesh position={[0, 0.42, -0.1]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[0.7, 0.4, 0.08]} />
        <meshStandardMaterial color="#636e72" />
      </mesh>
      <mesh position={[0, 0.43, -0.05]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[0.58, 0.28, 0.04]} />
        <meshStandardMaterial color="#55efc4" emissive="#00b894" emissiveIntensity={0.5} />
      </mesh>
      <Label position={[0, 0.85, 0]} text="Register: restock" />
    </Clickable>
  )
}

// The bin, on the floor in front of the counter
function Bin({ onBin }) {
  return (
    <Clickable position={[3.6, 0.45, 1.45]} onClick={onBin}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.4, 0.3, 0.8, 20]} />
        <meshStandardMaterial color="#2e8b57" />
      </mesh>
      <mesh position={[0, 0.71, 0]}>
        <cylinderGeometry args={[0.33, 0.33, 0.03, 20]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      <Label position={[0, 1.02, 0]} text="Bin" />
    </Clickable>
  )
}

const bagX = (i) => 4.25 + i * 0.6
const BAG_COLORS = { cheese: '#f5b400', chilli: '#d62d20', ori: '#b9a46a' }

// What is inside the bag, written above it
function BagName({ bag, height }) {
  return (
    <Html position={[0, height, 0]} center style={{ pointerEvents: 'none' }}>
      <div style={{ background: 'white', color: 'black', border: `3px solid ${BAG_COLORS[bag.topping]}`, borderRadius: 6, padding: '1px 5px', fontSize: 11, textAlign: 'center', whiteSpace: 'nowrap' }}>
        <b>{bag.item === 'ayam_gunting' ? 'Ayam' : 'Sosej'}</b>
        <br />
        {bag.topping}
      </div>
    </Html>
  )
}

// The finished bags. Press on ONE and drag it to a customer.
function Bags({ bags, dragging, drag, pointer, onStart }) {
  const held = useRef()
  useFrame(({ camera }) => {
    if (dragging === null) { drag.current = null; return }
    // find the spot under the mouse, on an upright surface above the counter
    const ray = new THREE.Raycaster()
    ray.setFromCamera(pointer.current, camera)
    const spot = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3())
    if (spot) {
      drag.current = spot
      held.current?.position.copy(spot)
    }
  })

  return bags.map((bag, i) => {
    if (i === dragging) {
      return (
        <group key="held" ref={held} position={[bagX(i), TOP, 0.3]}>
          <Ghost><Bag position={[0, -0.2, 0]} /></Ghost>
          <BagName bag={bag} height={0.55} />
        </group>
      )
    }
    return (
      <group
        key={i}
        position={[bagX(i), TOP, 0.3]}
        onPointerDown={(e) => { e.stopPropagation(); onStart(i) }}
        onPointerOver={() => (document.body.style.cursor = 'grab')}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        <Bag position={[0, 0, 0]} />
        {/* invisible box, so the bag is easy to grab */}
        <mesh position={[0, 0.35, 0]}>
          <boxGeometry args={[0.55, 0.8, 0.6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <BagName bag={bag} height={i % 2 ? 1.2 : 0.75} />
      </group>
    )
  })
}

const RAW_X = { ayam_gunting: -4.3, sosej: -3.35 }
const key = (f) => `${f.item}+${f.topping}`

// Works out where the green arrows should point
function nextSteps({ time, waiting, given, fryer, board, bags }) {
  const stillNeeds = (c) => {
    const left = c.order.flatMap((l) => Array(l.qty).fill(key(l)))
    for (const food of given[c.id] ?? []) left.splice(left.indexOf(food), 1)
    return left
  }
  // a bag that someone is waiting for
  for (let i = 0; i < bags.length; i++) {
    const match = waiting.find((c) => stillNeeds(c).includes(key(bags[i])))
    if (match) return [[bagX(i), TOP + (i % 2 ? 1.6 : 1.15), 0.3], [slotX(match), 3.15, -1.8]]
  }

  if (fryer.some((f) => time >= f.burnAt)) return [[3.6, 1.75, 1.45]] // bin
  if (!waiting[0]) return []
  const needed = stillNeeds(waiting[0]).map((food) => {
    const [item, topping] = food.split('+')
    return { item, topping }
  })
  if (board) {
    if (!board.cut) return [[0.85, TOP + 0.7, 0.2]]
    if (!board.topping) {
      const want = needed.find((n) => n.item === board.item) ?? needed[0]
      const jar = JARS.find((j) => j.id === want?.topping)
      return jar ? [[jar.x, TOP + 1.1, 0]] : []
    }
    return [[3.55, TOP + 0.75, 0.2]]
  }
  const ready = fryer.find((f) => time >= f.doneAt)
  if (ready) return [[-1.75 + (ready.space - 1) * 0.62, TOP + 0.95, 0]]
  for (const f of fryer) {
    const i = needed.findIndex((n) => n.item === f.item)
    if (i >= 0) needed.splice(i, 1)
  }
  if (needed.length) return [[RAW_X[needed[0].item], TOP + 0.85, 0.15]]
  return fryer.length ? [[-1.75, TOP + 0.95, 0]] : []
}

export default function StallScene(props) {
  // The defaults let Game.jsx show the stall before it opens
  const {
    time = 0, waiting = [], served = [], given = {}, fryer = [], board = null, bags = [],
    onFry = () => {}, onTakeOut = () => {}, onCut = () => {}, onTopping = () => {},
    onPack = () => {}, onGive = () => {}, onBin = () => {}, onRegister = () => {},
  } = props
  // Draw things after the 3D view is ready, or a label can go missing
  const [ready, setReady] = useState(false)
  const [action, setAction] = useState(null) // what your hands are doing
  const [dragging, setDragging] = useState(null) // which bag is being dragged
  const camera = useRef(null)
  const [shown, setShown] = useState([]) // customers on screen, including ones leaving
  const drag = useRef(null)
  const pointer = useRef(new THREE.Vector2())
  const box = useRef()

  useEffect(() => {
    setShown((old) => {
      const added = waiting.filter((c) => !old.some((o) => o.id === c.id))
      return added.length ? [...old, ...added] : old
    })
  }, [waiting])

  // follow the mouse
  useEffect(() => {
    const move = (e) => {
      const r = box.current.getBoundingClientRect()
      pointer.current.set(
        THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
        THREE.MathUtils.clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1),
      )
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  // Letting go of a bag: was the mouse anywhere over a customer's body or bubble?
  useEffect(() => {
    const up = (e) => {
      if (dragging === null) return
      setDragging(null)
      const r = box.current.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      // where a 3D point appears on the screen
      const onScreen = (px, py) => {
        const v = new THREE.Vector3(px, py, -1.8).project(camera.current)
        return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height }
      }
      const target = waiting.find((c) => {
        const topLeft = onScreen(slotX(c) - 0.56, 3.6)
        const bottomRight = onScreen(slotX(c) + 0.56, 0.2)
        return x >= topLeft.x && x <= bottomRight.x && y >= topLeft.y && y <= bottomRight.y
      })
      if (target) onGive(target, dragging)
    }
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  })

  useEffect(() => {
    if (!action) return
    const timer = setTimeout(() => setAction(null), ACTION_MS)
    return () => clearTimeout(timer)
  }, [action])

  const move = (details) => setAction({ ...details, start: performance.now() })
  const boardSpot = [0.05, TOP + 0.55, 0.45]

  function fry(item) {
    move({ hand: 'left', holding: 'food', item, from: [RAW_X[item], TOP + 0.45, 0.5], to: [-1.75, TOP + 0.6, 0.45] })
    onFry(item)
  }
  function takeOut(food) {
    if (time >= food.doneAt && time < food.burnAt && !board) {
      move({ hand: 'left', holding: 'food', item: food.item, cooked: true, from: [-1.75 + (food.space - 1) * 0.62, TOP + 0.45, 0.4], to: boardSpot })
    }
    onTakeOut(food)
  }
  function cut() {
    if (board && !board.cut) move({ hand: 'right', holding: 'scissors', from: [0.85, TOP + 0.4, 0.55], to: [0.3, TOP + 0.5, 0.45] })
    onCut()
  }
  function topping(id) {
    const jar = JARS.find((j) => j.id === id)
    if (board?.cut && !board.topping) move({ hand: 'right', holding: 'jar', color: jar.color, from: [jar.x, TOP + 0.6, 0.45], to: [0.25, TOP + 0.75, 0.45] })
    onTopping(id)
  }
  function pack() {
    if (board?.topping) move({ hand: 'right', holding: 'food', item: board.item, cooked: true, from: boardSpot, to: [3.55, TOP + 0.5, 0.55] })
    onPack()
  }
  const arrows = nextSteps({ time, waiting, given, fryer, board, bags })

  return (
    <div ref={box} style={{ position: 'relative', height: 580, borderRadius: 12, overflow: 'hidden', userSelect: 'none', touchAction: 'none' }}>
      {/* shop sign */}
      <div style={{ position: 'absolute', zIndex: 1, top: 10, left: '50%', transform: 'translateX(-50%)', background: '#8d2b1d', color: '#ffd166', border: '4px solid #ffd166', borderRadius: 14, padding: '4px 28px', fontWeight: 'bold', fontSize: 26, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
        Chick &amp; Co
      </div>
      <Canvas camera={{ position: [0, 4, 5.7], fov: 54 }} onCreated={(state) => { camera.current = state.camera; state.camera.lookAt(0, 1.45, -0.9); setReady(true) }}>
        <ambientLight intensity={1.2} />
        <directionalLight position={[3, 6, 4]} intensity={1.5} />
        {ready && (
          <>
            <Head pointer={pointer} />
            <Scenery />
            <Counter />
            <RawTray item="ayam_gunting" x={RAW_X.ayam_gunting} onFry={fry} />
            <RawTray item="sosej" x={RAW_X.sosej} onFry={fry} />
            <Fryer fryer={fryer} time={time} onTakeOut={takeOut} />
            <CuttingBoard board={board} onCut={cut} />
            {JARS.map((jar) => <Jar key={jar.id} jar={jar} onTopping={topping} />)}
            <BagStation onPack={pack} />
            <Register onRegister={onRegister} />
            <Bin onBin={onBin} />
            <Bags bags={bags} dragging={dragging} drag={drag} pointer={pointer} onStart={setDragging} />
            <Hands action={action} drag={drag} />
            {arrows.map((position, i) => <Arrow key={i} position={position} />)}
            {shown.map((c) => (
              <Customer
                key={c.id}
                customer={c}
                time={time}
                leaving={!waiting.some((w) => w.id === c.id)}
                happy={served.includes(c.id)}
                got={given[c.id] ?? []}
                onGone={(id) => setShown((old) => old.filter((o) => o.id !== id))}
              />
            ))}
          </>
        )}
      </Canvas>
    </div>
  )
}
