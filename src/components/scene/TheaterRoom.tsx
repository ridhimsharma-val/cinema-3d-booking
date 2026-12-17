import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROWS, THEATER_DIMENSIONS } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

function createCurvedScreenGeometry(
  width: number,
  height: number,
  curveDepth: number,
  segX = 48,
  segY = 16,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = (v - 0.5) * height;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      const normX = (u - 0.5) * 2;
      const z = curveDepth * normX * normX;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Generates a crisp 2.39:1 procedural dark sci-fi movie still as an instant/fallback screen texture.
 */
function createProceduralSciFiTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 602; // 2.39:1 aspect
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep space backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, '#04050a');
    bg.addColorStop(0.55, '#0b101d');
    bg.addColorStop(1, '#050508');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle starfield
    for (let i = 0; i < 180; i++) {
      const sx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const sy = (Math.sin(i * 78.233) * 19341.123) % 1;
      const px = Math.abs(sx) * canvas.width;
      const py = Math.abs(sy) * canvas.height * 0.72;
      const alpha = 0.25 + (i % 5) * 0.14;
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
      ctx.fillRect(px, py, (i % 2) + 1, (i % 2) + 1);
    }

    // Luminous coronal ring / event horizon
    const cx = canvas.width * 0.56;
    const cy = canvas.height * 0.48;
    const glow = ctx.createRadialGradient(cx, cy, 42, cx, cy, 380);
    glow.addColorStop(0, '#020307');
    glow.addColorStop(0.24, '#020307');
    glow.addColorStop(0.3, '#fde68a');
    glow.addColorStop(0.42, '#f97316');
    glow.addColorStop(0.62, 'rgba(37, 99, 235, 0.38)');
    glow.addColorStop(1, 'rgba(4, 5, 10, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 380, 0, Math.PI * 2);
    ctx.fill();

    // Tilted accretion disk band
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.22);
    const disk = ctx.createLinearGradient(-460, 0, 460, 0);
    disk.addColorStop(0, 'rgba(56, 189, 248, 0)');
    disk.addColorStop(0.28, 'rgba(249, 115, 22, 0.65)');
    disk.addColorStop(0.5, 'rgba(254, 243, 199, 0.92)');
    disk.addColorStop(0.72, 'rgba(249, 115, 22, 0.65)');
    disk.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.ellipse(0, 0, 460, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Core void shadow
    ctx.fillStyle = '#030408';
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fill();

    // Obsidian foreground ridge silhouette
    ctx.fillStyle = '#050609';
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(0, canvas.height * 0.72);
    ctx.lineTo(canvas.width * 0.22, canvas.height * 0.62);
    ctx.lineTo(canvas.width * 0.42, canvas.height * 0.84);
    ctx.lineTo(canvas.width * 0.74, canvas.height * 0.88);
    ctx.lineTo(canvas.width, canvas.height * 0.76);
    ctx.lineTo(canvas.width, canvas.height);
    ctx.closePath();
    ctx.fill();

    // Subtle filmic vignette
    const vignette = ctx.createRadialGradient(
      canvas.width / 2,
      canvas.height / 2,
      canvas.width * 0.25,
      canvas.width / 2,
      canvas.height / 2,
      canvas.width * 0.62,
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const SLATS_PER_BAY = 5;
const BAY_Z_CENTERS = [-8.6, -5.0, -1.4, 2.2, 5.8];
const LED_STRIP_Z = [-10.4, -6.8, -3.2, 0.4, 4.0, 7.4];

export function TheaterRoom() {
  const [screenTexture, setScreenTexture] = useState<THREE.Texture>(() =>
    createProceduralSciFiTexture(),
  );

  const wallSlatMeshRef = useRef<THREE.InstancedMesh>(null);
  const warmLedMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const ceilingSpotMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const screenFloorLightRef = useRef<THREE.PointLight>(null);
  const screenWashLightRef = useRef<THREE.PointLight>(null);
  const projectorConeRef = useRef<THREE.Mesh>(null);

  const houseDimRef = useRef(1);

  const screenGeo = useMemo(
    () =>
      createCurvedScreenGeometry(
        THEATER_DIMENSIONS.screenWidth,
        THEATER_DIMENSIONS.screenHeight,
        0.82,
      ),
    [],
  );

  const prosceniumGeo = useMemo(
    () =>
      createCurvedScreenGeometry(
        THEATER_DIMENSIONS.screenWidth + 0.9,
        THEATER_DIMENSIONS.screenHeight + 0.72,
        0.85,
      ),
    [],
  );

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.load(
      '/poster.jpg',
      (loaded) => {
        if (!active) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = 8;
        setScreenTexture(loaded);
      },
      undefined,
      () => {
        // Retain procedural sci-fi canvas texture if no poster image is present
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      screenGeo.dispose();
      prosceniumGeo.dispose();
    };
  }, [screenGeo, prosceniumGeo]);

  const totalSlats = BAY_Z_CENTERS.length * SLATS_PER_BAY * 2;

  // Populate acoustic slatted wall panels grouped in bays between the warm-white LED strips
  useEffect(() => {
    const mesh = wallSlatMeshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    let idx = 0;
    const wallX = THEATER_DIMENSIONS.roomWidth / 2 - 0.34;

    for (let side = -1; side <= 1; side += 2) {
      for (const bayZ of BAY_Z_CENTERS) {
        for (let s = 0; s < SLATS_PER_BAY; s++) {
          const offsetZ = (s - (SLATS_PER_BAY - 1) / 2) * 0.56;
          dummy.position.set(side * wallX, 5.4, bayZ + offsetZ);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx++, dummy.matrix);
        }
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  const rowTiers = useMemo(() => {
    return ROWS.map((rowLabel, rowIndex) => {
      const y = THEATER_DIMENSIONS.baseTierY + rowIndex * THEATER_DIMENSIONS.tierRiseY;
      const z = THEATER_DIMENSIONS.baseRowZ + rowIndex * THEATER_DIMENSIONS.rowPitchZ + 0.16;
      return { rowLabel, rowIndex, y, z };
    });
  }, []);

  const speakerPositionsZ = useMemo(() => [-6.8, -2.6, 1.6, 5.4], []);

  const ceilingSpotlightCoords = useMemo(() => {
    const xs = [-4.6, 0, 4.6];
    const zs = [-7.8, -3.4, 1.0, 5.4];
    const list: Array<[number, number]> = [];
    for (const z of zs) {
      for (const x of xs) {
        list.push([x, z]);
      }
    }
    return list;
  }, []);

  useFrame((state, delta) => {
    const viewMode = useBookingStore.getState().viewMode;
    const targetDim = viewMode === '3d' ? 0.38 : 1.0;
    houseDimRef.current = THREE.MathUtils.lerp(
      houseDimRef.current,
      targetDim,
      Math.min(1, delta * 3.8),
    );

    const t = state.clock.elapsedTime;
    const shimmer = 0.96 + Math.sin(t * 1.4) * 0.03 + Math.sin(t * 3.6) * 0.015;

    if (warmLedMaterialRef.current) {
      warmLedMaterialRef.current.emissiveIntensity = 1.45 * houseDimRef.current;
    }
    if (ceilingSpotMaterialRef.current) {
      ceilingSpotMaterialRef.current.emissiveIntensity = 1.2 * houseDimRef.current;
    }
    if (screenMatRef.current) {
      screenMatRef.current.emissiveIntensity = (viewMode === '3d' ? 1.05 : 0.85) * shimmer;
    }
    if (screenFloorLightRef.current) {
      screenFloorLightRef.current.intensity = (viewMode === '3d' ? 14 : 9) * shimmer;
    }
    if (screenWashLightRef.current) {
      screenWashLightRef.current.intensity = (viewMode === '3d' ? 12 : 8) * shimmer;
    }
    if (projectorConeRef.current) {
      const mat = projectorConeRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = viewMode === '3d' ? 0.028 * shimmer : 0.008;
    }
  });

  const halfWidth = THEATER_DIMENSIONS.roomWidth / 2;

  return (
    <group name="theater-room">
      {/* Dark Carpeted Front Floor */}
      <mesh position={[0, -0.05, -9.2]} receiveShadow>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth, 0.1, 8.0]} />
        <meshStandardMaterial color="#0b0b0f" roughness={0.96} metalness={0.04} />
      </mesh>

      {/* Raised Front Stage Ledge */}
      <mesh position={[0, 0.16, -7.2]} receiveShadow>
        <boxGeometry args={[16.2, 0.32, 2.2]} />
        <meshStandardMaterial color="#111117" roughness={0.86} metalness={0.14} />
      </mesh>
      <mesh position={[0, 0.33, -6.12]}>
        <boxGeometry args={[16.0, 0.022, 0.04]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fde68a"
          emissiveIntensity={0.65}
          roughness={0.3}
        />
      </mesh>

      {/* Acoustic Side Walls */}
      <mesh position={[-(halfWidth + 0.12), 5.9, -2.0]}>
        <boxGeometry args={[0.3, 12.2, 22.4]} />
        <meshStandardMaterial color="#0a0a0e" roughness={0.94} />
      </mesh>
      <mesh position={[halfWidth + 0.12, 5.9, -2.0]}>
        <boxGeometry args={[0.3, 12.2, 22.4]} />
        <meshStandardMaterial color="#0a0a0e" roughness={0.94} />
      </mesh>

      {/* Back Wall & Screen Backing Wall */}
      <mesh position={[0, 5.9, 8.6]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth + 0.5, 12.2, 0.4]} />
        <meshStandardMaterial color="#09090c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 5.9, -13.4]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth + 0.5, 12.2, 0.4]} />
        <meshStandardMaterial color="#050507" roughness={0.96} />
      </mesh>

      {/* Dark Acoustic Ceiling */}
      <mesh position={[0, 11.8, -2.0]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth + 0.4, 0.35, 22.4]} />
        <meshStandardMaterial color="#07070a" roughness={0.95} />
      </mesh>

      {/* Slatted Dark Acoustic Side Wall Panels */}
      <instancedMesh
        ref={wallSlatMeshRef}
        args={[undefined, undefined, totalSlats]}
        receiveShadow
      >
        <boxGeometry args={[0.16, 10.0, 0.15]} />
        <meshStandardMaterial color="#15151c" roughness={0.78} metalness={0.14} />
      </instancedMesh>

      {/* Recessed Vertical Warm-White LED Light Strips Between Wall Bays */}
      {[-(halfWidth - 0.16), halfWidth - 0.16].map((xPos, sideIdx) =>
        LED_STRIP_Z.map((zPos, i) => (
          <group key={`warm-led-${sideIdx}-${i}`} position={[xPos, 5.4, zPos]}>
            <mesh>
              <boxGeometry args={[0.08, 9.2, 0.12]} />
              <meshStandardMaterial color="#09090d" roughness={0.9} />
            </mesh>
            <mesh position={[sideIdx === 0 ? 0.045 : -0.045, 0, 0]}>
              <boxGeometry args={[0.028, 8.6, 0.045]} />
              <meshStandardMaterial
                ref={sideIdx === 0 && i === 0 ? warmLedMaterialRef : undefined}
                color="#fffbeb"
                emissive="#fde68a"
                emissiveIntensity={1.45}
                roughness={0.2}
              />
            </mesh>
          </group>
        )),
      )}

      {/* Matte-Black Wall-Mounted Surround Speakers */}
      {[-1, 1].map((side) =>
        speakerPositionsZ.map((zPos, i) => (
          <group
            key={`speaker-${side}-${i}`}
            position={[side * (halfWidth - 0.54), 5.0 + i * 0.44, zPos]}
            rotation={[0.2, side * -0.22, side * 0.14]}
          >
            <mesh>
              <boxGeometry args={[0.38, 0.66, 0.46]} />
              <meshStandardMaterial color="#0b0b0f" roughness={0.82} metalness={0.18} />
            </mesh>
            <mesh position={[side * -0.2, 0, 0]}>
              <boxGeometry args={[0.025, 0.54, 0.36]} />
              <meshStandardMaterial color="#060608" roughness={0.9} metalness={0.2} />
            </mesh>
          </group>
        )),
      )}

      {/* Dark Ceiling Subtle Recessed Spotlights */}
      {ceilingSpotlightCoords.map(([xPos, zPos], idx) => (
        <group key={`ceiling-spot-${idx}`} position={[xPos, 11.6, zPos]}>
          {/* Matte Dark Bezel */}
          <mesh>
            <cylinderGeometry args={[0.26, 0.3, 0.08, 20]} />
            <meshStandardMaterial color="#0c0c10" roughness={0.75} metalness={0.25} />
          </mesh>
          {/* Warm-White Recessed Lens */}
          <mesh position={[0, -0.042, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.16, 20]} />
            <meshStandardMaterial
              ref={idx === 0 ? ceilingSpotMaterialRef : undefined}
              color="#fffbeb"
              emissive="#fef3c7"
              emissiveIntensity={1.2}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Stepped Dark Carpeted Floor Risers Matching theaterLayout.ts Elevations */}
      {rowTiers.map(({ rowLabel, rowIndex, y, z }) => {
        const depth = rowIndex === ROWS.length - 1 ? 3.4 : THEATER_DIMENSIONS.rowPitchZ + 0.34;
        const centerZ = rowIndex === ROWS.length - 1 ? z + 0.95 : z + 0.06;
        return (
          <group key={`tier-${rowLabel}`}>
            <mesh position={[0, y / 2 - 0.05, centerZ]} receiveShadow>
              <boxGeometry args={[THEATER_DIMENSIONS.roomWidth, y + 0.1, depth]} />
              <meshStandardMaterial color="#0e0e13" roughness={0.96} metalness={0.03} />
            </mesh>
            <mesh position={[0, y - 0.015, z - 0.66]}>
              <boxGeometry args={[THEATER_DIMENSIONS.roomWidth - 0.4, 0.035, 0.05]} />
              <meshStandardMaterial color="#18181f" roughness={0.7} metalness={0.2} />
            </mesh>
            {/* Subtle Warm Center Aisle Step Guide */}
            <mesh position={[0, y + 0.012, z - 0.64]}>
              <boxGeometry args={[0.85, 0.018, 0.04]} />
              <meshStandardMaterial
                color="#fef3c7"
                emissive="#f59e0b"
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        );
      })}

      {/* Projection Booth Window & Subtle Volumetric Beam */}
      <group position={[0, 7.1, 8.35]}>
        <mesh>
          <boxGeometry args={[3.2, 1.0, 0.16]} />
          <meshStandardMaterial color="#101016" roughness={0.6} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, -0.06]}>
          <boxGeometry args={[2.6, 0.64, 0.04]} />
          <meshStandardMaterial
            color="#e2e8f0"
            emissive="#93c5fd"
            emissiveIntensity={0.65}
            roughness={0.2}
          />
        </mesh>
      </group>

      <mesh
        ref={projectorConeRef}
        position={[0, 6.4, -2.2]}
        rotation={[Math.PI / 2 + 0.065, 0, 0]}
      >
        <cylinderGeometry args={[0.18, 4.9, 21.0, 24, 1, true]} />
        <meshBasicMaterial
          color="#e2e8f0"
          transparent
          opacity={0.01}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Wide 2.39:1 Curved Cinema Screen & Matte Black Proscenium */}
      <group position={[0, THEATER_DIMENSIONS.screenCenterY, THEATER_DIMENSIONS.screenZ]}>
        <mesh geometry={prosceniumGeo} position={[0, 0, -0.08]}>
          <meshStandardMaterial color="#050507" roughness={0.96} metalness={0.05} />
        </mesh>
        <mesh geometry={screenGeo}>
          <meshStandardMaterial
            ref={screenMatRef}
            map={screenTexture}
            emissiveMap={screenTexture}
            emissive="#ffffff"
            emissiveIntensity={0.9}
            roughness={0.44}
            metalness={0.04}
            toneMapped={true}
          />
        </mesh>
      </group>

      {/* Soft Screen Emissive Bounce Light onto Front Floor & Stage */}
      <pointLight
        ref={screenFloorLightRef}
        position={[1.8, 3.6, -9.2]}
        color="#fb923c"
        intensity={10}
        distance={22}
        decay={1.8}
      />
      <pointLight
        ref={screenWashLightRef}
        position={[-2.2, 4.4, -9.4]}
        color="#60a5fa"
        intensity={9}
        distance={24}
        decay={1.8}
      />
    </group>
  );
}
