// Decoration only: our shoplot front, the street, other shoplots and the mall
import { useMemo } from 'react'
import * as THREE from 'three'
import { Box } from './parts'

// A signboard with real text, painted onto a flat surface
function Sign({ position, size, lines, bg, color = 'white' }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = Math.round((512 * size[1]) / size[0])
    const c = canvas.getContext('2d')
    c.fillStyle = bg
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const row = canvas.height / lines.length
    c.font = `bold ${Math.min(row * 0.7, (canvas.width * 1.6) / Math.max(...lines.map((l) => l.length)))}px sans-serif`
    lines.forEach((line, i) => c.fillText(line, 256, row * (i + 0.5)))
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [bg, color, lines.join(), size.join()])
  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

// One shoplot: glass front downstairs, signboard, windows upstairs
function Shoplot({ x, name, wall, sign }) {
  return (
    <group position={[x, 0, -9]}>
      <Box position={[0, 3.2, -0.3]} size={[3.8, 6.4, 0.5]} color={wall} />
      <Box position={[0, 1.2, 0]} size={[3.2, 2.3, 0.1]} color="#8ecae6" />
      {[-1.6, -0.55, 0.55, 1.6].map((px) => (
        <Box key={px} position={[px, 1.2, 0.08]} size={[0.08, 2.3, 0.05]} color="#4a4a4a" />
      ))}
      <Sign position={[0, 2.8, 0.1]} size={[3.4, 0.7]} lines={[name]} bg={sign} />
      {[-1, 0, 1].map((px) => (
        <Box key={px} position={[px, 4.3, 0]} size={[0.7, 1.1, 0.1]} color="#5b7c99" />
      ))}
      <Box position={[0, 5.3, 0.1]} size={[3.8, 0.15, 0.4]} color="#eeeeee" />
    </group>
  )
}

// The mall across the road: tall glass building with an entrance
function Mall() {
  return (
    <group position={[0, 0, -10]}>
      <Box position={[0, 3.5, -0.2]} size={[9, 7, 0.5]} color="#dcdde1" />
      {Array.from({ length: 9 }, (_, i) =>
        [1, 3.9, 5.2].map((y) => (
          <Box key={`${i}-${y}`} position={[-4 + i, y, 0.1]} size={[0.85, y === 1 ? 1.9 : 1.1, 0.05]} color="#74b9ff" />
        )),
      )}
      <Sign position={[0, 2.75, 0.3]} size={[5, 0.9]} lines={['CITY MALL']} bg="#2d3436" color="#ffd166" />
      <Box position={[0, 2.15, 0.5]} size={[3.4, 0.15, 0.9]} color="#636e72" />
    </group>
  )
}

function Plant({ position }) {
  return (
    <group position={position}>
      <Box position={[0, 0.25, 0]} size={[0.5, 0.5, 0.5]} color="#a0522d" />
      <mesh position={[0, 0.85, 0]}>
        <sphereGeometry args={[0.45, 12, 12]} />
        <meshStandardMaterial color="#2e8b57" />
      </mesh>
    </group>
  )
}

function Car({ position, color }) {
  return (
    <group position={position}>
      <Box position={[0, 0.45, 0]} size={[2.2, 0.5, 1]} color={color} />
      <Box position={[-0.1, 0.9, 0]} size={[1.2, 0.45, 0.95]} color="#aee1f9" />
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.22, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.12, 16]} />
          <meshStandardMaterial color="#222222" />
        </mesh>
      ))}
    </group>
  )
}

export default function Scenery() {
  return (
    <>
      <color attach="background" args={['#9fd3f5']} />

      {/* tiled walkway, then the road */}
      <Box position={[0, -0.05, 0]} size={[40, 0.1, 12]} color="#c8bfb0" />
      {Array.from({ length: 27 }, (_, i) => (
        <Box key={i} position={[i - 13, 0.005, 0]} size={[0.03, 0.01, 12]} color="#a89f91" />
      ))}
      {[-4.6, -3.4, -2.2, -1, 0.2, 1.4, 2.6].map((z) => (
        <Box key={z} position={[0, 0.005, z]} size={[40, 0.01, 0.03]} color="#a89f91" />
      ))}
      <Box position={[0, -0.06, -7.3]} size={[40, 0.1, 2.6]} color="#555a60" />
      {Array.from({ length: 14 }, (_, i) => (
        <Box key={i} position={[(i - 7) * 2.4, 0, -7.3]} size={[1.1, 0.01, 0.1]} color="#ffffff" />
      ))}

      <Mall />
      <Shoplot x={-6.5} name="KEDAI BUKU" wall="#f4a261" sign="#264653" />
      <Shoplot x={6.5} name="KOPI CORNER" wall="#e9c46a" sign="#6d4c41" />
      <Shoplot x={-10.4} name="FARMASI" wall="#a8dadc" sign="#2a9d8f" />
      <Shoplot x={10.4} name="GUNTING RAMBUT" wall="#ffb4a2" sign="#1d3557" />
      <Car position={[-4.5, 0, -7]} color="#e63946" />
      <Plant position={[-6, 0, -3.5]} />
      <Plant position={[6, 0, -3.5]} />

      {/* our own shoplot: tiled pillars, shutter box, awning and ceiling lamps */}
      {[-6.2, 6.2].map((x) => (
        <group key={x}>
          <Box position={[x, 2, -0.7]} size={[0.6, 4, 0.6]} color="#f1e3c8" />
          <Box position={[x, 0.5, -0.69]} size={[0.66, 1, 0.66]} color="#8d2b1d" />
        </group>
      ))}
      <Box position={[0, 4.05, -0.7]} size={[13, 0.45, 0.7]} color="#8d2b1d" />
      <Box position={[0, 3.77, -0.5]} size={[12, 0.12, 0.8]} color="#ffd166" />
      {[-3, 0, 3].map((x) => (
        <group key={x} position={[x, 3.73, -0.3]}>
          <mesh>
            <cylinderGeometry args={[0.3, 0.38, 0.14, 20]} />
            <meshBasicMaterial color="#fffbe0" />
          </mesh>
        </group>
      ))}
      <Sign position={[-4.95, 2.7, -0.35]} size={[1.35, 1.6]} lines={['MENU', 'Ayam Gunting RM8', 'Sosej RM3', 'Cheese +RM1', 'Chilli +RM0.50', 'Ori free']} bg="#1e3d2f" />
    </>
  )
}
