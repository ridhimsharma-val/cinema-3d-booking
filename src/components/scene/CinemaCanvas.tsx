import { Environment, Lightformer } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { THEATER_DIMENSIONS } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';
import { CameraRig } from './CameraRig';
import { CinemaSeats } from './CinemaSeats';
import { TheaterRoom } from './TheaterRoom';

export function CinemaCanvas() {
  const viewPhase = useBookingStore((s) => s.viewPhase);

  return (
    <div
      className={`fixed inset-0 z-0 ${
        viewPhase === '3d'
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
          toneMappingExposure: 1.0,
        }}
      >
        <color attach="background" args={['#050507']} />
        <fog attach="fog" args={['#050507', 24, 54]} />

        {/* Very low global ambient so shadows stay deep */}
        <ambientLight intensity={0.12} />

        {/* Warm hemisphere fill so every velvet row and armrest reads cleanly */}
        <hemisphereLight args={['#ffe4bd', '#121110', 0.55]} />

        {/* Subtle restrained shadow-casting directional light for architectural depth */}
        <directionalLight
          position={[3, 14, 4]}
          intensity={0.22}
          color="#fff4e0"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={1}
          shadow-camera-far={34}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={11}
          shadow-camera-bottom={-11}
        />

        {/* Minimal dark studio reflection environment (zero external fetch) */}
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={0.22}
            color="#ffdca8"
            scale={[2, 10, 1]}
            position={[-9, 5, 0]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.22}
            color="#ffdca8"
            scale={[2, 10, 1]}
            position={[9, 5, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.18}
            color="#a7c4b5"
            scale={[14, 6, 1]}
            position={[0, 5, -12]}
          />
        </Environment>

        <CameraRig />
        <TheaterRoom />
        <CinemaSeats />

        <EffectComposer>
          <Bloom
            intensity={0.45}
            luminanceThreshold={1.0}
            mipmapBlur
            radius={0.6}
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
