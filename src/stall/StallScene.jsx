// The 3D stall. It only SHOWS things and reports clicks.
// All the game rules stay in ServingShift.jsx.
import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html } from '@react-three/drei'

// Small text label floating in the 3D world (clicks pass through it)
function Label({ position, text }) {
  return (
    <Html position={position} center style={{ pointerEvents: 'none' }}>
      <div style={{ background: 'white', color: 'black', padding: '2px 6px', borderRadius: 6, fontSize: 12, whiteSpace: 'nowrap' }}>
        {text}
      </div>
    </Html>
  )
}

// Anything clickable: shows a hand cursor on hover
function Clickable({ position, onClick, children }) {
  return (
    <group
      position={position}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {children}
    </group>
  )
}

function Box({ position, size, color }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

function Stall() {
  return (
    <>
      <Box position={[0, -0.05, -1]} size={[14, 0.1, 9]} color="#555058" />
      <Box position={[0, 0.5, 0]} size={[6, 1, 1.2]} color="#c0392b" />
      <Box position={[0, 1.02, 0]} size={[6.2, 0.06, 1.35]} color="#e8d8b0" />
      <Box position={[-3.2, 1.6, -0.6]} size={[0.12, 3.2, 0.12]} color="#888888" />
      <Box position={[3.2, 1.6, -0.6]} size={[0.12, 3.2, 0.12]} color="#888888" />
      <Box position={[0, 3.25, -0.6]} size={[6.8, 0.25, 0.5]} color="#f1c40f" />
    </>
  )
}

function Food({ id, selected, onPick }) {
  const chicken = id === 'ayam_gunting'
  return (
    <Clickable position={[chicken ? -2.3 : -1.1, 1.05, 0]} onClick={() => onPick(id)}>
      <Box position={[0, 0.05, 0]} size={[1, 0.1, 0.8]} color={selected ? '#2ecc71' : '#dddddd'} />
      {chicken ? (
        <mesh position={[0, 0.2, 0]} scale={[1.4, 0.45, 1]}>
          <sphereGeometry args={[0.28, 16, 16]} />
          <meshStandardMaterial color="#c97b2a" />
        </mesh>
      ) : (
        [-0.18, 0.18].map((z) => (
          <mesh key={z} position={[0, 0.19, z]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.09, 0.5, 6, 12]} />
            <meshStandardMaterial color="#b5432f" />
          </mesh>
        ))
      )}
      <Label position={[0, 0.55, 0]} text={chicken ? 'Ayam Gunting' : 'Sosej'} />
    </Clickable>
  )
}

const JARS = [
  { id: 'cheese', name: 'Cheese', color: '#f5b400', x: 0.4 },
  { id: 'chilli', name: 'Chilli', color: '#d62d20', x: 1.4 },
  { id: 'ori', name: 'Ori', color: '#e9d9a8', x: 2.4 },
]

function Jar({ jar, onTopping }) {
  return (
    <Clickable position={[jar.x, 1.05, 0]} onClick={() => onTopping(jar.id)}>
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.54, 20]} />
        <meshStandardMaterial color={jar.color} />
      </mesh>
      <Box position={[0, 0.58, 0]} size={[0.36, 0.08, 0.36]} color="#333333" />
      <Label position={[0, 0.85, 0]} text={jar.name} />
    </Clickable>
  )
}

const SHIRTS = ['#3498db', '#9b59b6', '#16a085', '#e67e22', '#e84393']

function Customer({ customer, timeLeft, onServe }) {
  const slot = (customer.id - 1) % 5 // 5 standing spots
  const share = timeLeft / customer.patience // 1 = full, 0 = leaving
  return (
    <Clickable position={[(slot - 2) * 1.35, 0, -1.6]} onClick={() => onServe(customer)}>
      <mesh position={[0, 0.9, 0]}>
        <capsuleGeometry args={[0.32, 0.9, 6, 16]} />
        <meshStandardMaterial color={SHIRTS[slot]} />
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <sphereGeometry args={[0.28, 20, 20]} />
        <meshStandardMaterial color="#e0ac7e" />
      </mesh>
      <Html position={[0, 2.65, 0]} center>
        <div
          onClick={() => onServe(customer)}
          style={{ background: 'white', color: 'black', padding: 6, borderRadius: 8, fontSize: 12, width: 80, textAlign: 'center', cursor: 'pointer' }}
        >
          {customer.order.map((l) => (
            <div key={l.item + l.topping}>
              <b>{l.qty}× {l.item === 'ayam_gunting' ? 'Ayam' : 'Sosej'}</b>
              <br />
              {l.topping}
            </div>
          ))}
          <div style={{ background: '#ddd', height: 6, marginTop: 4 }}>
            <div style={{ width: `${share * 100}%`, height: 6, background: share > 0.35 ? '#27ae60' : '#c0392b' }} />
          </div>
        </div>
      </Html>
    </Clickable>
  )
}

export default function StallScene({ time, waiting, item, onPickItem, onTopping, onServe }) {
  // Draw the food and people after the 3D view is ready, or a label can go missing
  const [ready, setReady] = useState(false)

  return (
    <div style={{ position: 'relative', height: 480, background: '#1d2340', borderRadius: 12 }}>
      {/* Stall sign, drawn on top of the 3D view */}
      <div style={{ position: 'absolute', top: 14, width: '100%', textAlign: 'center', color: '#f1c40f', fontWeight: 'bold', fontSize: 28, pointerEvents: 'none' }}>
        Chick &amp; Co
      </div>
      {/* Fixed camera behind the counter */}
      <Canvas camera={{ position: [0, 3.6, 5.2], fov: 50 }} onCreated={({ camera }) => { camera.lookAt(0, 1.4, -0.8); setReady(true) }}>
        <ambientLight intensity={1.2} />
        <directionalLight position={[3, 6, 4]} intensity={1.5} />
        {ready && (
          <>
            <Stall />
            <Food id="ayam_gunting" selected={item === 'ayam_gunting'} onPick={onPickItem} />
            <Food id="sosej" selected={item === 'sosej'} onPick={onPickItem} />
            {JARS.map((jar) => <Jar key={jar.id} jar={jar} onTopping={onTopping} />)}
            {waiting.map((c) => (
              <Customer key={c.id} customer={c} timeLeft={c.arriveAt + c.patience - time} onServe={onServe} />
            ))}
          </>
        )}
      </Canvas>
    </div>
  )
}
