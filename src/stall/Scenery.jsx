// Everything that is only decoration: night sky, other stalls, lights, shopfront.
import { Html, Stars } from '@react-three/drei'
import { Box } from './parts'

// A row of red and white stripes, like a stall canopy
function Stripes({ position, width, depth, color = '#d63031' }) {
  const count = Math.round(width / 0.5)
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, i) => {
        const x = -width / 2 + (i + 0.5) * (width / count)
        const c = i % 2 ? '#fff5e1' : color
        return (
          <group key={i} position={[x, 0, 0]}>
            <Box position={[0, 0, 0]} size={[width / count, 0.12, depth]} color={c} />
            <mesh position={[0, -0.06, depth / 2]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[width / count / 2, width / count / 2, 0.06, 16, 1, false, -Math.PI / 2, Math.PI]} />
              <meshStandardMaterial color={c} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

// A string of glowing bulbs that sags in the middle
function Lights({ y, z, width }) {
  const colors = ['#ffd166', '#ff6b6b', '#4ecdc4', '#ffe66d']
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20
    return (
      <mesh key={i} position={[(t - 0.5) * width, y - Math.sin(t * Math.PI) * 0.35, z]}>
        <sphereGeometry args={[0.07, 10, 10]} />
        <meshBasicMaterial color={colors[i % colors.length]} />
      </mesh>
    )
  })
}

// Another pasar malam stall, far behind
function FarStall({ x, color }) {
  return (
    <group position={[x, 0, -7]}>
      <Box position={[0, 0.5, 0]} size={[2.6, 1, 1]} color="#6d4c41" />
      <Box position={[-1.3, 1.3, 0]} size={[0.1, 2.6, 0.1]} color="#999999" />
      <Box position={[1.3, 1.3, 0]} size={[0.1, 2.6, 0.1]} color="#999999" />
      <Stripes position={[0, 2.6, 0]} width={3} depth={1.3} color={color} />
      <Box position={[0, 1.7, -0.5]} size={[2.5, 1.4, 0.1]} color="#ffb347" />
      <pointLight position={[0, 2, 0.5]} color="#ffb347" intensity={4} />
    </group>
  )
}

export default function Scenery() {
  return (
    <>
      <color attach="background" args={['#161b3d']} />
      <Stars radius={40} depth={20} count={1200} factor={2} fade />
      {/* moon */}
      <mesh position={[8, 6, -14]}>
        <sphereGeometry args={[0.8, 32, 32]} />
        <meshBasicMaterial color="#fff3c4" />
      </mesh>
      {/* road */}
      <Box position={[0, -0.05, -3]} size={[40, 0.1, 16]} color="#4a4550" />
      {/* city buildings */}
      {Array.from({ length: 15 }, (_, i) => (
        <Box key={i} position={[(i - 7) * 1.9, 1 + (i % 4) * 0.45, -11]} size={[1.6, 2 + (i % 4) * 0.9, 1]} color={i % 2 ? '#252b55' : '#2f3566'} />
      ))}
      <FarStall x={-6.5} color="#0984e3" />
      <FarStall x={0} color="#00b894" />
      <FarStall x={6.5} color="#e17055" />
      <Lights y={3.3} z={-4.5} width={18} />

      {/* our shopfront: posts, canopy, lights and menu board */}
      <Box position={[-5, 1.9, -0.7]} size={[0.16, 3.8, 0.16]} color="#8d5524" />
      <Box position={[5, 1.9, -0.7]} size={[0.16, 3.8, 0.16]} color="#8d5524" />
      <Stripes position={[0, 3.85, -0.6]} width={10.6} depth={1} />
      <Lights y={3.5} z={-0.1} width={10} />
      <Html position={[-4.6, 2.4, -0.6]} center style={{ pointerEvents: 'none' }}>
        <div style={{ background: '#1e3d2f', color: 'white', border: '4px solid #8d5524', borderRadius: 6, padding: '6px 10px', fontSize: 12, whiteSpace: 'nowrap' }}>
          <b>MENU</b><br />Ayam Gunting RM8<br />Sosej RM3<br />Cheese +RM1<br />Chilli +RM0.50<br />Ori free
        </div>
      </Html>
    </>
  )
}
