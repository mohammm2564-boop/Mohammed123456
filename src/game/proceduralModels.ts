import * as THREE from 'three';
import { getVehicleDef } from '../data/vehicles';
import type { VehicleId, VehicleLoadout } from './types';

export interface VehicleRig {
  group: THREE.Group;
  bodyMats: THREE.MeshStandardMaterial[];
  frontPivots: THREE.Group[];
  wheels: THREE.Object3D[];
  brakeMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  spotLight: THREE.SpotLight;
  exhaustLocal: THREE.Vector3[];
  beams: THREE.Mesh[];
  loadoutGroup: THREE.Group;
  dispose: () => void;
}

let shadowTex: THREE.CanvasTexture | null = null;
function getShadowTex(): THREE.CanvasTexture {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(c);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  return shadowTex;
}

function attachLoadout(parent: THREE.Group, id: VehicleId, loadout: VehicleLoadout, W: number, L: number, cabTopY: number, trimMat: THREE.Material, chromeMat: THREE.Material) {
  parent.clear();
  if (loadout === 'empty') return;

  if (loadout === 'rally') {
    if (id !== 'bike') {
      // Front steel bullbar
      const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.82, 0.28, 0.14), chromeMat);
      bar.position.set(0, 0.72, -L / 2 - 0.12);
      parent.add(bar);
      // Roof lightbar
      const rack = new THREE.Mesh(new THREE.BoxGeometry(W * 0.68, 0.1, 0.18), trimMat);
      rack.position.set(0, cabTopY + 0.14, -0.35);
      parent.add(rack);
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe49e, emissiveIntensity: 2.2 });
      [-0.45, -0.15, 0.15, 0.45].forEach((ox) => {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8), lampMat);
        l.rotation.x = Math.PI / 2;
        l.position.set(ox, cabTopY + 0.14, -0.45);
        parent.add(l);
      });
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.42), chromeMat);
      box.position.set(0, 1.05, 0.72);
      parent.add(box);
    }
  } else if (loadout === 'trip') {
    if (id !== 'bike') {
      // Expedition roof rack & luggage bags (طابع رحلات حزيز - معبر!)
      const rack = new THREE.Mesh(new THREE.BoxGeometry(W * 0.76, 0.09, L * 0.38), trimMat);
      rack.position.set(0, cabTopY + 0.12, id === 'bus' ? 0.2 : -0.15);
      parent.add(rack);

      const bagA = new THREE.Mesh(
        new THREE.BoxGeometry(W * 0.34, 0.28, 0.75),
        new THREE.MeshStandardMaterial({ color: 0xb67b42, roughness: 0.9 }),
      );
      bagA.position.set(-W * 0.18, cabTopY + 0.28, id === 'bus' ? 0.3 : -0.18);
      const bagB = new THREE.Mesh(
        new THREE.BoxGeometry(W * 0.34, 0.24, 0.65),
        new THREE.MeshStandardMaterial({ color: 0x2f5e4e, roughness: 0.88 }),
      );
      bagB.position.set(W * 0.18, cabTopY + 0.26, id === 'bus' ? 0.22 : -0.12);
      parent.add(bagA, bagB);

      // Spare tire on rear/bed
      if (id === 'shas' || id === 'hilux' || id === 'ghmarah2026') {
        const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12), trimMat);
        spare.position.set(0, 1.18, L * 0.28);
        parent.add(spare);
      }
    } else {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.34, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xb67b42, roughness: 0.9 }),
      );
      pack.position.set(0, 1.0, 0.65);
      parent.add(pack);
    }
  }
}

