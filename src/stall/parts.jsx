// Small building blocks used by the other 3D files
import { useLayoutEffect, useRef } from 'react'
import { Html } from '@react-three/drei'

export function Box({ position, size, color }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

// Text label floating in the 3D world (clicks pass through it)
export function Label({ position, text }) {
  return (
    <Html position={position} center style={{ pointerEvents: 'none' }}>
      <div style={{ background: 'white', color: 'black', padding: '2px 6px', borderRadius: 6, fontSize: 11, whiteSpace: 'nowrap' }}>
        {text}
      </div>
    </Html>
  )
}

// Anything clickable: shows a hand cursor on hover
export function Clickable({ position, onClick, children }) {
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

// Things inside Ghost can be seen but never block the mouse
export function Ghost({ children }) {
  const ref = useRef()
  useLayoutEffect(() => {
    ref.current.traverse((o) => { o.raycast = () => null })
  })
  return <group ref={ref}>{children}</group>
}
