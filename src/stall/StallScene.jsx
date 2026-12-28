// The 3D stall. It only SHOWS things and reports clicks.
// All the game rules stay in ServingShift.jsx.
import { useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Box, Label, Clickable } from './parts'
import Scenery from './Scenery'
import Food from './Food'

const TOP = 1.06 // height of the counter top

function Counter() {
  return (
    <>
      <Box position={[0, 0.5, 0]} size={[9.6, 1, 1.5]} color="#c0392b" />
      {Array.from({ length: 10 }, (_, i) => (
        <Box key={i} position={[-4.32 + i * 0.96, 0.5, 0.76]} size={[0.45, 1, 0.02]} color="#e74c3c" />
      ))}
      <Box position={[0, 1.02, 0]} size={[9.9, 0.08, 1.7]} color="#dfe6e9" />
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
        return (
          <Clickable key={f.space} position={[(f.space - 1) * 0.62, 0, 0]} onClick={() => onTakeOut(f)}>
            <group position={[0, 0.18, 0]}><Food item={f.item} cooked={ready} /></group>
            {!ready && <Bubbles />}
            <Html position={[0, 0.6, 0]} center>
              <div onClick={() => onTakeOut(f)} style={{ background: ready ? '#27ae60' : '#2d3436', color: 'white', padding: '3px 7px', borderRadius: 6, fontSize: 11, fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {ready ? 'READY' : `${f.doneAt - time}s`}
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

function Packing({ bags, onPack }) {
  return (
    <>
      <Clickable position={[3.55, TOP, 0.2]} onClick={onPack}>
        {[0, 1, 2].map((i) => (
          <Box key={i} position={[0, 0.03 + i * 0.05, 0]} size={[0.5, 0.04, 0.6]} color={i % 2 ? '#b78f57' : '#d4ad72'} />
        ))}
        <Label position={[0, 0.5, 0]} text="5. Bag + lidi" />
      </Clickable>
      {bags.map((b, i) => (
        <Bag key={i} position={[4.1 + (i % 3) * 0.3, TOP, 0.35 - Math.floor(i / 3) * 0.3]} />
      ))}
    </>
  )
}

const SHIRTS = ['#3498db', '#9b59b6', '#16a085', '#e67e22', '#e84393']

function Customer({ customer, timeLeft, onGive }) {
  const slot = (customer.id - 1) % 5 // 5 standing spots
  const share = timeLeft / customer.patience // 1 = full, 0 = leaving
  return (
    <Clickable position={[(slot - 2) * 1.6, 0, -1.8]} onClick={() => onGive(customer)}>
      <mesh position={[0, 1, 0]}>
        <capsuleGeometry args={[0.34, 1, 6, 16]} />
        <meshStandardMaterial color={SHIRTS[slot]} />
      </mesh>
      {[-0.42, 0.42].map((x) => (
        <mesh key={x} position={[x, 1.2, 0]} rotation={[0, 0, x * 0.5]}>
          <capsuleGeometry args={[0.09, 0.6, 4, 8]} />
          <meshStandardMaterial color={SHIRTS[slot]} />
        </mesh>
      ))}
      <mesh position={[0, 2.1, 0]}>
        <sphereGeometry args={[0.3, 20, 20]} />
        <meshStandardMaterial color="#e0ac7e" />
      </mesh>
      {/* hair and eyes */}
      <mesh position={[0, 2.18, -0.04]}>
        <sphereGeometry args={[0.31, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2.3]} />
        <meshStandardMaterial color="#2d1b12" />
      </mesh>
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 2.1, 0.28]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#111111" />
        </mesh>
      ))}
      <Html position={[0, 2.8, 0]} center>
        <div onClick={() => onGive(customer)} style={{ background: 'white', color: 'black', padding: 5, borderRadius: 8, fontSize: 11, width: 95, textAlign: 'center', cursor: 'pointer' }}>
          {customer.order.map((l) => (
            <div key={l.item + l.topping}>
              <b>{l.qty}× {l.item === 'ayam_gunting' ? 'Ayam' : 'Sosej'}</b> {l.topping}
            </div>
          ))}
          <div style={{ background: '#ddd', height: 5, marginTop: 4 }}>
            <div style={{ width: `${share * 100}%`, height: 5, background: share > 0.35 ? '#27ae60' : '#c0392b' }} />
          </div>
        </div>
      </Html>
    </Clickable>
  )
}

export default function StallScene({ time, waiting, fryer, board, bags, onFry, onTakeOut, onCut, onTopping, onPack, onGive }) {
  // Draw things after the 3D view is ready, or a label can go missing
  const [ready, setReady] = useState(false)

  return (
    <div style={{ position: 'relative', height: 580, borderRadius: 12, overflow: 'hidden' }}>
      {/* shop sign */}
      <div style={{ position: 'absolute', zIndex: 1, top: 10, left: '50%', transform: 'translateX(-50%)', background: '#8d2b1d', color: '#ffd166', border: '4px solid #ffd166', borderRadius: 14, padding: '4px 28px', fontWeight: 'bold', fontSize: 26, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
        Chick &amp; Co
      </div>
      {/* Fixed camera behind the counter */}
      <Canvas camera={{ position: [0, 4.3, 6.4], fov: 48 }} onCreated={({ camera }) => { camera.lookAt(0, 1.45, -0.9); setReady(true) }}>
        <ambientLight intensity={1.2} />
        <directionalLight position={[3, 6, 4]} intensity={1.5} />
        {ready && (
          <>
            <Scenery />
            <Counter />
            <RawTray item="ayam_gunting" x={-4.3} onFry={onFry} />
            <RawTray item="sosej" x={-3.35} onFry={onFry} />
            <Fryer fryer={fryer} time={time} onTakeOut={onTakeOut} />
            <CuttingBoard board={board} onCut={onCut} />
            {JARS.map((jar) => <Jar key={jar.id} jar={jar} onTopping={onTopping} />)}
            <Packing bags={bags} onPack={onPack} />
            {waiting.map((c) => (
              <Customer key={c.id} customer={c} timeLeft={c.arriveAt + c.patience - time} onGive={onGive} />
            ))}
          </>
        )}
      </Canvas>
    </div>
  )
}
