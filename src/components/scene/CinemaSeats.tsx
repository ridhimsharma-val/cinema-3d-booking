import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SEATS, SEAT_BY_ID } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

const SEAT_COUNT = SEATS.length;

// Free: rich dark charcoal matte velvet (#26262b)
// Taken: muted dark gray (#353740)
// Hovered: cobalt blue (#3b82f6)
const COLOR_FREE_CHARCOAL = new THREE.Color('#26262b');
const COLOR_TAKEN_GRAY = new THREE.Color('#353740');
const COLOR_HOVERED_BLUE = new THREE.Color('#3b82f6');

const TEMP_COLOR = new THREE.Color();
const TEMP_OBJ = new THREE.Object3D();

export function CinemaSeats() {
  const pedestalRef = useRef<THREE.InstancedMesh>(null);
  const cushionRef = useRef<THREE.InstancedMesh>(null);
  const backrestRef = useRef<THREE.InstancedMesh>(null);
  const headrestRef = useRef<THREE.InstancedMesh>(null);
  const leftArmRef = useRef<THREE.InstancedMesh>(null);
  const rightArmRef = useRef<THREE.InstancedMesh>(null);
  const selectedGroupRef = useRef<THREE.Group>(null);
  const overheadRingGroupRef = useRef<THREE.Group>(null);

  const selectedSeats = useBookingStore((s) => s.selectedSeats);

  // Plush rounded cinema seat geometries sized for flush 0.85 outer width at SEAT_SPACING_X = 0.86
  const cushionGeo = useMemo(
    () => new RoundedBoxGeometry(0.66, 0.2, 0.52, 4, 0.085),
    [],
  );
  const backrestGeo = useMemo(
    () => new RoundedBoxGeometry(0.65, 0.64, 0.25, 4, 0.11),
    [],
  );
  const headrestGeo = useMemo(
    () => new RoundedBoxGeometry(0.68, 0.31, 0.34, 4, 0.14),
    [],
  );
  const armGeo = useMemo(
    () => new RoundedBoxGeometry(0.1, 0.14, 0.52, 3, 0.045),
    [],
  );

  useEffect(() => {
    return () => {
      cushionGeo.dispose();
      backrestGeo.dispose();
      headrestGeo.dispose();
      armGeo.dispose();
    };
  }, [cushionGeo, backrestGeo, headrestGeo, armGeo]);

  const liftValuesRef = useRef<Float32Array>(new Float32Array(SEAT_COUNT));
  const hiddenScaleRef = useRef<Uint8Array>(new Uint8Array(SEAT_COUNT));
  const colorCacheRef = useRef<THREE.Color[]>(
    SEATS.map(() => COLOR_FREE_CHARCOAL.clone()),
  );

  useEffect(() => {
    const pedestal = pedestalRef.current;
    const cushion = cushionRef.current;
    const backrest = backrestRef.current;
    const headrest = headrestRef.current;
    const leftArm = leftArmRef.current;
    const rightArm = rightArmRef.current;

    if (!pedestal || !cushion || !backrest || !headrest || !leftArm || !rightArm) {
      return;
    }

    for (let i = 0; i < SEAT_COUNT; i++) {
      const seat = SEATS[i];
      const [sx, sy, sz] = seat.position;
      const rotY = seat.rotationY;

      const setLocalTransform = (
        mesh: THREE.InstancedMesh,
        lx: number,
        ly: number,
        lz: number,
        rx = 0,
      ) => {
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);
        const wx = sx + lx * cos + lz * sin;
        const wz = sz - lx * sin + lz * cos;
        TEMP_OBJ.position.set(wx, sy + ly, wz);
        TEMP_OBJ.rotation.set(rx, rotY, 0);
        TEMP_OBJ.scale.set(1, 1, 1);
        TEMP_OBJ.updateMatrix();
        mesh.setMatrixAt(i, TEMP_OBJ.matrix);
      };

      setLocalTransform(pedestal, 0, 0.14, 0.04);
      setLocalTransform(cushion, 0, 0.32, -0.02, 0.05);
      setLocalTransform(backrest, 0, 0.62, 0.24, -0.14);
      setLocalTransform(headrest, 0, 0.9, 0.26, -0.08);
      setLocalTransform(leftArm, -0.375, 0.5, 0.03);
      setLocalTransform(rightArm, 0.375, 0.5, 0.03);

      cushion.setColorAt(i, COLOR_FREE_CHARCOAL);
      backrest.setColorAt(i, COLOR_FREE_CHARCOAL);
      headrest.setColorAt(i, COLOR_FREE_CHARCOAL);
    }

    pedestal.instanceMatrix.needsUpdate = true;
    cushion.instanceMatrix.needsUpdate = true;
    backrest.instanceMatrix.needsUpdate = true;
    headrest.instanceMatrix.needsUpdate = true;
    leftArm.instanceMatrix.needsUpdate = true;
    rightArm.instanceMatrix.needsUpdate = true;

    if (cushion.instanceColor) cushion.instanceColor.needsUpdate = true;
    if (backrest.instanceColor) backrest.instanceColor.needsUpdate = true;
    if (headrest.instanceColor) headrest.instanceColor.needsUpdate = true;
  }, []);

  useFrame((state, delta) => {
    const cushion = cushionRef.current;
    const backrest = backrestRef.current;
    const headrest = headrestRef.current;
    if (!cushion || !backrest || !headrest) return;

    const store = useBookingStore.getState();
    const selectedSet = new Set(store.selectedSeats);
    const takenSet = new Set(store.takenSeats);
    const hoveredId = store.hoveredSeatId;
    const is2D = store.viewMode === '2d';

    const t = state.clock.elapsedTime;
    const lerpSpeed = Math.min(1, delta * 10);
    let matricesDirty = false;

    for (let i = 0; i < SEAT_COUNT; i++) {
      const seat = SEATS[i];
      const isSelected = selectedSet.has(seat.id);
      const isTaken = takenSet.has(seat.id);
      const isHovered = is2D && hoveredId === seat.id && !isTaken;

      const targetHidden = isSelected ? 1 : 0;
      const hiddenChanged = hiddenScaleRef.current[i] !== targetHidden;
      if (hiddenChanged) {
        hiddenScaleRef.current[i] = targetHidden;
        matricesDirty = true;
      }

      if (isHovered) {
        TEMP_COLOR.copy(COLOR_HOVERED_BLUE);
      } else if (isTaken) {
        TEMP_COLOR.copy(COLOR_TAKEN_GRAY);
      } else {
        TEMP_COLOR.copy(COLOR_FREE_CHARCOAL);
      }

      const cachedColor = colorCacheRef.current[i];
      cachedColor.lerp(TEMP_COLOR, lerpSpeed);
      cushion.setColorAt(i, cachedColor);
      backrest.setColorAt(i, cachedColor);
      headrest.setColorAt(i, cachedColor);

      const targetLift = is2D && isHovered ? 0.045 : 0;
      const currentLift = liftValuesRef.current[i];
      const nextLift = THREE.MathUtils.lerp(currentLift, targetLift, lerpSpeed);

      if (hiddenChanged || Math.abs(nextLift - currentLift) > 0.0005) {
        liftValuesRef.current[i] = nextLift;
        matricesDirty = true;

        const [sx, sy, sz] = seat.position;
        const rotY = seat.rotationY;
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);
        const scaleVal = targetHidden === 1 ? 0 : 1;

        const updatePart = (
          mesh: THREE.InstancedMesh,
          lx: number,
          ly: number,
          lz: number,
          rx: number,
        ) => {
          const wx = sx + lx * cos + lz * sin;
          const wz = sz - lx * sin + lz * cos;
          TEMP_OBJ.position.set(wx, sy + ly + nextLift, wz);
          TEMP_OBJ.rotation.set(rx, rotY, 0);
          TEMP_OBJ.scale.set(scaleVal, scaleVal, scaleVal);
          TEMP_OBJ.updateMatrix();
          mesh.setMatrixAt(i, TEMP_OBJ.matrix);
        };

        updatePart(cushion, 0, 0.32, -0.02, 0.05);
        updatePart(backrest, 0, 0.62, 0.24, -0.14);
        updatePart(headrest, 0, 0.9, 0.26, -0.08);
      }
    }

    if (cushion.instanceColor) cushion.instanceColor.needsUpdate = true;
    if (backrest.instanceColor) backrest.instanceColor.needsUpdate = true;
    if (headrest.instanceColor) headrest.instanceColor.needsUpdate = true;

    if (matricesDirty) {
      cushion.instanceMatrix.needsUpdate = true;
      backrest.instanceMatrix.needsUpdate = true;
      headrest.instanceMatrix.needsUpdate = true;
    }

    if (selectedGroupRef.current) {
      selectedGroupRef.current.position.y = is2D ? 0.07 + Math.sin(t * 2.5) * 0.018 : 0;
    }
    if (overheadRingGroupRef.current) {
      overheadRingGroupRef.current.visible = is2D || state.camera.position.y > 12;
    }
  });

  const selectedSeatObjects = useMemo(
    () =>
      selectedSeats
        .map((id) => SEAT_BY_ID[id])
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [selectedSeats],
  );

  return (
    <group name="cinema-seats">
      {/* Matte Steel Pedestals */}
      <instancedMesh ref={pedestalRef} args={[undefined, undefined, SEAT_COUNT]}>
        <boxGeometry args={[0.18, 0.32, 0.22]} />
        <meshStandardMaterial color="#121216" roughness={0.68} metalness={0.35} />
      </instancedMesh>

      {/* Free & Taken Chairs: Matte Velvet (#26262b, roughness=0.75, metalness=0.08) */}
      <instancedMesh
        ref={cushionRef}
        args={[cushionGeo, undefined, SEAT_COUNT]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.75} metalness={0.08} />
      </instancedMesh>

      <instancedMesh
        ref={backrestRef}
        args={[backrestGeo, undefined, SEAT_COUNT]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.75} metalness={0.08} />
      </instancedMesh>

      <instancedMesh
        ref={headrestRef}
        args={[headrestGeo, undefined, SEAT_COUNT]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.75} metalness={0.08} />
      </instancedMesh>

      {/* Plush Rounded Armrests */}
      <instancedMesh ref={leftArmRef} args={[armGeo, undefined, SEAT_COUNT]}>
        <meshStandardMaterial color="#1e1e24" roughness={0.68} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={rightArmRef} args={[armGeo, undefined, SEAT_COUNT]}>
        <meshStandardMaterial color="#1e1e24" roughness={0.68} metalness={0.1} />
      </instancedMesh>

      {/* Selected Seats: Vibrant Matte-Glow Blue (#2563eb, emissive #1d4ed8, emissiveIntensity=0.45) */}
      <group ref={selectedGroupRef}>
        {selectedSeatObjects.map((seat) => (
          <group
            key={`selected-${seat.id}`}
            position={seat.position}
            rotation={[0, seat.rotationY, 0]}
          >
            <mesh geometry={cushionGeo} position={[0, 0.32, -0.02]} rotation={[0.05, 0, 0]} castShadow>
              <meshStandardMaterial
                color="#2563eb"
                emissive="#1d4ed8"
                emissiveIntensity={0.45}
                roughness={0.75}
                metalness={0.08}
              />
            </mesh>
            <mesh geometry={backrestGeo} position={[0, 0.62, 0.24]} rotation={[-0.14, 0, 0]} castShadow>
              <meshStandardMaterial
                color="#2563eb"
                emissive="#1d4ed8"
                emissiveIntensity={0.45}
                roughness={0.75}
                metalness={0.08}
              />
            </mesh>
            <mesh geometry={headrestGeo} position={[0, 0.9, 0.26]} rotation={[-0.08, 0, 0]} castShadow>
              <meshStandardMaterial
                color="#2563eb"
                emissive="#1d4ed8"
                emissiveIntensity={0.45}
                roughness={0.75}
                metalness={0.08}
              />
            </mesh>

            {/* Floor halo visible in 2D and overhead reveal beat */}
          </group>
        ))}
      </group>

      <group ref={overheadRingGroupRef}>
        {selectedSeatObjects.map((seat) => (
          <mesh
            key={`ring-${seat.id}`}
            position={[seat.position[0], seat.position[1] + 0.03, seat.position[2]]}
            rotation={[-Math.PI / 2, 0, seat.rotationY]}
          >
            <ringGeometry args={[0.32, 0.39, 32]} />
            <meshBasicMaterial
              color="#3b82f6"
              transparent
              opacity={0.95}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
