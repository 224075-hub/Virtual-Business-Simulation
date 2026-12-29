// What the food looks like: raw, fried, burnt, or cut with topping
const TOPPING_COLORS = { cheese: '#ffc300', chilli: '#c1121f', ori: '#f3e9c6' }

function Ball({ position, scale, color, size }) {
  return (
    <mesh position={position} scale={scale}>
      <sphereGeometry args={[size, 14, 14]} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

export default function Food({ item, cooked = false, burnt = false, cut = false, topping = null }) {
  const chicken = item === 'ayam_gunting'
  const fresh = chicken ? (cooked ? '#c97b2a' : '#f2b5a0') : cooked ? '#a63a23' : '#e07a6a'
  const color = burnt ? '#1c1512' : fresh
  // cut food becomes small pieces
  const spots = cut ? [[-0.18, -0.1], [0.02, 0.08], [0.2, -0.08], [-0.12, 0.14], [0.18, 0.13]] : [[0, 0]]
  return (
    <group>
      {cut ? (
        spots.map(([x, z], i) => <Ball key={i} position={[x, 0.07, z]} scale={[1, 0.7, 1]} color={color} size={0.1} />)
      ) : chicken ? (
        <Ball position={[0, 0.09, 0]} scale={[1.35, 0.4, 1]} color={color} size={0.24} />
      ) : (
        <mesh position={[0, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.08, 0.34, 6, 12]} />
          <meshStandardMaterial color={color} />
        </mesh>
      )}
      {topping && spots.flatMap(([x, z], i) =>
        [[0, 0], [0.06, 0.04], [-0.05, -0.03]].map(([dx, dz], j) => (
          <Ball key={`${i}-${j}`} position={[x + dx, 0.15, z + dz]} scale={1} color={TOPPING_COLORS[topping]} size={0.028} />
        )),
      )}
    </group>
  )
}
