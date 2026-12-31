import * as THREE from 'three';
import type { RouteDef } from './types';
import { makeArabicSignTex, makeHighwayAsphalt, makeStoneHouseFacade } from './textures';
import { buildProceduralVehicle, type VehicleRig } from './proceduralModels';

export interface RoadTraffic {
  rig: VehicleRig;
  z: number;
  laneOffset: number; // +right, -left
  speed: number;
  dir: number; // -1 forward along route, +1 oncoming
}

export interface HighwayWorld {
  group: THREE.Group;
  lengthM: number;
  sampleX: (z: number) => number;
  sampleY: (z: number) => number;
  sampleSlope: (z: number) => number;
  sampleHeading: (z: number) => number;
  fuelStopsZ: number[];
  traffic: RoadTraffic[];
  dispose: () => void;
}

export function createHighwayWorld(route: RouteDef, maxAniso: number, castShadow: boolean): HighwayWorld {
  const group = new THREE.Group();
  const lapLength = 950; // meters per lap visually (UI scales seamlessly to route.distanceKm)
  const hw = route.roadHalfWidth;
  const segCount = 150;
  const dz = lapLength / segCount;

  const sampleX = (z: number): number => {
    const t = Math.max(0, -z);
    return (
      Math.sin(t * route.curveFreq) * route.curveAmp +
      Math.sin(t * route.curveFreq * 2.1 + 1.1) * (route.curveAmp * 0.25)
    );
  };

  const sampleY = (z: number): number => {
    const t = Math.max(0, Math.min(1, -z / lapLength));
    // Smooth mountain descent visually (-0m -> -route.elevationDropM * 0.14 for fun drivable grade)
    return -(t * route.elevationDropM * 0.12) + Math.sin(t * Math.PI * 3) * 2.2;
  };

  const sampleHeading = (z: number): number => {
    const x1 = sampleX(z);
    const x2 = sampleX(z - 2);
    return Math.atan2(-(x2 - x1), 2);
  };

  const sampleSlope = (z: number): number => {
    const y1 = sampleY(z);
    const y2 = sampleY(z - 2);
    return Math.atan2(y2 - y1, 2);
  };

  // Build continuous curved 3D road ribbon + gravel shoulders + mountain terrain floor
  const asphaltPos: number[] = [];
  const asphaltUV: number[] = [];
  const asphaltIdx: number[] = [];

  const groundPos: number[] = [];
  const groundUV: number[] = [];
  const groundIdx: number[] = [];

  const shoulderExtra = 4.2;
  const terrainHalf = 110;

  for (let i = 0; i <= segCount; i++) {
    const z = 40 - i * dz;
    const cx = sampleX(z);
    const cy = sampleY(z);
    const vCoord = i * 0.18;

    // Road vertices (left / right)
    asphaltPos.push(cx - hw - shoulderExtra, cy + 0.04, z);
    asphaltPos.push(cx + hw + shoulderExtra, cy + 0.04, z);
    asphaltUV.push(0, vCoord, 1, vCoord);

    // Wide undulating mountain valley terrain flanking road
    const ridgeL = 22 + Math.abs(Math.sin(i * 0.45)) * 28;
    const ridgeR = 20 + Math.abs(Math.cos(i * 0.38)) * 32;
    groundPos.push(cx - terrainHalf, cy + ridgeL, z);
    groundPos.push(cx - hw - shoulderExtra + 0.6, cy - 0.05, z);
    groundPos.push(cx + hw + shoulderExtra - 0.6, cy - 0.05, z);
    groundPos.push(cx + terrainHalf, cy + ridgeR, z);
    groundUV.push(0, vCoord, 1, vCoord, 2, vCoord, 3, vCoord);

    if (i < segCount) {
      const a = i * 2;
      asphaltIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);

      const g = i * 4;
      // Left mountain bank
      groundIdx.push(g, g + 1, g + 4, g + 1, g + 5, g + 4);
      // Right mountain bank
      groundIdx.push(g + 2, g + 3, g + 6, g + 3, g + 7, g + 6);
      // Under-road bed
      groundIdx.push(g + 1, g + 2, g + 5, g + 2, g + 6, g + 5);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(asphaltPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(asphaltUV, 2));
  roadGeo.setIndex(asphaltIdx);
  roadGeo.computeVertexNormals();

  const asphaltTex = makeHighwayAsphalt(maxAniso);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const groundGeo = new THREE.BufferGeometry();
  groundGeo.setAttribute('position', new THREE.Float32BufferAttribute(groundPos, 3));
  groundGeo.setAttribute('uv', new THREE.Float32BufferAttribute(groundUV, 2));
  groundGeo.setIndex(groundIdx);
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: route.palette.ground,
    roughness: 0.96,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Materials for Yemeni stone/clay houses, shops, barriers, utility poles & mountains
  const houseMatA = new THREE.MeshStandardMaterial({
    map: makeStoneHouseFacade(maxAniso, '#9e6b4a', '#f2e7d5'),
    roughness: 0.85,
  });
  const houseMatB = new THREE.MeshStandardMaterial({
    map: makeStoneHouseFacade(maxAniso, '#85533a', '#eee2ce'),
    roughness: 0.86,
  });
  const houseMatC = new THREE.MeshStandardMaterial({
    map: makeStoneHouseFacade(maxAniso, '#b78961', '#f6efe4'),
    roughness: 0.82,
  });
  const shopAwningA = new THREE.MeshStandardMaterial({ color: 0xb0303f, roughness: 0.78 });
  const shopAwningB = new THREE.MeshStandardMaterial({ color: 0x226853, roughness: 0.78 });
  const stoneGuardMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb3, roughness: 0.9 });
  const poleWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1818 });
  const rockMat = new THREE.MeshStandardMaterial({ color: route.palette.rock, roughness: 0.96 });
  const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b633c, roughness: 0.86 });

  const fuelStopsZ: number[] = [];
  let prevPoleL: THREE.Vector3 | null = null;
  let prevPoleR: THREE.Vector3 | null = null;

  // Populate realistic Yemeni roadside life along the entire corridor!
  for (let z = -10; z > -lapLength + 20; z -= 34) {
    const cx = sampleX(z);
    const cy = sampleY(z);
    const heading = sampleHeading(z);
    const step = Math.round(-z / 34);

    // 1. Stone road guard markers on outer edges
    [-1, 1].forEach((side) => {
      const gx = cx + side * (hw + 1.1);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 1.8), stoneGuardMat);
      stone.position.set(gx, cy + 0.38, z);
      stone.rotation.y = heading;
      group.add(stone);
    });

    // 2. Utility poles + sagging hanging power lines (أيقونة الطرق اليمنية!)
    const plPos = new THREE.Vector3(cx - hw - 3.6, cy + 8.2, z);
    const prPos = new THREE.Vector3(cx + hw + 3.6, cy + 8.2, z);
    [plPos, prPos].forEach((pos, idx) => {
      if (idx === 1 && step % 2 !== 0) return; // keep right side sparser
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 8.6, 6), poleWoodMat);
      pole.position.set(pos.x, cy + 4.3, z);
      group.add(pole);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.14), poleWoodMat);
      cross.position.set(pos.x, cy + 7.9, z);
      cross.rotation.y = heading;
      group.add(cross);
    });

    if (prevPoleL) {
      const pts: THREE.Vector3[] = [];
      for (let t = 0; t <= 6; t++) {
        const f = t / 6;
        const p = new THREE.Vector3().lerpVectors(prevPoleL, plPos, f);
        p.y -= Math.sin(f * Math.PI) * 1.15; // realistic wire sag!
        pts.push(p);
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
    }
    prevPoleL = plPos;
    if (step % 2 === 0) {
      if (prevPoleR) {
        const pts: THREE.Vector3[] = [];
        for (let t = 0; t <= 6; t++) {
          const f = t / 6;
          const p = new THREE.Vector3().lerpVectors(prevPoleR, prPos, f);
          p.y -= Math.sin(f * Math.PI) * 1.0;
          pts.push(p);
        }
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
      }
      prevPoleR = prPos;
    }

    // 3. Yemeni Stone/Clay Houses & Roadside Shops (محلات ودكاكين ومبانٍ حجرية)
    if (step % 2 === 1 && step < 26) {
      [-1, 1].forEach((side) => {
        if (Math.random() > 0.72) return;
        const w = 7 + (step % 3) * 2.5;
        const d = 8 + (step % 2) * 3;
        const h = 6.5 + ((step + (side > 0 ? 1 : 0)) % 4) * 3.2;
        const bx = cx + side * (hw + 11.5 + w * 0.45);
        const hm = step % 3 === 0 ? houseMatA : step % 3 === 1 ? houseMatB : houseMatC;

        const house = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hm);
        house.position.set(bx, cy + h / 2 - 0.1, z);
        house.rotation.y = heading;
        house.castShadow = castShadow;
        house.receiveShadow = true;
        group.add(house);

        // Awning for ground-floor shop on road-facing edge
        if (step % 3 !== 0) {
          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 0.22, d * 0.78),
            side === -1 ? shopAwningA : shopAwningB,
          );
          awning.position.set(bx - side * (w / 2 + 1.1), cy + 3.1, z);
          awning.rotation.y = heading;
          awning.rotation.z = side * 0.22;
          group.add(awning);
        }
      });
    }

    // 4. Acacia / mountain shrubs & rock outcrops framing slopes
    if (step % 1 === 0) {
      [-1, 1].forEach((side) => {
        const rx = cx + side * (hw + 24 + (step % 4) * 9);
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(3.8 + (step % 3) * 2.2, 0),
          rockMat,
        );
        rock.position.set(rx, cy + 4 + (step % 3) * 2, z + (side * 6));
        group.add(rock);

        if (step % 3 === 0) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6), poleWoodMat);
          trunk.position.set(cx + side * (hw + 6.8), cy + 1.5, z + 10);
          const crown = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.2, 7), treeLeafMat);
          crown.position.set(cx + side * (hw + 6.8), cy + 3.6, z + 10);
          group.add(trunk, crown);
        }
      });
    }

    // 5. Arabic Highway Signs
    if (step === 2 || step === 10 || step === 18) {
      const signTitle = step === 2 ? route.name : step === 10 ? 'محطة وقود قادمة' : 'خفف السرعة — منعطف';
      const signSub = step === 2 ? `${route.region} · ${route.distanceKm} كم` : step === 10 ? 'تعبئة وخدمات 24 ساعة' : 'انتبه للمركبات المقابلة';
      const tex = makeArabicSignTex(maxAniso, signTitle, signSub, step === 18 ? '#6d251b' : '#0f3d32', '#f4c542');
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 2.7),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
      );
      const sx = cx + hw + 4.4;
      board.position.set(sx, cy + 5.2, z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 6), poleWoodMat);
      post.position.set(sx, cy + 2.4, z);
      group.add(board, post);
    }
  }

  // Fuel Station landmarks along the route (at station progress points with hasFuel)
  route.stations.forEach((st) => {
    if (!st.hasFuel) return;
    const fz = -Math.round(st.progress * lapLength);
    fuelStopsZ.push(fz);
    const cx = sampleX(fz);
    const cy = sampleY(fz);
    const fx = cx + hw + 6.5;

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.75, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 }),
    );
    canopy.position.set(fx, cy + 5.8, fz);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 0.3, 16.3),
      new THREE.MeshStandardMaterial({ color: 0xf4c542, emissive: 0xf4c542, emissiveIntensity: 1.0 }),
    );
    stripe.position.set(fx, cy + 5.8, fz);
    group.add(canopy, stripe);

    [-4.2, 4.2].forEach((ox) => {
      [-6.5, 6.5].forEach((oz) => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.8, 8), stoneGuardMat);
        pil.position.set(fx + ox, cy + 2.9, fz + oz);
        group.add(pil);
      });
    });

    // Fuel Pumps
    [-2.5, 2.5].forEach((oz) => {
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 2.1, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4 }),
      );
      pump.position.set(fx + 1.2, cy + 1.05, fz + oz);
      group.add(pump);
    });

    // Glowing fuel zone pad on road shoulder
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 16),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx + hw + 1.5, cy + 0.14, fz);
    group.add(pad);

    const signTex = makeArabicSignTex(maxAniso, st.name, 'وقود وخدمات', '#0b3828', '#ffd15c');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 3.1),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
    );
    sign.position.set(fx, cy + 7.6, fz + 8.1);
    group.add(sign);
  });

  // Highway AI Traffic (both lanes!)
  const traffic: RoadTraffic[] = [];
  const tIds: Array<'hilux' | 'shas' | 'bus' | 'dina'> = ['hilux', 'shas', 'bus', 'dina'];
  const tCols = [0xf2ece1, 0xeab308, 0x9b2434, 0xcab087, 0x2f6fa8, 0x98a2b0];
  for (let i = 0; i < 8; i++) {
    const dir = i % 2 === 0 ? -1 : 1; // -1 moves ahead, +1 oncoming
    const laneOffset = dir === -1 ? hw * 0.48 : -hw * 0.48;
    const zPos = -70 - i * 105;
    const rig = buildProceduralVehicle(tIds[i % tIds.length], tCols[i % tCols.length], 'empty', false);
    rig.spotLight.visible = false;
    rig.beams.forEach((b) => { (b.material as THREE.MeshBasicMaterial).opacity = 0.08; });
    const tx = sampleX(zPos) + laneOffset;
    const ty = sampleY(zPos);
    rig.group.position.set(tx, ty + 0.04, zPos);
    rig.group.rotation.y = sampleHeading(zPos) + (dir === 1 ? Math.PI : 0);
    group.add(rig.group);
    traffic.push({
      rig,
      z: zPos,
      laneOffset,
      speed: 14 + (i % 3) * 3.5,
      dir,
    });
  }

  return {
    group,
    lengthM: lapLength,
    sampleX,
    sampleY,
    sampleSlope,
    sampleHeading,
    fuelStopsZ,
    traffic,
    dispose: () => {
      traffic.forEach((t) => t.rig.dispose());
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
