import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial } from '@react-three/drei';
import * as THREE from 'three';

const SLEEPER_COUNT = 38;
const PARTICLE_COUNT = 260;

const TrackCorridor: React.FC = () => {
  const sleepersRef = useRef<THREE.InstancedMesh>(null);
  const pulseLeftRef = useRef<THREE.Mesh>(null);
  const pulseRightRef = useRef<THREE.Mesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock, pointer, camera }) => {
    const t = clock.getElapsedTime();

    // Smooth mouse-responsive camera parallax
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.9, 0.04);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.55 + pointer.y * 0.35, 0.04);
    camera.lookAt(0, 0.4, -14);

    // Move broad-gauge sleepers toward the viewer
    if (sleepersRef.current) {
      for (let i = 0; i < SLEEPER_COUNT; i++) {
        const z = -((i * 1.35 + t * 4.2) % (SLEEPER_COUNT * 1.35)) + 6;
        dummy.position.set(0, -0.58, z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleepersRef.current.setMatrixAt(i, dummy.matrix);
      }
      sleepersRef.current.instanceMatrix.needsUpdate = true;
    }

    // Light trails racing along the cyan route lines
    if (pulseLeftRef.current) {
      const z1 = -44 + ((t * 16) % 52);
      pulseLeftRef.current.position.set(-1.35, -0.44, z1);
    }
    if (pulseRightRef.current) {
      const z2 = -44 + (((t * 16) + 26) % 52);
      pulseRightRef.current.position.set(1.35, -0.44, z2);
    }
  });

  return (
    <group>
      {/* Subtle digital floor grid */}
      <gridHelper args={[64, 48, '#00D4FF', '#102A4C']} position={[0, -0.62, -16]} />

      {/* Two glowing main rails */}
      <mesh position={[-1.35, -0.46, -18]}>
        <boxGeometry args={[0.08, 0.09, 60]} />
        <meshStandardMaterial color="#00D4FF" emissive="#00D4FF" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[1.35, -0.46, -18]}>
        <boxGeometry args={[0.08, 0.09, 60]} />
        <meshStandardMaterial color="#00D4FF" emissive="#00D4FF" emissiveIntensity={1.6} />
      </mesh>

      {/* Outer corridor secondary rails */}
      <mesh position={[-4.2, -0.48, -18]}>
        <boxGeometry args={[0.05, 0.06, 60]} />
        <meshStandardMaterial color="#1677D2" emissive="#1677D2" emissiveIntensity={0.8} transparent opacity={0.55} />
      </mesh>
      <mesh position={[4.2, -0.48, -18]}>
        <boxGeometry args={[0.05, 0.06, 60]} />
        <meshStandardMaterial color="#1677D2" emissive="#1677D2" emissiveIntensity={0.8} transparent opacity={0.55} />
      </mesh>

      {/* Instanced sleepers */}
      <instancedMesh ref={sleepersRef} args={[undefined, undefined, SLEEPER_COUNT]}>
        <boxGeometry args={[3.4, 0.08, 0.24]} />
        <meshStandardMaterial color="#102A4C" emissive="#1677D2" emissiveIntensity={0.18} />
      </instancedMesh>

      {/* Moving cyan data light pulses */}
      <mesh ref={pulseLeftRef}>
        <boxGeometry args={[0.14, 0.14, 5.5]} />
        <meshBasicMaterial color="#7CEBFF" transparent opacity={0.9} />
      </mesh>
      <mesh ref={pulseRightRef}>
        <boxGeometry args={[0.14, 0.14, 5.5]} />
        <meshBasicMaterial color="#7CEBFF" transparent opacity={0.9} />
      </mesh>

      {/* Distant atmospheric overhead catenary arches */}
      {[-6, -16, -26, -36].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[-3.3, 1.8, 0]}>
            <boxGeometry args={[0.08, 4.9, 0.08]} />
            <meshStandardMaterial color="#102A4C" emissive="#00D4FF" emissiveIntensity={0.16} />
          </mesh>
          <mesh position={[3.3, 1.8, 0]}>
            <boxGeometry args={[0.08, 4.9, 0.08]} />
            <meshStandardMaterial color="#102A4C" emissive="#00D4FF" emissiveIntensity={0.16} />
          </mesh>
          <mesh position={[0, 4.2, 0]}>
            <boxGeometry args={[6.7, 0.07, 0.07]} />
            <meshStandardMaterial color="#1677D2" emissive="#00D4FF" emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const DataParticles: React.FC = () => {
  const ref = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 24;
      arr[i * 3 + 1] = Math.random() * 7 - 0.4;
      arr[i * 3 + 2] = -Math.random() * 40 + 4;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.08) * 0.06;
    }
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial
        transparent
        color="#00D4FF"
        size={0.085}
        sizeAttenuation
        depthWrite={false}
        opacity={0.72}
      />
    </Points>
  );
};

export const HeroRailScene: React.FC = () => {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 1.55, 6.2], fov: 56, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <fog attach="fog" args={['#050B18', 7, 46]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 8, 5]} intensity={1.1} color="#8CE6FF" />
      <pointLight position={[0, 1.2, -10]} intensity={2.2} color="#00D4FF" distance={26} />
      <TrackCorridor />
      <DataParticles />
    </Canvas>
  );
};

export default HeroRailScene;
