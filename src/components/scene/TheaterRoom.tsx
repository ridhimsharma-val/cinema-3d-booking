import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROWS, THEATER_DIMENSIONS } from '../../data/theaterLayout';

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  letterSpacing: number,
  mode: 'fill' | 'stroke',
) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + letterSpacing * Math.max(0, chars.length - 1);
  let cursorX = centerX - totalWidth / 2;

  ctx.save();
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    if (mode === 'fill') {
      ctx.fillText(ch, cursorX, y);
    } else {
      ctx.strokeText(ch, cursorX, y);
    }
    cursorX += widths[idx] + letterSpacing;
  });
  ctx.restore();
}

function createDoomsdayFallbackTexture(): THREE.CanvasTexture {
  const W = 1920;
  const H = 800;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = W / 2;
    const cy = H * 0.48;

    // 1. Deep charcoal-black base gradient
    const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1080);
    baseGrad.addColorStop(0, '#0d1912');
    baseGrad.addColorStop(0.42, '#09100d');
    baseGrad.addColorStop(1, '#040506');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Backlit emerald cathedral/gothic arched window panels
    const panelSpecs = [
      { x: cx - 340, w: 120, topY: 165, botY: 710, intensity: 0.45 },
      { x: cx - 185, w: 145, topY: 95, botY: 730, intensity: 0.78 },
      { x: cx, w: 175, topY: 55, botY: 745, intensity: 0.96 },
      { x: cx + 185, w: 145, topY: 95, botY: 730, intensity: 0.78 },
      { x: cx + 340, w: 120, topY: 165, botY: 710, intensity: 0.45 },
    ];

    for (const p of panelSpecs) {
      const left = p.x - p.w / 2;
      const right = p.x + p.w / 2;
      const springY = p.topY + p.w * 0.68;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(left, p.botY);
      ctx.lineTo(left, springY);
      ctx.quadraticCurveTo(left, p.topY + 26, p.x, p.topY);
      ctx.quadraticCurveTo(right, p.topY + 26, right, springY);
      ctx.lineTo(right, p.botY);
      ctx.closePath();
      ctx.clip();

      const winGrad = ctx.createLinearGradient(p.x, p.topY, p.x, p.botY);
      winGrad.addColorStop(0, `rgba(134, 239, 172, ${0.42 * p.intensity})`);
      winGrad.addColorStop(0.26, `rgba(74, 222, 128, ${0.72 * p.intensity})`);
      winGrad.addColorStop(0.62, `rgba(22, 101, 52, ${0.88 * p.intensity})`);
      winGrad.addColorStop(1, 'rgba(6, 20, 12, 0.95)');
      ctx.fillStyle = winGrad;
      ctx.fillRect(left, p.topY, p.w, p.botY - p.topY);

      // Subtle stained-glass gothic tracery ribs inside each arched lancet
      ctx.strokeStyle = 'rgba(5, 8, 7, 0.85)';
      ctx.lineWidth = 4;
      for (const ribX of [p.x - p.w * 0.18, p.x + p.w * 0.18]) {
        ctx.beginPath();
        ctx.moveTo(ribX, p.topY + 28);
        ctx.lineTo(ribX, p.botY);
        ctx.stroke();
      }
      for (let barY = springY + 45; barY < p.botY; barY += 82) {
        ctx.beginPath();
        ctx.moveTo(left, barY);
        ctx.lineTo(right, barY);
        ctx.stroke();
      }
      ctx.restore();

      // Dark stone lancet mullion outline
      ctx.strokeStyle = '#070909';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(left, p.botY);
      ctx.lineTo(left, springY);
      ctx.quadraticCurveTo(left, p.topY + 26, p.x, p.topY);
      ctx.quadraticCurveTo(right, p.topY + 26, right, springY);
      ctx.lineTo(right, p.botY);
      ctx.stroke();
    }

    // 3. Soft emerald atmospheric light wash & god-rays
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const aura = ctx.createRadialGradient(cx, H * 0.44, 30, cx, H * 0.44, 620);
    aura.addColorStop(0, 'rgba(74, 222, 128, 0.34)');
    aura.addColorStop(0.45, 'rgba(22, 101, 52, 0.24)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // 4. Giant subtle metallic "A" silhouette beams across the frame
    const drawBeam = (
      p1: [number, number],
      p2: [number, number],
      p3: [number, number],
      p4: [number, number],
      rimSide: 'inner-left' | 'inner-right' | 'top',
    ) => {
      const midX = (p1[0] + p2[0] + p3[0] + p4[0]) / 4;
      const midY = (p1[1] + p2[1] + p3[1] + p4[1]) / 4;
      const metalGrad = ctx.createLinearGradient(midX - 180, midY - 220, midX + 180, midY + 220);
      metalGrad.addColorStop(0, '#141918');
      metalGrad.addColorStop(0.45, '#1d2422');
      metalGrad.addColorStop(0.52, '#0d1110');
      metalGrad.addColorStop(1, '#090b0c');

      ctx.save();
      ctx.fillStyle = metalGrad;
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.lineTo(p4[0], p4[1]);
      ctx.closePath();
      ctx.fill();

      // Subtle emerald rim-light catching the metallic bevel
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.38)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (rimSide === 'inner-left') {
        ctx.moveTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
      } else if (rimSide === 'inner-right') {
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p4[0], p4[1]);
      } else {
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
      }
      ctx.stroke();
      ctx.restore();
    };

    // Giant "A" crossbar behind the title lockup
    drawBeam([cx - 330, 492], [cx + 330, 492], [cx + 375, 578], [cx - 375, 578], 'top');
    // Left giant diagonal beam of the "A" silhouette
    drawBeam([cx - 95, -20], [cx + 15, -20], [cx - 320, 820], [cx - 500, 820], 'inner-left');
    // Right giant diagonal beam of the "A" silhouette
    drawBeam([cx - 15, -20], [cx + 95, -20], [cx + 500, 820], [cx + 320, 820], 'inner-right');

    // Subtle dark metallic framing pillars at outer left & right
    ctx.fillStyle = 'rgba(7, 9, 10, 0.72)';
    ctx.fillRect(0, 0, 220, H);
    ctx.fillRect(W - 220, 0, 220, H);

    // Subtle glowing emerald particles drifting in foreground mist
    for (let i = 0; i < 65; i++) {
      const px = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * W;
      const py = Math.abs((Math.sin(i * 71.17) * 19341.123) % 1) * H;
      const r = 1 + (i % 2) * 1.1;
      ctx.fillStyle = `rgba(134, 239, 172, ${0.14 + (i % 4) * 0.08})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Crisp soft dark vignette around all 4 edges
    const vig = ctx.createRadialGradient(cx, H * 0.49, 320, cx, H * 0.5, 1020);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.55, 'rgba(4, 6, 6, 0.35)');
    vig.addColorStop(0.84, 'rgba(4, 5, 6, 0.78)');
    vig.addColorStop(1, 'rgba(3, 4, 5, 0.96)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    const edgeTop = ctx.createLinearGradient(0, 0, 0, 140);
    edgeTop.addColorStop(0, 'rgba(3, 4, 5, 0.92)');
    edgeTop.addColorStop(1, 'rgba(3, 4, 5, 0)');
    ctx.fillStyle = edgeTop;
    ctx.fillRect(0, 0, W, 140);

    const edgeBot = ctx.createLinearGradient(0, H - 150, 0, H);
    edgeBot.addColorStop(0, 'rgba(3, 4, 5, 0)');
    edgeBot.addColorStop(1, 'rgba(3, 4, 5, 0.94)');
    ctx.fillStyle = edgeBot;
    ctx.fillRect(0, H - 150, W, 150);

    // Subtle dark readability backing scrim directly behind center lockup
    const titleScrim = ctx.createRadialGradient(cx, 415, 20, cx, 415, 420);
    titleScrim.addColorStop(0, 'rgba(4, 7, 6, 0.58)');
    titleScrim.addColorStop(1, 'rgba(4, 7, 6, 0)');
    ctx.fillStyle = titleScrim;
    ctx.fillRect(cx - 460, 220, 920, 360);

    // 6. Center Badge: small crisp red "MARVEL STUDIOS" rectangle
    const badgeW = 248;
    const badgeH = 38;
    const badgeX = cx - badgeW / 2;
    const badgeY = 266;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 12;
    const redGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + badgeH);
    redGrad.addColorStop(0, '#ef4444');
    redGrad.addColorStop(0.5, '#dc2626');
    redGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = redGrad;
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(badgeX + 0.5, badgeY + 0.5, badgeW - 1, badgeH - 1);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, 'MARVEL STUDIOS', cx, badgeY + badgeH / 2 + 1, 3.2, 'fill');
    ctx.restore();

    // 7. Bold beveled metallic-silver "AVENGERS" lettering with subtle green rim lighting
    ctx.save();
    ctx.font = '900 112px "Arial Black", "Impact", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const titleY = 398;
    const titleTracking = 11;

    // Outer emerald rim glow behind letters
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.6)';
    ctx.lineWidth = 4.5;
    ctx.shadowColor = 'rgba(74, 222, 128, 0.72)';
    ctx.shadowBlur = 22;
    drawTrackedText(ctx, 'AVENGERS', cx, titleY, titleTracking, 'stroke');
    ctx.restore();

    // Deep dark extrusion shadow for 3D bevel weight
    ctx.save();
    ctx.fillStyle = '#070a09';
    drawTrackedText(ctx, 'AVENGERS', cx, titleY + 5, titleTracking, 'fill');
    ctx.restore();

    // Metallic chrome/silver beveled gradient face
    const silverGrad = ctx.createLinearGradient(0, titleY - 56, 0, titleY + 56);
    silverGrad.addColorStop(0, '#f8fafc');
    silverGrad.addColorStop(0.28, '#cbd5e1');
    silverGrad.addColorStop(0.48, '#64748b');
    silverGrad.addColorStop(0.54, '#e2e8f0');
    silverGrad.addColorStop(0.84, '#94a3b8');
    silverGrad.addColorStop(1, '#475569');
    ctx.fillStyle = silverGrad;
    drawTrackedText(ctx, 'AVENGERS', cx, titleY, titleTracking, 'fill');

    // Crisp silver-green specular rim stroke on letter edges
    ctx.strokeStyle = 'rgba(226, 252, 237, 0.68)';
    ctx.lineWidth = 1.6;
    drawTrackedText(ctx, 'AVENGERS', cx, titleY - 0.5, titleTracking, 'stroke');
    ctx.restore();

    // 8. Sleek glowing green "DOOMSDAY" subtitle + underline directly beneath
    const subY = 486;
    ctx.save();
    ctx.font = '700 44px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';
    const subGrad = ctx.createLinearGradient(0, subY - 22, 0, subY + 22);
    subGrad.addColorStop(0, '#bbf7d0');
    subGrad.addColorStop(0.5, '#4ade80');
    subGrad.addColorStop(1, '#16a34a');
    ctx.fillStyle = subGrad;
    ctx.shadowColor = 'rgba(74, 222, 128, 0.85)';
    ctx.shadowBlur = 24;
    drawTrackedText(ctx, 'DOOMSDAY', cx, subY, 20, 'fill');
    ctx.restore();

    // Glowing emerald underline bar centered directly beneath DOOMSDAY
    const lineY = 524;
    const lineW = 560;
    const lineGrad = ctx.createLinearGradient(cx - lineW / 2, lineY, cx + lineW / 2, lineY);
    lineGrad.addColorStop(0, 'rgba(22, 101, 52, 0)');
    lineGrad.addColorStop(0.18, 'rgba(22, 101, 52, 0.85)');
    lineGrad.addColorStop(0.5, '#86efac');
    lineGrad.addColorStop(0.82, 'rgba(22, 101, 52, 0.85)');
    lineGrad.addColorStop(1, 'rgba(22, 101, 52, 0)');

    ctx.save();
    ctx.shadowColor = 'rgba(74, 222, 128, 0.85)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = lineGrad;
    ctx.fillRect(cx - lineW / 2, lineY, lineW, 3);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function DoomsdayScreenMesh({ geometry }: { geometry: THREE.BufferGeometry }) {
  const fallbackTexture = useMemo(() => createDoomsdayFallbackTexture(), []);
  const [loadedTexture, setLoadedTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();

    loader.load(
      '/doomsday.jpg',
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        setLoadedTexture(tex);
      },
      undefined,
      () => {
        // /doomsday.jpg missing or unavailable: keep procedural CanvasTexture fallback
      },
    );

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      fallbackTexture.dispose();
    };
  }, [fallbackTexture]);

  useEffect(() => {
    return () => {
      loadedTexture?.dispose();
    };
  }, [loadedTexture]);

  const activeTexture = loadedTexture ?? fallbackTexture;

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        map={activeTexture}
        emissiveMap={activeTexture}
        emissive="#ffffff"
        emissiveIntensity={1.65}
        roughness={0.35}
        metalness={0.02}
        toneMapped={true}
      />
    </mesh>
  );
}

const CEILING_Y = THEATER_DIMENSIONS.roomHeight;
const ROOM_CENTER_Z = -1.9;
// Stop vertical LED strips 1.25 units in front of the screen wall so dark screen alcove corners read cleanly
const LED_STRIP_Z_START = THEATER_DIMENSIONS.screenZ + 1.25;
const LED_STRIP_SPACING = 0.45;
const LED_STRIP_COUNT_PER_SIDE = 31;
const SPEAKER_INTERVAL_INDICES = [6, 13, 20, 27] as const;

export function TheaterRoom() {
  const ledStripMeshRef = useRef<THREE.InstancedMesh>(null);
  const ceilingPinMeshRef = useRef<THREE.InstancedMesh>(null);
  const stageLightRef = useRef<THREE.PointLight>(null);
  const ceilingGroupRef = useRef<THREE.Group>(null);
  const ceilingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pinLightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const screenGeo = useMemo(
    () =>
      new THREE.PlaneGeometry(
        THEATER_DIMENSIONS.screenWidth,
        THEATER_DIMENSIONS.screenHeight,
      ),
    [],
  );

  const prosceniumGeo = useMemo(
    () =>
      new THREE.PlaneGeometry(
        THEATER_DIMENSIONS.screenWidth + 0.3,
        THEATER_DIMENSIONS.screenHeight + 0.26,
      ),
    [],
  );

  useEffect(() => {
    return () => {
      screenGeo.dispose();
      prosceniumGeo.dispose();
    };
  }, [screenGeo, prosceniumGeo]);

  const halfWidth = THEATER_DIMENSIONS.roomWidth / 2;

  useEffect(() => {
    const mesh = ledStripMeshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    let idx = 0;

    for (const side of [-1, 1]) {
      for (let i = 0; i < LED_STRIP_COUNT_PER_SIDE; i++) {
        const zPos = LED_STRIP_Z_START + i * LED_STRIP_SPACING;
        dummy.position.set(side * (halfWidth - 0.018), CEILING_Y / 2, zPos);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx++, dummy.matrix);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
  }, [halfWidth]);

  const speakerPositionsZ = useMemo(
    () =>
      SPEAKER_INTERVAL_INDICES.map(
        (stripIdx) => LED_STRIP_Z_START + (stripIdx + 0.5) * LED_STRIP_SPACING,
      ),
    [],
  );

  // 4 grazing wall LED pointLights along both left and right walls right next to the vertical strips
  const wallPointLightPositions = useMemo(() => {
    const zs = [-6.4, -2.8, 0.5, 3.6];
    const ys = [2.8, 3.4, 4.0, 4.6];
    const list: Array<[number, number, number]> = [];
    for (const side of [-1, 1]) {
      zs.forEach((z, idx) => {
        list.push([side * (halfWidth - 0.45), ys[idx], z]);
      });
    }
    return list;
  }, [halfWidth]);

  // 3 soft warm downward lights spaced across front stage, 2.1-unit front walkway & center aisle entrance
  const walkwayWarmLights = useMemo(
    () =>
      [
        [-3.6, 2.8, THEATER_DIMENSIONS.stageFrontZ + 0.9],
        [0, 3.0, THEATER_DIMENSIONS.stageFrontZ + 1.3],
        [3.6, 2.8, THEATER_DIMENSIONS.stageFrontZ + 0.9],
      ] as Array<[number, number, number]>,
    [],
  );

  const ceilingPinLightCoords = useMemo(() => {
    const xs = [-4.8, -2.4, 0.0, 2.4, 4.8];
    const zs = [-8.7, -7.7, -6.2, -4.0, -1.6, 1.0, 3.4];
    const list: Array<[number, number]> = [];
    for (const z of zs) {
      for (const x of xs) {
        list.push([x, z]);
      }
    }
    return list;
  }, []);

  useEffect(() => {
    const mesh = ceilingPinMeshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    ceilingPinLightCoords.forEach(([xPos, zPos], idx) => {
      dummy.position.set(xPos, CEILING_Y - 0.02, zPos);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [ceilingPinLightCoords]);

  const rowTiers = useMemo(() => {
    return ROWS.map((rowLabel, rowIndex) => {
      const y = THEATER_DIMENSIONS.baseTierY + rowIndex * THEATER_DIMENSIONS.tierRiseY;
      const seatBaseZ = THEATER_DIMENSIONS.baseRowZ + rowIndex * THEATER_DIMENSIONS.rowPitchZ;
      return { rowLabel, rowIndex, y, seatBaseZ };
    });
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const shimmer = 0.96 + Math.sin(t * 1.3) * 0.025 + Math.sin(t * 3.1) * 0.015;
    if (stageLightRef.current) {
      stageLightRef.current.intensity = 1.25 * shimmer;
    }

    // Fade ceiling & ceiling pin-lights smoothly from 0 -> 1 once camera drops below ceiling height
    const camY = state.camera.position.y;
    const ceilingFade = THREE.MathUtils.clamp((CEILING_Y - camY) / 1.8, 0, 1);

    if (ceilingGroupRef.current) {
      ceilingGroupRef.current.visible = ceilingFade > 0.01;
    }
    if (ceilingMatRef.current) {
      ceilingMatRef.current.opacity = ceilingFade;
    }
    if (pinLightMatRef.current) {
      pinLightMatRef.current.opacity = ceilingFade;
      pinLightMatRef.current.emissiveIntensity = 3.0 * ceilingFade;
    }
  });

  return (
    <group name="theater-room">
      {/* Warm Dark Carpeted Floor & Tighter Front Walkway (color="#24211e", roughness={0.85}) */}
      <mesh position={[0, -0.05, ROOM_CENTER_Z]} receiveShadow>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth, 0.1, THEATER_DIMENSIONS.roomDepth]} />
        <meshStandardMaterial color="#24211e" roughness={0.85} metalness={0.04} />
      </mesh>

      {/* Defined Raised Front Stage Platform (#1f1f23, roughness=0.55) + Crisp Front Lip/Step */}
      <mesh position={[0, 0.18, THEATER_DIMENSIONS.stageFrontZ - 1.15]} receiveShadow>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth - 0.4, 0.36, 2.0]} />
        <meshStandardMaterial color="#1f1f23" roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.09, THEATER_DIMENSIONS.stageFrontZ - 0.1]} receiveShadow>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth - 0.4, 0.18, 0.24]} />
        <meshStandardMaterial color="#27272c" roughness={0.5} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.365, THEATER_DIMENSIONS.stageFrontZ - 0.22]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth - 0.42, 0.025, 0.05]} />
        <meshStandardMaterial color="#34343c" roughness={0.45} metalness={0.15} />
      </mesh>

      {/* Subtle Warm Floor-Level Step Light Along Front Lip of Stage Step */}
      <mesh position={[0, 0.015, THEATER_DIMENSIONS.stageFrontZ + 0.03]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth - 0.6, 0.02, 0.035]} />
        <meshStandardMaterial
          color="#ffdca8"
          emissive="#ffdca8"
          emissiveIntensity={1.2}
        />
      </mesh>

      {/* 3 Soft Warm Downward Walkway Lights Illuminating Stage, Front Aisle & Center Aisle */}
      {walkwayWarmLights.map(([wx, wy, wz], idx) => (
        <pointLight
          key={`walkway-warm-${idx}`}
          position={[wx, wy, wz]}
          color="#ffdfb0"
          intensity={2.8}
          distance={16}
          decay={2}
        />
      ))}

      {/* Soft Cool Emerald-Neutral Screen Bounce Fill Light in Front of the Screen */}
      <pointLight
        ref={stageLightRef}
        position={[0, 1.5, THEATER_DIMENSIONS.screenZ + 1.25]}
        color="#86efac"
        intensity={1.25}
        distance={14}
        decay={2}
      />

      {/* Matte-Black Acoustic Side Walls */}
      <mesh position={[-(halfWidth + 0.15), CEILING_Y / 2, ROOM_CENTER_Z]} receiveShadow>
        <boxGeometry args={[0.3, CEILING_Y + 0.6, THEATER_DIMENSIONS.roomDepth]} />
        <meshStandardMaterial color="#0b0b0d" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[halfWidth + 0.15, CEILING_Y / 2, ROOM_CENTER_Z]} receiveShadow>
        <boxGeometry args={[0.3, CEILING_Y + 0.6, THEATER_DIMENSIONS.roomDepth]} />
        <meshStandardMaterial color="#0b0b0d" roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Back Wall & Matte-Black Front Screen Wall */}
      <mesh position={[0, CEILING_Y / 2, 5.8]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth + 0.5, CEILING_Y + 0.6, 0.4]} />
        <meshStandardMaterial color="#070709" roughness={0.94} />
      </mesh>
      <mesh position={[0, CEILING_Y / 2, THEATER_DIMENSIONS.screenZ - 0.38]}>
        <boxGeometry args={[THEATER_DIMENSIONS.roomWidth + 0.5, CEILING_Y + 0.6, 0.4]} />
        <meshStandardMaterial color="#070709" roughness={0.94} />
      </mesh>

      {/* Single-Sided Downward Ceiling & Pin-Lights (transparent/invisible from overhead) */}
      <group ref={ceilingGroupRef}>
        <mesh position={[0, CEILING_Y, ROOM_CENTER_Z]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[THEATER_DIMENSIONS.roomWidth + 0.4, THEATER_DIMENSIONS.roomDepth]} />
          <meshStandardMaterial
            ref={ceilingMatRef}
            color="#050507"
            roughness={0.96}
            side={THREE.FrontSide}
            transparent
            opacity={0}
          />
        </mesh>

        {/* Ceiling pin-lights in one InstancedMesh so all fade together */}
        <instancedMesh
          ref={ceilingPinMeshRef}
          args={[undefined, undefined, ceilingPinLightCoords.length]}
        >
          <circleGeometry args={[0.075, 20]} />
          <meshStandardMaterial
            ref={pinLightMatRef}
            color="#fff2d6"
            emissive="#fff2d6"
            emissiveIntensity={3.0}
            toneMapped={false}
            side={THREE.FrontSide}
            transparent
            opacity={0}
          />
        </instancedMesh>
      </group>

      {/* Thin, Tightly Spaced Vertical Warm LED Strips (clear of top/bottom corners) */}
      <instancedMesh
        ref={ledStripMeshRef}
        args={[undefined, undefined, LED_STRIP_COUNT_PER_SIDE * 2]}
      >
        <boxGeometry args={[0.025, CEILING_Y - 0.14, 0.03]} />
        <meshStandardMaterial
          color="#fff3dc"
          emissive="#ffdca8"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Grazing Wall LED Glow PointLights Along Both Walls */}
      {wallPointLightPositions.map(([px, py, pz], idx) => (
        <pointLight
          key={`wall-graze-${idx}`}
          position={[px, py, pz]}
          color="#ffd79a"
          intensity={2.4}
          distance={12}
          decay={2}
        />
      ))}

      {/* Matte-Black Wall Speakers Recessed Flush Between LED Strips */}
      {[-1, 1].map((side) =>
        speakerPositionsZ.map((zPos, i) => (
          <group
            key={`speaker-${side}-${i}`}
            position={[side * (halfWidth - 0.01), 3.4 + i * 0.32, zPos]}
          >
            <mesh>
              <boxGeometry args={[0.04, 0.56, 0.26]} />
              <meshStandardMaterial color="#0b0b0d" roughness={0.88} metalness={0.12} />
            </mesh>
          </group>
        )),
      )}

      {/* Stepped Warm-Dark Carpeted Floor Risers (#24211e, roughness=0.85) without aisle light dashes */}
      {rowTiers.map(({ rowLabel, rowIndex, y, seatBaseZ }) => {
        const tierFrontZ = seatBaseZ - 0.48;
        const depth =
          rowIndex === ROWS.length - 1 ? 3.4 : THEATER_DIMENSIONS.rowPitchZ + 0.12;
        const centerZ = tierFrontZ + depth / 2;
        return (
          <group key={`tier-${rowLabel}`}>
            <mesh position={[0, y / 2 - 0.05, centerZ]} receiveShadow>
              <boxGeometry args={[THEATER_DIMENSIONS.roomWidth, y + 0.1, depth]} />
              <meshStandardMaterial color="#24211e" roughness={0.85} metalness={0.04} />
            </mesh>
            <mesh position={[0, y - 0.015, tierFrontZ + 0.02]}>
              <boxGeometry args={[THEATER_DIMENSIONS.roomWidth - 0.4, 0.03, 0.04]} />
              <meshStandardMaterial color="#1a1816" roughness={0.78} metalness={0.08} />
            </mesh>
          </group>
        );
      })}

      {/* Compact Architectural 2.39:1 Widescreen Mesh with Matte-Black Frame */}
      <group position={[0, THEATER_DIMENSIONS.screenCenterY, THEATER_DIMENSIONS.screenZ]}>
        <mesh geometry={prosceniumGeo} position={[0, 0, -0.05]}>
          <meshStandardMaterial color="#030305" roughness={0.96} metalness={0.04} />
        </mesh>

        <DoomsdayScreenMesh geometry={screenGeo} />
      </group>
    </group>
  );
}
