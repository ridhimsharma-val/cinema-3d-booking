import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SEATS, SEAT_BY_ID } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

const SEAT_COUNT = SEATS.length;

// Phase 3 palette:
// - free seats: dark charcoal velvet
// - takenSeats: muted dark gray
// - selectedSeats: rich glowing blue (#2563eb)
const COLOR_FREE_CHARCOAL = new THREE.Color('#1d1f27');
const COLOR_TAKEN_GRAY = new THREE.Color('#34363f');
const COLOR_SELECTED_BLUE = new THREE.Color('#2563eb');
const COLOR_HOVERED_BLUE = new THREE.Color('#3b82f6');

const LED_OFF = new THREE.Color('#111218');
const LED_SELECTED = new THREE.Color('#3b82f6');
const LED_HOVERED = new THREE.Color('#93c5fd');

const TEMP_COLOR = new THREE.Color();
const TEMP_LED_COLOR = new THREE.Color();
const TEMP_OBJ = new THREE.Object3D();

/**
 * Plush beveled cushion geometry with rounded corners.
 */
function createPlushCushionGeometry(): THREE.BufferGeometry {
  const w = 0.31;
  const d = 0.26;
  const r = 0.055;
  const shape = new THREE.Shape();

  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ergonomic curved backrest cradling the viewer toward -Z (screen direction).
 */
function createCurvedBackrestGeometry(): THREE.BufferGeometry {
  const w = 0.31;
  const depth = 0.095;
  const shape = new THREE.Shape();

  shape.moveTo(-w, 0.045);
  shape.quadraticCurveTo(0, -0.03, w, 0.045);
  shape.lineTo(w, 0.045 - depth);
  shape.quadraticCurveTo(0, -0.03 - depth, -w, 0.045 - depth);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export function CinemaSeats() {
  const pedestalRef = useRef<THREE.InstancedMesh>(null);
  const cushionRef = useRef<THREE.InstancedMesh>(null);
  const backrestRef = useRef<THREE.InstancedMesh>(null);
  const headrestRef = useRef<THREE.InstancedMesh>(null);
  const leftArmRef = useRef<THREE.InstancedMesh>(null);
  const rightArmRef = useRef<THREE.InstancedMesh>(null);
  const ledStripRef = useRef<THREE.InstancedMesh>(null);
  const selectedGlowGroupRef = useRef<THREE.Group>(null);

  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const viewMode = useBookingStore((s) => s.viewMode);

  const cushionGeo = useMemo(() => createPlushCushionGeometry(), []);
  const backrestGeo = useMemo(() => createCurvedBackrestGeometry(), []);

  useEffect(() => {
    return () => {
      cushionGeo.dispose();
      backrestGeo.dispose();
    };
  }, [cushionGeo, backrestGeo]);

  const liftValuesRef = useRef<Float32Array>(new Float32Array(SEAT_COUNT));
  const colorCacheRef = useRef<THREE.Color[]>(
    SEATS.map(() => COLOR_FREE_CHARCOAL.clone()),
  );
  const ledCacheRef = useRef<THREE.Color[]>(SEATS.map(() => LED_OFF.clone()));

  useEffect(() => {
    const pedestal = pedestalRef.current;
    const cushion = cushionRef.current;
    const backrest = backrestRef.current;
    const headrest = headrestRef.current;
    const leftArm = leftArmRef.current;
    const rightArm = rightArmRef.current;
    const led = ledStripRef.current;

    if (!pedestal || !cushion || !backrest || !headrest || !leftArm || !rightArm || !led) {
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

      setLocalTransform(pedestal, 0, 0.17, 0.05);
      setLocalTransform(cushion, 0, 0.39, -0.02, 0.06);
      setLocalTransform(backrest, 0, 0.77, 0.25, -0.15);
      setLocalTransform(headrest, 0, 1.11, 0.28, -0.08);
      setLocalTransform(leftArm, -0.37, 0.56, 0.03);
      setLocalTransform(rightArm, 0.37, 0.56, 0.03);
      setLocalTransform(led, 0, 1.21, 0.23, -0.08);

      cushion.setColorAt(i, COLOR_FREE_CHARCOAL);
      backrest.setColorAt(i, COLOR_FREE_CHARCOAL);
      headrest.setColorAt(i, COLOR_FREE_CHARCOAL);
      led.setColorAt(i, LED_OFF);
    }

    pedestal.instanceMatrix.needsUpdate = true;
    cushion.instanceMatrix.needsUpdate = true;
    backrest.instanceMatrix.needsUpdate = true;
    headrest.instanceMatrix.needsUpdate = true;
    leftArm.instanceMatrix.needsUpdate = true;
    rightArm.instanceMatrix.needsUpdate = true;
    led.instanceMatrix.needsUpdate = true;

    if (cushion.instanceColor) cushion.instanceColor.needsUpdate = true;
    if (backrest.instanceColor) backrest.instanceColor.needsUpdate = true;
    if (headrest.instanceColor) headrest.instanceColor.needsUpdate = true;
    if (led.instanceColor) led.instanceColor.needsUpdate = true;
  }, []);

  useFrame((state, delta) => {
    const cushion = cushionRef.current;
    const backrest = backrestRef.current;
    const headrest = headrestRef.current;
    const led = ledStripRef.current;
    if (!cushion || !backrest || !headrest || !led) return;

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

      if (isSelected) {
        TEMP_COLOR.copy(COLOR_SELECTED_BLUE);
      } else if (isHovered) {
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

      if (isSelected) {
        TEMP_LED_COLOR.copy(LED_SELECTED);
      } else if (isHovered) {
        TEMP_LED_COLOR.copy(LED_HOVERED);
      } else {
        TEMP_LED_COLOR.copy(LED_OFF);
      }
      const cachedLed = ledCacheRef.current[i];
      cachedLed.lerp(TEMP_LED_COLOR, lerpSpeed);
      led.setColorAt(i, cachedLed);

      const targetLift = is2D && isSelected ? 0.08 : is2D && isHovered ? 0.045 : 0;
      const currentLift = liftValuesRef.current[i];
      const nextLift = THREE.MathUtils.lerp(currentLift, targetLift, lerpSpeed);

      if (Math.abs(nextLift - currentLift) > 0.0005) {
        liftValuesRef.current[i] = nextLift;
        matricesDirty = true;

        const [sx, sy, sz] = seat.position;
        const rotY = seat.rotationY;
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);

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
          TEMP_OBJ.scale.set(1, 1, 1);
          TEMP_OBJ.updateMatrix();
          mesh.setMatrixAt(i, TEMP_OBJ.matrix);
        };

        updatePart(cushion, 0, 0.39, -0.02, 0.06);
        updatePart(backrest, 0, 0.77, 0.25, -0.15);
        updatePart(headrest, 0, 1.11, 0.28, -0.08);
        updatePart(led, 0, 1.21, 0.23, -0.08);
      }
    }

    if (cushion.instanceColor) cushion.instanceColor.needsUpdate = true;
    if (backrest.instanceColor) backrest.instanceColor.needsUpdate = true;
    if (headrest.instanceColor) headrest.instanceColor.needsUpdate = true;
    if (led.instanceColor) led.instanceColor.needsUpdate = true;

    if (matricesDirty) {
      cushion.instanceMatrix.needsUpdate = true;
      backrest.instanceMatrix.needsUpdate = true;
      headrest.instanceMatrix.needsUpdate = true;
      led.instanceMatrix.needsUpdate = true;
    }

    if (selectedGlowGroupRef.current) {
      selectedGlowGroupRef.current.visible = is2D;
      selectedGlowGroupRef.current.position.y = Math.sin(t * 2.5) * 0.022;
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
      {/* Steel Pedestal */}
      <instancedMesh ref={pedestalRef} args={[undefined, undefined, SEAT_COUNT]}>
        <boxGeometry args={[0.18, 0.34, 0.24]} />
        <meshStandardMaterial color="#121318" roughness={0.6} metalness={0.5} />
      </instancedMesh>

      {/* Plush Sculpted Velvet Cushion */}
      <instancedMesh
        ref={cushionRef}
        args={[cushionGeo, undefined, SEAT_COUNT]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.88} metalness={0.05} />
      </instancedMesh>

      {/* Curved Ergonomic Velvet Backrest */}
      <instancedMesh
        ref={backrestRef}
        args={[backrestGeo, undefined, SEAT_COUNT]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.88} metalness={0.05} />
      </instancedMesh>

      {/* Headrest Bolster */}
      <instancedMesh ref={headrestRef} args={[undefined, undefined, SEAT_COUNT]}>
        <boxGeometry args={[0.52, 0.17, 0.14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.84} metalness={0.06} />
      </instancedMesh>

      {/* Matte Leather Armrests */}
      <instancedMesh ref={leftArmRef} args={[undefined, undefined, SEAT_COUNT]}>
        <boxGeometry args={[0.09, 0.11, 0.54]} />
        <meshStandardMaterial color="#14151b" roughness={0.55} metalness={0.22} />
      </instancedMesh>
      <instancedMesh ref={rightArmRef} args={[undefined, undefined, SEAT_COUNT]}>
        <boxGeometry args={[0.09, 0.11, 0.54]} />
        <meshStandardMaterial color="#14151b" roughness={0.55} metalness={0.22} />
      </instancedMesh>

      {/* Headrest Rim LED Indicator */}
      <instancedMesh ref={ledStripRef} args={[undefined, undefined, SEAT_COUNT]}>
        <boxGeometry args={[0.46, 0.022, 0.03]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      {/* Rich Glowing #2563eb Halo & Backrest Rim for Selected Seats */}
      <group ref={selectedGlowGroupRef} visible={viewMode === '2d'}>
        {selectedSeatObjects.map((seat) => (
          <group
            key={`glow-${seat.id}`}
            position={seat.position}
            rotation={[0, seat.rotationY, 0]}
          >
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.38, 0.48, 32]} />
              <meshBasicMaterial
                color="#2563eb"
                transparent
                opacity={0.92}
                side={THREE.DoubleSide}
              />
            </mesh>
            <pointLight
              position={[0, 0.9, -0.15]}
              color="#2563eb"
              intensity={1.6}
              distance={2.6}
              decay={2}
            />
          </group>
        ))}
      </group>
    </group>
  );
}
