// A customer who walks in, waits, then walks away
import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Box } from './parts'

const SHIRTS = ['#3498db', '#9b59b6', '#16a085', '#e67e22', '#e84393']
const SPEED = 3.2 // walking speed

const SPOTS = 8 // standing places, enough for everyone who waits at once
export const slotX = (customer) => (((customer.id - 1) % SPOTS) - (SPOTS - 1) / 2) * 1.12

export default function Customer({ customer, time, leaving, happy, got, onGone }) {
  const body = useRef()
  const legs = [useRef(), useRef()]
  const [arrived, setArrived] = useState(false)
  const shirt = SHIRTS[customer.id % SHIRTS.length]
  const x = slotX(customer)
  const side = x < 0 ? -1 : 1
  const share = Math.max(0, (customer.arriveAt + customer.patience - time) / customer.patience)

  useFrame(({ clock }, delta) => {
    const p = body.current.position
    const goalX = leaving ? side * 10 : x
    const goalZ = leaving ? -3.2 : -1.8
    const dx = goalX - p.x
    const dz = goalZ - p.z
    const distance = Math.hypot(dx, dz)
    const walking = distance > 0.05
    if (walking) {
      const step = Math.min(distance, SPEED * delta)
      p.x += (dx / distance) * step
      p.z += (dz / distance) * step
      body.current.rotation.y = Math.atan2(dx, dz) // face where you walk
    } else {
      body.current.rotation.y = 0 // face the stall
      if (!arrived && !leaving) setArrived(true)
      if (leaving) onGone(customer.id)
    }
    const swing = walking ? Math.sin(clock.elapsedTime * 10) * 0.6 : 0
    legs[0].current.rotation.x = swing
    legs[1].current.rotation.x = -swing
    p.y = walking ? Math.abs(Math.sin(clock.elapsedTime * 10)) * 0.06 : 0
  })

  const received = [...got] // used to tick off what they already have
  const bubble = { background: 'white', color: 'black', padding: 5, borderRadius: 8, fontSize: 11, width: 82, textAlign: 'center' }

  return (
    <group ref={body} position={[x + side * 4, 0, -5]}>
      {[-0.17, 0.17].map((lx, i) => (
        <group key={lx} ref={legs[i]} position={[lx, 0.75, 0]}>
          <mesh position={[0, -0.37, 0]}>
            <capsuleGeometry args={[0.12, 0.5, 4, 8]} />
            <meshStandardMaterial color="#34495e" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.25, 0]}>
        <capsuleGeometry args={[0.34, 0.6, 6, 16]} />
        <meshStandardMaterial color={shirt} />
      </mesh>
      {[-0.42, 0.42].map((ax) => (
        <mesh key={ax} position={[ax, 1.25, 0]} rotation={[0, 0, ax * 0.5]}>
          <capsuleGeometry args={[0.09, 0.6, 4, 8]} />
          <meshStandardMaterial color={shirt} />
        </mesh>
      ))}
      <mesh position={[0, 2.1, 0]}>
        <sphereGeometry args={[0.3, 20, 20]} />
        <meshStandardMaterial color="#e0ac7e" />
      </mesh>
      <mesh position={[0, 2.18, -0.04]}>
        <sphereGeometry args={[0.31, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2.3]} />
        <meshStandardMaterial color="#2d1b12" />
      </mesh>
      {[-0.1, 0.1].map((ex) => (
        <mesh key={ex} position={[ex, 2.1, 0.28]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#111111" />
        </mesh>
      ))}
      {/* bought food, carried away */}
      {leaving && happy && <Box position={[0.55, 1, 0.1]} size={[0.28, 0.4, 0.18]} color="#c9a36b" />}
      {(arrived || leaving) && (
        <Html position={[0, (customer.id - 1) % 2 ? 3.3 : 2.75, 0]} center>
          {leaving ? (
            <div style={bubble}><b>{happy ? 'Thank you!' : 'Too slow...'}</b></div>
          ) : (
            <div style={bubble}>
              {customer.order.map((l) => {
                let done = 0
                for (let i = received.indexOf(`${l.item}+${l.topping}`); i >= 0 && done < l.qty; i = received.indexOf(`${l.item}+${l.topping}`)) {
                  received.splice(i, 1)
                  done++
                }
                return (
                  <div key={l.item + l.topping} style={{ color: done === l.qty ? '#27ae60' : 'black' }}>
                    <b>{l.qty}× {l.item === 'ayam_gunting' ? 'Ayam' : 'Sosej'}</b> {l.topping}
                    {done > 0 && ` ✓${done}`}
                  </div>
                )
              })}
              <div style={{ background: '#ddd', height: 5, marginTop: 4 }}>
                <div style={{ width: `${share * 100}%`, height: 5, background: share > 0.35 ? '#27ae60' : '#c0392b' }} />
              </div>
            </div>
          )}
        </Html>
      )}
    </group>
  )
}