export function buildProceduralVehicle(
  id: VehicleId,
  colorHex: number,
  loadout: VehicleLoadout,
  castShadow: boolean,
): VehicleRig {
  const def = getVehicleDef(id);
  const L = def.length;
  const W = def.width;
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.56,
    roughness: 0.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const bodyMats: THREE.MeshStandardMaterial[] = [bodyMat];

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x171a22, roughness: 0.82, metalness: 0.18 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e0eb, metalness: 0.9, roughness: 0.18 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1a2c,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1,
    transparent: true,
    opacity: 0.86,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6d42, roughness: 0.9 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8de,
    emissive: 0xffe49c,
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7c1120,
    emissive: 0xff2238,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });

  // Soft ground contact shadow
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 1.65, L * 1.35),
    new THREE.MeshBasicMaterial({
      map: getShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  sh.name = 'contactShadow';
  group.add(sh);

  const frontPivots: THREE.Group[] = [];
  const wheels: THREE.Object3D[] = [];
  const beams: THREE.Mesh[] = [];
  const loadoutGroup = new THREE.Group();
  let cabTopY = 1.7;
  const exhaustLocal: THREE.Vector3[] = [];

  if (id === 'bike') {
    // Detailed Motorcycle + rider silhouette
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 1.55), bodyMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = castShadow;
    group.add(frame);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.72), bodyMat);
    tank.position.set(0, 0.98, -0.15);
    group.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.78), trimMat);
    seat.position.set(0, 0.88, 0.42);
    group.add(seat);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.82, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.15, -0.58);
    group.add(handlebar);

    // Rider with helmet
    const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.32), new THREE.MeshStandardMaterial({ color: 0x222c3c, roughness: 0.8 }));
    riderBody.position.set(0, 1.24, 0.12);
    riderBody.rotation.x = -0.25;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf4c95d, roughness: 0.25, metalness: 0.3 }));
    helmet.position.set(0, 1.66, -0.02);
    group.add(riderBody, helmet);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), headlightMat);
    hl.position.set(0, 0.98, -0.82);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.08), brakeMat);
    bl.position.set(0, 0.88, 0.92);
    group.add(hl, bl);

    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.18, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    [-0.84, 0.84].forEach((zPos, i) => {
      const piv = new THREE.Group();
      piv.position.set(0, 0.38, zPos);
      const t = new THREE.Mesh(wheelGeo, trimMat);
      piv.add(t);
      group.add(piv);
      wheels.push(t);
      if (i === 0) frontPivots.push(piv);
    });
    exhaustLocal.push(new THREE.Vector3(0.22, 0.42, 0.95));
    cabTopY = 1.05;
  } else {
    // 4-Wheeled Vehicles: ghmarah2026, hilux, shas, bus, dina
    const wheelR = id === 'shas' || id === 'dina' ? 0.48 : 0.42;
    const wheelW = 0.32;
    const lowerH = id === 'dina' ? 0.62 : id === 'bus' ? 0.86 : 0.68;
    const lowerY = wheelR + lowerH * 0.46;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(W, lowerH, L), bodyMat);
    lower.position.y = lowerY;
    lower.castShadow = castShadow;
    lower.receiveShadow = true;
    group.add(lower);

    // Bumper cladding
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.22, L + 0.12), trimMat);
    bumper.position.y = wheelR + 0.08;
    group.add(bumper);

    // Front Chrome Grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(W * 0.66, 0.32, 0.1), chromeMat);
    grille.position.set(0, lowerY + 0.04, -L / 2 - 0.04);
    group.add(grille);

    if (id === 'bus') {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 1.18, L * 0.94), bodyMat);
      cabin.position.set(0, lowerY + lowerH * 0.5 + 0.58, 0.08);
      cabin.castShadow = castShadow;
      group.add(cabin);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(W * 1.0, 0.58, L * 0.86), glassMat);
      winBand.position.set(0, lowerY + lowerH * 0.5 + 0.66, 0.05);
      group.add(winBand);
      cabTopY = lowerY + lowerH * 0.5 + 1.17;
    } else if (id === 'dina') {
      // Forward cab + large wooden cargo box
      const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 1.12, L * 0.31), bodyMat);
      cab.position.set(0, lowerY + lowerH * 0.5 + 0.55, -L * 0.32);
      cab.castShadow = castShadow;
      group.add(cab);
      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.97, 0.52, L * 0.24), glassMat);
      cabWin.position.set(0, lowerY + lowerH * 0.5 + 0.62, -L * 0.34);
      group.add(cabWin);
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 1.05, L * 0.62), woodMat);
      cargo.position.set(0, lowerY + lowerH * 0.5 + 0.52, L * 0.16);
      cargo.castShadow = castShadow;
      group.add(cargo);
      cabTopY = lowerY + lowerH * 0.5 + 1.1;
    } else {
      // Ghmarah 2026 / Hilux / Shas crew-cab pickup
      const cabLen = id === 'ghmarah2026' ? L * 0.44 : id === 'hilux' ? L * 0.42 : L * 0.36;
      const cabH = id === 'shas' ? 0.82 : 0.72;
      const cabZ = id === 'shas' ? -L * 0.14 : -L * 0.06;

      const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, cabH, cabLen), bodyMat);
      cab.position.set(0, lowerY + lowerH * 0.5 + cabH * 0.48, cabZ);
      cab.castShadow = castShadow;
      group.add(cab);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(W * 0.93, cabH * 0.62, cabLen * 0.84), glassMat);
      glass.position.set(0, lowerY + lowerH * 0.5 + cabH * 0.5, cabZ);
      group.add(glass);

      // Bed side rails
      [-1, 1].forEach((s) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, L * 0.42), bodyMat);
        rail.position.set(s * (W * 0.43), lowerY + lowerH * 0.5 + 0.16, L * 0.28);
        group.add(rail);
      });
      const bed = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.12, L * 0.42), trimMat);
      bed.position.set(0, lowerY + lowerH * 0.5 - 0.02, L * 0.28);
      group.add(bed);

      if (id === 'shas') {
        // Rugged snorkel
        const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), trimMat);
        snorkel.position.set(W * 0.5, lowerY + lowerH * 0.5 + 0.45, -L * 0.22);
        group.add(snorkel);
      }
      cabTopY = lowerY + lowerH * 0.5 + cabH;
    }

    // Side mirrors
    [-1, 1].forEach((s) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), bodyMat);
      mirror.position.set(s * (W * 0.52), lowerY + lowerH * 0.5 + 0.22, -L * 0.18);
      group.add(mirror);
    });

    // Headlights (-Z front) & Taillights (+Z rear)
    [-1, 1].forEach((s) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.08), headlightMat);
      hl.position.set(s * (W * 0.34), lowerY + 0.08, -L / 2 - 0.04);
      group.add(hl);

      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.08), brakeMat);
      bl.position.set(s * (W * 0.34), lowerY + 0.1, L / 2 + 0.04);
      group.add(bl);
    });

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, wheelW + 0.03, 8);
    rimGeo.rotateZ(Math.PI / 2);

    const xTrack = W * 0.52;
    [
      { x: -xTrack, z: -L * 0.31, front: true },
      { x: xTrack, z: -L * 0.31, front: true },
      { x: -xTrack, z: L * 0.3, front: false },
      { x: xTrack, z: L * 0.3, front: false },
    ].forEach((wp) => {
      const piv = new THREE.Group();
      piv.position.set(wp.x, wheelR, wp.z);
      const t = new THREE.Mesh(wheelGeo, trimMat);
      t.add(new THREE.Mesh(rimGeo, chromeMat));
      t.castShadow = castShadow;
      piv.add(t);
      group.add(piv);
      wheels.push(t);
      if (wp.front) frontPivots.push(piv);
    });

    exhaustLocal.push(new THREE.Vector3(-W * 0.3, wheelR * 0.9, L / 2 + 0.15));
    exhaustLocal.push(new THREE.Vector3(W * 0.3, wheelR * 0.9, L / 2 + 0.15));
  }

  // Headlight glow cones projected forward
  const beamGeo = new THREE.PlaneGeometry(2.4, 11);
  beamGeo.translate(0, -5.5, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe9b0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  [-1, 1].forEach((s) => {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(s * (id === 'bike' ? 0.12 : W * 0.32), 0.14, -L / 2 - 0.1);
    beam.name = 'headlightBeam';
    group.add(beam);
    beams.push(beam);
  });

  const spotLight = new THREE.SpotLight(0xffe6b3, 18, 42, Math.PI / 4.8, 0.5, 1.4);
  spotLight.position.set(0, 1.1, -L / 2);
  spotLight.target.position.set(0, 0, -L / 2 - 20);
  group.add(spotLight, spotLight.target);

  attachLoadout(loadoutGroup, id, loadout, W, L, cabTopY, trimMat, chromeMat);
  group.add(loadoutGroup);

  return {
    group,
    bodyMats,
    frontPivots,
    wheels,
    brakeMat,
    headlightMat,
    spotLight,
    exhaustLocal,
    beams,
    loadoutGroup,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
