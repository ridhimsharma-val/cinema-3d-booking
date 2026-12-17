import { Environment, Lightformer } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { THEATER_DIMENSIONS } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';
import { CameraRig } from './CameraRig';
import { CinemaSeats } from './CinemaSeats';
import { TheaterRoom } from './TheaterRoom';

export function CinemaCanvas() {
  const viewMode = useBookingStore((s) => s.viewMode);

  return (
    <div
      className={`fixed inset-0 z-0 ${
        viewMode === '3d'
          ? 'touch-none cursor-grab active:cursor-grabbing'
          : 'cursor-default'
      }`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: THEATER_DIMENSIONS.overheadCameraPos,
          fov: THEATER_DIMENSIONS.overheadFov,
          near: 0.1,
          far: 80,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <color attach="background" args={['#09090b']} />
        <fog attach="fog" args={['#09090b', 18, 42]} />

        <ambientLight intensity={0.32} color="#cbd5e1" />
        <hemisphereLight args={['#334155', '#09090b', 0.46]} />

        <directionalLight
          position={[4, 15, 5]}
          intensity={0.78}
          color="#f8fafc"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={1}
          shadow-camera-far={36}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
        />

        {/* Soft overhead auditorium warm-white fill */}
        <pointLight
          position={[0, 10.2, 0.5]}
          color="#fef3c7"
          intensity={8}
          distance={26}
          decay={1.8}
        />

        <Environment resolution={256}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={1.5}
              color="#38bdf8"
              scale={[16, 6, 1]}
              position={[0, 8, -10]}
            />
            <Lightformer
              form="rect"
              intensity={1.1}
              color="#fb923c"
              scale={[10, 4, 1]}
              position={[4, 6, -8]}
            />
            <Lightformer
              form="rect"
              intensity={0.6}
              color="#1e293b"
              scale={[18, 18, 1]}
              position={[0, 12, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
          </group>
        </Environment>

        <CameraRig />
        <TheaterRoom />
        <CinemaSeats />
      </Canvas>
    </div>
  );
}
