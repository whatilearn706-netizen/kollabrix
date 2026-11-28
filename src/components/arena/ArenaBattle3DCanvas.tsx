'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameProtocolId } from './arenaTypes';

interface ArenaBattle3DCanvasProps {
  protocol: GameProtocolId;
  yourPct: number;
  rivalPct: number;
  timeLeft: number;
  timeLimit: number;
  empActive?: boolean;
  stealthActive?: boolean;
}

const PROTOCOL_MODEL: Record<GameProtocolId, string> = {
  breach: '/models/ka-breach-vault.glb',
  deadzone: '/models/ka-deadzone-beacon.glb',
  titan_forge: '/models/ka-titan-mech.glb',
};

/**
 * Real-time Three.js WebGL Combat Viewport powered by Blender 5.3.0 PBR .glb assets.
 * Dynamically animates & transforms 3D Vault Rings, Deadzone Perimeter, or Titan Mech
 * modules live as the player passes testcases.
 */
export function ArenaBattle3DCanvas({
  protocol,
  yourPct,
  rivalPct,
  timeLeft,
  timeLimit,
  empActive = false,
  stealthActive = false,
}: ArenaBattle3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ yourPct, rivalPct, timeLeft, timeLimit, empActive, stealthActive });
  stateRef.current = { yourPct, rivalPct, timeLeft, timeLimit, empActive, stealthActive };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      const width = container.clientWidth || 320;
      const height = container.clientHeight || 200;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050810);
      scene.fog = new THREE.FogExp2(0x050810, 0.11);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
      camera.position.set(0, 1.55, 3.65);
      camera.lookAt(0, 0.85, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      container.appendChild(renderer.domElement);

      pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();

      // Matte tactical studio lighting
      const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.2);
      keyLight.position.set(2.5, 4, 3);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xff4655, 1.9);
      rimLight.position.set(-3, 2.5, -2.5);
      scene.add(rimLight);

      const fillLight = new THREE.AmbientLight(0x94a3b8, 0.55);
      scene.add(fillLight);

      // Subtle tactical grid floor
      const grid = new THREE.GridHelper(10, 18, 0x1e293b, 0x0f172a);
      grid.position.y = 0;
      scene.add(grid);

      // Load Blender .glb asset
      const pivot = new THREE.Group();
      scene.add(pivot);

      const nodes: Record<string, THREE.Object3D> = {};
      const loader = new GLTFLoader();
      loader.load(
        PROTOCOL_MODEL[protocol],
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          model.traverse((obj) => {
            if (obj.name) nodes[obj.name] = obj;
          });
          // Center Y nicely on tactical floor
          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          model.position.x -= center.x;
          model.position.z -= center.z;
          model.position.y -= box.min.y;
          pivot.add(model);
        },
        undefined,
        () => {}
      );

      // Pointer drag yaw
      let isDragging = false;
      let prevX = 0;
      let dragYaw = 0;

      const onDown = (e: PointerEvent) => {
        isDragging = true;
        prevX = e.clientX;
      };
      const onMove = (e: PointerEvent) => {
        if (!isDragging) return;
        dragYaw += (e.clientX - prevX) * 0.014;
        prevX = e.clientX;
      };
      const onUp = () => {
        isDragging = false;
      };

      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 320;
        const h = container.clientHeight || 200;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      const setMeshColor = (obj: THREE.Object3D | undefined, hex: number, emissiveHex: number, intensity: number) => {
        if (!obj) return;
        obj.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.material) {
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat.color) mat.color.setHex(hex);
            if (mat.emissive) {
              mat.emissive.setHex(emissiveHex);
              mat.emissiveIntensity = intensity;
            }
          }
        });
      };

      const clock = new THREE.Clock();
      let lastMs = 0;
      const animate = (nowMs = 0) => {
        rafId = requestAnimationFrame(animate);
        if (typeof document !== 'undefined' && document.hidden) return;
        if (nowMs - lastMs < 28) return;
        lastMs = nowMs;

        const t = clock.getElapsedTime();
        const st = stateRef.current;

        if (!isDragging) {
          pivot.rotation.y = t * 0.35 + dragYaw;
        } else {
          pivot.rotation.y = dragYaw;
        }

        // Dynamic Protocol 3D Animations synced to live Judge0 / Web Progress
        if (protocol === 'breach') {
          const unlocked1 = st.yourPct >= 25;
          const unlocked2 = st.yourPct >= 60;
          const unlocked3 = st.yourPct >= 100;

          const r1 = nodes['Firewall_Ring_1'];
          const r2 = nodes['Firewall_Ring_2'];
          const r3 = nodes['Firewall_Ring_3'];
          const core = nodes['Spike_Core'];

          if (r1) {
            r1.rotation.z = t * (unlocked1 ? 1.8 : 0.45);
            r1.scale.setScalar(unlocked1 ? 1.15 : 1.0);
            setMeshColor(r1, unlocked1 ? 0x00f0ff : 0xff4655, unlocked1 ? 0x00f0ff : 0xff4655, unlocked1 ? 3.5 : 2.2);
          }
          if (r2) {
            r2.rotation.x = t * (unlocked2 ? -2.0 : -0.5);
            r2.scale.setScalar(unlocked2 ? 1.16 : 1.0);
            setMeshColor(r2, unlocked2 ? 0x00f0ff : 0xff4655, unlocked2 ? 0x00f0ff : 0xff4655, unlocked2 ? 3.5 : 2.2);
          }
          if (r3) {
            r3.rotation.y = t * (unlocked3 ? 2.4 : 0.6);
            r3.scale.setScalar(unlocked3 ? 1.18 : 1.0);
            setMeshColor(r3, unlocked3 ? 0x10b981 : 0xf5a623, unlocked3 ? 0x10b981 : 0xf5a623, unlocked3 ? 4.0 : 1.8);
          }
          if (core) {
            const pulse = unlocked3 ? 1.15 + Math.sin(t * 9) * 0.12 : 1 + Math.sin(t * 3) * 0.04;
            core.scale.set(0.85 * pulse, 0.85 * pulse, 1.45 * pulse);
            setMeshColor(
              core,
              unlocked3 ? 0xff4655 : 0x00f0ff,
              unlocked3 ? 0xff4655 : 0x00f0ff,
              unlocked3 ? 6.0 : 3.2
            );
          }
        } else if (protocol === 'deadzone') {
          const dish = nodes['Radar_Dish'];
          const ring = nodes['Zone_Ring'];
          const pulse = nodes['Beacon_Pulse'];
          const leading = st.yourPct >= st.rivalPct;
          const timeRatio = Math.max(0.28, st.timeLeft / Math.max(1, st.timeLimit));

          if (dish) dish.rotation.z = t * (st.empActive ? 5.5 : 1.4);
          if (ring) {
            ring.scale.setScalar(0.55 + timeRatio * 0.55);
            setMeshColor(
              ring,
              leading ? 0x10b981 : 0xff4655,
              leading ? 0x10b981 : 0xff4655,
              leading ? 3.2 : 4.2
            );
          }
          if (pulse) {
            const s = 1 + Math.sin(t * (leading ? 3 : 8)) * 0.18;
            pulse.scale.setScalar(s);
          }
        } else if (protocol === 'titan_forge') {
          const hasCore = st.yourPct >= 20;
          const hasArmor = st.yourPct >= 50;
          const hasCannons = st.yourPct >= 80;
          const fullOverdrive = st.yourPct >= 100;

          setMeshColor(nodes['Reactor_Core'], 0x00f0ff, 0x00f0ff, hasCore ? 5.5 : 1.2);
          if (nodes['Armor_Left']) {
            nodes['Armor_Left'].scale.setScalar(hasArmor ? 1.12 : 0.72);
            setMeshColor(nodes['Armor_Left'], hasArmor ? 0x38bdf8 : 0x334155, hasArmor ? 0x0284c7 : 0x000000, hasArmor ? 1.8 : 0);
          }
          if (nodes['Armor_Right']) {
            nodes['Armor_Right'].scale.setScalar(hasArmor ? 1.12 : 0.72);
            setMeshColor(nodes['Armor_Right'], hasArmor ? 0x38bdf8 : 0x334155, hasArmor ? 0x0284c7 : 0x000000, hasArmor ? 1.8 : 0);
          }
          if (nodes['Cannon_Left']) {
            nodes['Cannon_Left'].scale.setScalar(hasCannons ? 1.15 : 0.6);
            setMeshColor(nodes['Cannon_Left'], hasCannons ? 0xf5a623 : 0x1e293b, hasCannons ? 0xf59e0b : 0x000000, hasCannons ? (fullOverdrive ? 4.5 : 2.2) : 0);
          }
          if (nodes['Cannon_Right']) {
            nodes['Cannon_Right'].scale.setScalar(hasCannons ? 1.15 : 0.6);
            setMeshColor(nodes['Cannon_Right'], hasCannons ? 0xf5a623 : 0x1e293b, hasCannons ? 0xf59e0b : 0x000000, hasCannons ? (fullOverdrive ? 4.5 : 2.2) : 0);
          }
        }

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        dom.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('resize', onResize);
        envRT?.dispose();
        pmrem?.dispose();
        if (renderer) {
          renderer.dispose();
          try {
            renderer.forceContextLoss();
          } catch {}
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      return () => {};
    }
  }, [protocol]);

  return (
    <div
      ref={mountRef}
      title="Drag to inspect 3D Arena Core (Blender PBR)"
      className="w-full h-44 sm:h-48 relative cursor-grab active:cursor-grabbing bg-[#050810] overflow-hidden"
    />
  );
}
