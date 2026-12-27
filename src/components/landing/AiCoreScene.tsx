import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Html, Line, Points, PointMaterial } from '@react-three/drei';
import * as THREE from 'three';

const TECH_NODES = [
  { label: 'Machine Learning', pos: [2.7, 1.2, 0.4] as [number, number, number], color: '#00D4FF' },
  { label: 'CatBoost', pos: [-2.6, 1.5, 0.3] as [number, number, number], color: '#48CAE4' },
  { label: 'XGBoost', pos: [2.3, -1.5, 0.9] as [number, number, number], color: '#1677D2' },
  { label: 'LightGBM', pos: [-2.4, -1.3, 0.8] as [number, number, number], color: '#00D4FF' },
  { label: 'FastAPI', pos: [0.3, 2.55, -0.5] as [number, number, number], color: '#22C55E' },
  { label: 'Python', pos: [0.0, -2.55, -0.3] as [number, number, number], color: '#F59E0B' },
  { label: 'React', pos: [2.95, 0.0, -1.5] as [number, number, number], color: '#38BDF8' },
  { label: 'PostgreSQL', pos: [-2.95, 0.15, -1.4] as [number, number, number], color: '#60A5FA' },
  { label: 'Predictive Analytics', pos: [0.0, 0.4, -2.9] as [number, number, number], color: '#00D4FF' },
];

const NeuralCore: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  const starPositions = useMemo(() => {
    const arr = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) {
      const r = 3.2 + Math.random() * 4.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    return arr;
  }, []);

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        t * 0.16 + pointer.x * 0.45,
        0.05
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        pointer.y * 0.25,
        0.05
      );
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.35;
      ring1Ref.current.rotation.x = Math.PI / 3;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y = -t * 0.28;
      ring2Ref.current.rotation.z = Math.PI / 5;
    }
    if (innerRef.current) {
      const pulse = 1 + Math.sin(t * 2.2) * 0.06;
      innerRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group ref={groupRef}>
      {/* Central pulsing AI nucleus */}
      <mesh ref={innerRef}>
        <icosahedronGeometry args={[0.92, 1]} />
        <meshStandardMaterial
          color="#00D4FF"
          emissive="#00D4FF"
          emissiveIntensity={0.85}
          wireframe
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.58, 32, 32]} />
        <meshStandardMaterial
          color="#1677D2"
          emissive="#00D4FF"
          emissiveIntensity={1.25}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Orbital rings */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.65, 0.018, 16, 100]} />
        <meshBasicMaterial color="#00D4FF" transparent opacity={0.55} />
      </mesh>
      <mesh ref={ring2Ref}>
        <torusGeometry args={[2.1, 0.014, 16, 100]} />
        <meshBasicMaterial color="#1677D2" transparent opacity={0.5} />
      </mesh>

      {/* Technology nodes + connecting light beams */}
      {TECH_NODES.map((node) => (
        <group key={node.label}>
          <Line
            points={[[0, 0, 0], node.pos]}
            color={node.color}
            lineWidth={1.1}
            transparent
            opacity={0.42}
          />
          <Float speed={1.8} floatIntensity={0.35} rotationIntensity={0}>
            <group position={node.pos}>
              <mesh>
                <sphereGeometry args={[0.11, 16, 16]} />
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={1.4}
                />
              </mesh>
              <Html center distanceFactor={8} style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded-full border border-[#00D4FF]/35 bg-[#050B18]/85 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white shadow-[0_0_16px_rgba(0,212,255,0.22)] backdrop-blur-md">
                  {node.label}
                </div>
              </Html>
            </group>
          </Float>
        </group>
      ))}

      {/* Ambient neural dust */}
      <Points positions={starPositions} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#7CEBFF"
          size={0.055}
          sizeAttenuation
          depthWrite={false}
          opacity={0.55}
        />
      </Points>
    </group>
  );
};

export const AiCoreScene: React.FC = () => {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 7.6], fov: 48 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.5} />
      <pointLight position={[5, 5, 5]} intensity={1.5} color="#00D4FF" />
      <pointLight position={[-5, -4, -3]} intensity={1.0} color="#1677D2" />
      <NeuralCore />
    </Canvas>
  );
};

export default AiCoreScene;
