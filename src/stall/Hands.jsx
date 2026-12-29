// Your two hands, and your head (the camera)
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Box, Ghost } from './parts'
import Food from './Food'

export const ACTION_MS = 900 // how long one hand movement takes

const REST = { left: new THREE.Vector3(-1.6, 1.4, 1.7), right: new THREE.Vector3(1.6, 1.4, 1.7) }

function Hand({ side, action, drag }) {
  const ref = useRef()
  const blades = useRef()
  const flip = side === 'left' ? 1 : -1
  const mine = action?.hand === side ? action : null

  useFrame(({ clock }) => {
    const goal = REST[side].clone()
    goal.y += Math.sin(clock.elapsedTime * 2 + flip) * 0.03 // idle movement
    if (side === 'right' && drag.current) {
      goal.copy(drag.current).add(new THREE.Vector3(0.15, -0.25, 0.15))
    } else if (mine) {
      const t = (performance.now() - mine.start) / ACTION_MS
      // reach for the first spot, carry to the second, then come back
      if (t < 0.3) goal.set(...mine.from)
      else if (t < 0.8) {
        goal.set(...(mine.to ?? mine.from))
        goal.y += Math.abs(Math.sin(t * 30)) * 0.12 // shaking / snipping
      }
    }
    ref.current.position.lerp(goal, 0.22)
    blades.current?.children.forEach((b, i) => {
      b.rotation.y = (i ? 1 : -1) * Math.abs(Math.sin(clock.elapsedTime * 16)) * 0.5
    })
  })

  const skin = '#d99f70'
  return (
    <group ref={ref} position={REST[side].toArray()}>
      <Ghost>
        {/* sleeve and arm, reaching back towards you */}
        <group rotation={[0.3, flip * -0.35, 0]}>
          <mesh position={[0, -0.02, 1.2]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.17, 1.9, 6, 12]} />
            <meshStandardMaterial color="#2d3436" />
          </mesh>
          <Box position={[0, 0, 0]} size={[0.32, 0.13, 0.34]} color={skin} />
          {[-0.11, -0.037, 0.037, 0.11].map((x) => (
            <mesh key={x} position={[x, -0.02, -0.26]} rotation={[Math.PI / 2, 0, 0]}>
              <capsuleGeometry args={[0.032, 0.16, 4, 8]} />
              <meshStandardMaterial color={skin} />
            </mesh>
          ))}
          <mesh position={[flip * 0.19, -0.02, -0.08]} rotation={[Math.PI / 2, 0, flip * -0.6]}>
            <capsuleGeometry args={[0.042, 0.14, 4, 8]} />
            <meshStandardMaterial color={skin} />
          </mesh>
        </group>
        {/* what the hand is holding */}
        {mine?.holding === 'scissors' && (
          <group ref={blades} position={[0, -0.1, -0.35]}>
            {[0, 1].map((i) => (
              <group key={i}><Box position={[0, 0, -0.14]} size={[0.05, 0.04, 0.4]} color="#ecf0f1" /></group>
            ))}
          </group>
        )}
        {mine?.holding === 'jar' && (
          <mesh position={[0, -0.2, -0.3]} rotation={[0.9, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.32, 16]} />
            <meshStandardMaterial color={mine.color} />
          </mesh>
        )}
        {mine?.holding === 'food' && (
          <group position={[0, -0.18, -0.3]}><Food item={mine.item} cooked={mine.cooked} /></group>
        )}
      </Ghost>
    </group>
  )
}

export function Hands({ action, drag }) {
  return (
    <>
      <Hand side="left" action={action} drag={drag} />
      <Hand side="right" action={action} drag={drag} />
    </>
  )
}

// Head movement: breathing, plus looking a little where the mouse is
export function Head({ pointer }) {
  const look = useRef(new THREE.Vector3(0, 1.45, -0.9))
  useFrame(({ camera, clock, size }) => {
    const fov = Math.max(54, THREE.MathUtils.radToDeg(2 * Math.atan(0.99 / (size.width / size.height))))
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const { x, y } = pointer.current
    const breathe = Math.sin(clock.elapsedTime * 1.8) * 0.035
    camera.position.lerp(new THREE.Vector3(x * 0.3, 4 + y * 0.12 + breathe, 5.7), 0.06)
    look.current.lerp(new THREE.Vector3(x * 0.7, 1.45 + y * 0.2, -0.9), 0.06)
    camera.lookAt(look.current)
  })
  return null
}
