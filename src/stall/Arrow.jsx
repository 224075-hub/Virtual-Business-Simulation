// Bouncing 3D arrow that shows what to do next
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Ghost } from './parts'

export default function Arrow({ position }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    ref.current.position.y = position[1] + Math.abs(Math.sin(clock.elapsedTime * 4)) * 0.22
    ref.current.rotation.y = clock.elapsedTime * 2
  })
  return (
    <group ref={ref} position={position}>
      <Ghost>
        <mesh renderOrder={10} rotation={[Math.PI, 0, 0]} position={[0, 0.14, 0]}>
          <coneGeometry args={[0.2, 0.28, 4]} />
          <meshStandardMaterial color="#39ff14" emissive="#1c9a08" transparent depthTest={false} />
        </mesh>
        <mesh renderOrder={10} position={[0, 0.42, 0]}>
          <boxGeometry args={[0.13, 0.28, 0.13]} />
          <meshStandardMaterial color="#39ff14" emissive="#1c9a08" transparent depthTest={false} />
        </mesh>
      </Ghost>
    </group>
  )
}
