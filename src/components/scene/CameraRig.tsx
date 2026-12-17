import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import {
  THEATER_DIMENSIONS,
  getCameraPovForSeats,
} from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const LOOK_MATRIX = new THREE.Matrix4();
const BASE_QUAT = new THREE.Quaternion();
const OFFSET_EULER = new THREE.Euler(0, 0, 0, 'YXZ');
const OFFSET_QUAT = new THREE.Quaternion();
const TEMP_TARGET = new THREE.Vector3();

const MAX_YAW = Math.PI / 3; // ±60° horizontal look-around
const MIN_PITCH = -Math.PI / 12; // -15° vertical pitch
const MAX_PITCH = Math.PI / 12; // +15° vertical pitch

export function CameraRig() {
  const gl = useThree((s) => s.gl);

  const viewMode = useBookingStore((s) => s.viewMode);
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const activePreviewSeatId = useBookingStore((s) => s.activePreviewSeatId);
  const lookResetToken = useBookingStore((s) => s.lookResetToken);

  const rigPos = useRef({
    x: THEATER_DIMENSIONS.overheadCameraPos[0],
    y: THEATER_DIMENSIONS.overheadCameraPos[1],
    z: THEATER_DIMENSIONS.overheadCameraPos[2],
  });

  const rigLook = useRef({
    x: THEATER_DIMENSIONS.overheadCameraTarget[0],
    y: THEATER_DIMENSIONS.overheadCameraTarget[1],
    z: THEATER_DIMENSIONS.overheadCameraTarget[2],
  });

  const rigFov = useRef({ value: THEATER_DIMENSIONS.overheadFov });

  const lookOffset = useRef({
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
  });

  const dragState = useRef({
    isDragging: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });

  const prevViewModeRef = useRef<'2d' | '3d'>(viewMode);

  useEffect(() => {
    if (lookResetToken === 0) return;
    lookOffset.current.targetYaw = 0;
    lookOffset.current.targetPitch = 0;
  }, [lookResetToken]);

  // GSAP flight transitions: top-down 2D <-> seated eye-level 3D POV (duration 1.3s, power3.inOut)
  useEffect(() => {
    const posProxy = rigPos.current;
    const lookProxy = rigLook.current;
    const fovProxy = rigFov.current;

    gsap.killTweensOf(posProxy);
    gsap.killTweensOf(lookProxy);
    gsap.killTweensOf(fovProxy);

    const prevMode = prevViewModeRef.current;
    prevViewModeRef.current = viewMode;

    if (viewMode === '3d') {
      const { eyePosition, lookTarget } = getCameraPovForSeats(
        selectedSeats,
        activePreviewSeatId,
      );

      const isModeSwitch = prevMode !== '3d';
      const duration = isModeSwitch ? 1.3 : 0.65;
      const ease = isModeSwitch ? 'power3.inOut' : 'power2.out';

      if (isModeSwitch) {
        lookOffset.current.targetYaw = 0;
        lookOffset.current.targetPitch = 0;
      }

      const tl = gsap.timeline();
      tl.to(
        posProxy,
        {
          x: eyePosition[0],
          y: eyePosition[1],
          z: eyePosition[2],
          duration,
          ease,
        },
        0,
      )
        .to(
          lookProxy,
          {
            x: lookTarget[0],
            y: lookTarget[1],
            z: lookTarget[2],
            duration,
            ease,
          },
          0,
        )
        .to(
          fovProxy,
          {
            value: THEATER_DIMENSIONS.povFov,
            duration,
            ease,
          },
          0,
        );

      return () => {
        tl.kill();
      };
    }

    // Reverse GSAP flight back to overhead 2D view
    lookOffset.current.targetYaw = 0;
    lookOffset.current.targetPitch = 0;

    const tl = gsap.timeline();
    tl.to(
      posProxy,
      {
        x: THEATER_DIMENSIONS.overheadCameraPos[0],
        y: THEATER_DIMENSIONS.overheadCameraPos[1],
        z: THEATER_DIMENSIONS.overheadCameraPos[2],
        duration: 1.3,
        ease: 'power3.inOut',
      },
      0,
    )
      .to(
        lookProxy,
        {
          x: THEATER_DIMENSIONS.overheadCameraTarget[0],
          y: THEATER_DIMENSIONS.overheadCameraTarget[1],
          z: THEATER_DIMENSIONS.overheadCameraTarget[2],
          duration: 1.3,
          ease: 'power3.inOut',
        },
        0,
      )
      .to(
        fovProxy,
        {
          value: THEATER_DIMENSIONS.overheadFov,
          duration: 1.3,
          ease: 'power3.inOut',
        },
        0,
      );

    return () => {
      tl.kill();
    };
  }, [viewMode, selectedSeats, activePreviewSeatId]);

  // Mouse & touch drag look-around in '3d' mode (±60° yaw, ±15° pitch)
  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (useBookingStore.getState().viewMode !== '3d') return;
      dragState.current.isDragging = true;
      dragState.current.pointerId = e.pointerId;
      dragState.current.lastX = e.clientX;
      dragState.current.lastY = e.clientY;
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragState.current.isDragging) return;
      if (dragState.current.pointerId !== -1 && e.pointerId !== dragState.current.pointerId) return;
      if (useBookingStore.getState().viewMode !== '3d') return;

      const dx = e.clientX - dragState.current.lastX;
      const dy = e.clientY - dragState.current.lastY;
      dragState.current.lastX = e.clientX;
      dragState.current.lastY = e.clientY;

      lookOffset.current.targetYaw = THREE.MathUtils.clamp(
        lookOffset.current.targetYaw + dx * 0.0032,
        -MAX_YAW,
        MAX_YAW,
      );
      lookOffset.current.targetPitch = THREE.MathUtils.clamp(
        lookOffset.current.targetPitch + dy * 0.0024,
        MIN_PITCH,
        MAX_PITCH,
      );
    };

    const endDrag = (e: PointerEvent) => {
      if (!dragState.current.isDragging) return;
      if (dragState.current.pointerId !== -1 && e.pointerId !== dragState.current.pointerId) return;
      dragState.current.isDragging = false;
      dragState.current.pointerId = -1;
      try {
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    };

    const onDoubleClick = () => {
      if (useBookingStore.getState().viewMode === '3d') {
        lookOffset.current.targetYaw = 0;
        lookOffset.current.targetPitch = 0;
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    dom.addEventListener('dblclick', onDoubleClick);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      dom.removeEventListener('dblclick', onDoubleClick);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const cam = state.camera;
    const damp = Math.min(1, delta * 9);
    const offset = lookOffset.current;

    offset.yaw = THREE.MathUtils.lerp(offset.yaw, offset.targetYaw, damp);
    offset.pitch = THREE.MathUtils.lerp(offset.pitch, offset.targetPitch, damp);

    cam.position.set(rigPos.current.x, rigPos.current.y, rigPos.current.z);
    TEMP_TARGET.set(rigLook.current.x, rigLook.current.y, rigLook.current.z);

    LOOK_MATRIX.lookAt(cam.position, TEMP_TARGET, WORLD_UP);
    BASE_QUAT.setFromRotationMatrix(LOOK_MATRIX);

    OFFSET_EULER.set(offset.pitch, offset.yaw, 0, 'YXZ');
    OFFSET_QUAT.setFromEuler(OFFSET_EULER);

    cam.quaternion.copy(BASE_QUAT).multiply(OFFSET_QUAT);

    if (
      cam instanceof THREE.PerspectiveCamera &&
      Math.abs(cam.fov - rigFov.current.value) > 0.01
    ) {
      cam.fov = rigFov.current.value;
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
