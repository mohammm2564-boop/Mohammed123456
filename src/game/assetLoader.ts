import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { getVehicleDef } from '../data/vehicles';
import { buildProceduralVehicle, type VehicleRig } from './proceduralModels';
import type { VehicleId, VehicleLoadout } from './types';

/**
 * =====================================================================
 * إعدادات تحميل نماذج المركبات الحقيقية (GLTF / GLB)
 * =====================================================================
 * 1) ضع ملفات .glb للمركبات داخل: public/assets/models/vehicles/
 *    (ghmarah_2026.glb, hilux.glb, shas.glb, bus.glb, dina.glb, bike.glb)
 * 2) اختيارياً: ضع ملفات Basis transcoder للخامات المضغوطة داخل:
 *    public/assets/textures/basis/
 * 3) غيّر قيمة USE_EXTERNAL_GLB_ASSETS إلى true لتفعيل تحميل الملفات.
 *
 * ملاحظة: نبقيه false افتراضياً لعدم وجود ملف .glb مرفق حالياً وتجنباً لأخطاء 404،
 * مع الإبقاء على fallback هندسي يعمل فوراً عند الإيقاف أو عند فشل التحميل.
 */
export const USE_EXTERNAL_GLB_ASSETS = false;

const WHEEL_NAME_RE = /wheel|tyre|tire|rim|إطار|عجل/i;
const SPARE_WHEEL_RE = /spare|reserve|احتياط/i;
const FRONT_WHEEL_RE = /front|\bfl\b|\bfr\b|_f_|_fl|_fr|f_l|f_r|أمام/i;
const REAR_WHEEL_RE = /rear|back|\brl\b|\brr\b|_r_|_rl|_rr|r_l|r_r|خلف/i;
const BODY_PAINT_RE = /body|paint|car_body|chassis|shell|exterior/i;

function hasAncestorInSet(node: THREE.Object3D, set: Set<THREE.Object3D>): boolean {
  let cur = node.parent;
  while (cur) {
    if (set.has(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

function cloneMaterials(root: THREE.Object3D): THREE.Material[] {
  const cloned: THREE.Material[] = [];
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (Array.isArray(mesh.material)) {
      const next = mesh.material.map((m) => {
        const c = m.clone();
        cloned.push(c);
        return c;
      });
      mesh.material = next;
    } else if (mesh.material) {
      const c = mesh.material.clone();
      mesh.material = c;
      cloned.push(c);
    }
  });
  return cloned;
}

function disposeObjectGeometriesAndMaterials(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    geometries.add(mesh.geometry);
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => materials.add(m));
    } else if (mesh.material) {
      materials.add(mesh.material);
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

/**
 * يضبط اتجاه ومقياس ومركز نموذج .glb بحيث:
 * - يتجه للأمام على المحور -Z
 * - يتناسب حجمه مع أبعاد المركبة المستهدفة دون تشويه
 * - يكون مركزه في X=0 و Z=0 وأسفل إطاراته على الطريق تماماً (Y=0)
 * - يستخرج العجلات إن وُجدت ويضعها داخل محاور دوران (spin) وتوجيه أمامي (steer)
 */
function normalizeGltfVehicle(
  rawClone: THREE.Group,
  targetLength: number,
  targetWidth: number,
  colorHex: number,
  castShadow: boolean,
): {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Group[];
  bodyMats: THREE.MeshStandardMaterial[];
  clonedMaterials: THREE.Material[];
} {
  const clonedMaterials = cloneMaterials(rawClone);
  const bodyMats: THREE.MeshStandardMaterial[] = [];

  rawClone.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;

    if (BODY_PAINT_RE.test(mesh.name)) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.color.setHex(colorHex);
          bodyMats.push(mat);
        }
      });
    }
  });

  // قياس الأبعاد الأولية لتحديد الاتجاه والمقياس
  const initialBox = new THREE.Box3().setFromObject(rawClone);
  if (initialBox.isEmpty()) {
    throw new Error('Empty GLTF vehicle bounding box');
  }

  const initialSize = initialBox.getSize(new THREE.Vector3());
  if (initialSize.x <= 0.001 || initialSize.y <= 0.001 || initialSize.z <= 0.001) {
    throw new Error('Degenerate GLTF vehicle dimensions');
  }

  // إن كان طول النموذج على المحور X بدلاً من Z، ندوّره 90° ليصطف على الطريق
  const orientationWrap = new THREE.Group();
  orientationWrap.add(rawClone);
  if (initialSize.x > initialSize.z * 1.25) {
    orientationWrap.rotation.y = Math.PI / 2;
  }

  const root = new THREE.Group();
  root.add(orientationWrap);
  root.updateMatrixWorld(true);

  const orientedBox = new THREE.Box3().setFromObject(orientationWrap);
  const orientedSize = orientedBox.getSize(new THREE.Vector3());

  // تحجيم متناسب يحافظ على شكل المركبة ولا يتجاوز عرض أو طول المسار المستهدف
  const scaleFactor = Math.min(targetLength / orientedSize.z, targetWidth / orientedSize.x);
  orientationWrap.scale.setScalar(scaleFactor);
  root.updateMatrixWorld(true);

  // توسيط أفقياً (X=0, Z=0) ومحاذاة أسفل الإطارات مع سطح الطريق (Y=0)
  const scaledBox = new THREE.Box3().setFromObject(orientationWrap);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  orientationWrap.position.set(
    orientationWrap.position.x - scaledCenter.x,
    orientationWrap.position.y - scaledBox.min.y,
    orientationWrap.position.z - scaledCenter.z,
  );
  root.updateMatrixWorld(true);

  // استخراج عقد العجلات العليا فقط (بدون تكرار العقد الفرعية وبدون العجلة الاحتياطية)
  const candidateNodes: THREE.Object3D[] = [];
  orientationWrap.traverse((obj) => {
    if (obj === orientationWrap) return;
    if (!WHEEL_NAME_RE.test(obj.name) || SPARE_WHEEL_RE.test(obj.name)) return;
    candidateNodes.push(obj);
  });

  const wheelSet = new Set<THREE.Object3D>(candidateNodes);
  const wheelRoots = candidateNodes.filter((n) => !hasAncestorInSet(n, wheelSet));

  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Group[] = [];
  const box = new THREE.Box3();
  const center = new THREE.Vector3();

  wheelRoots.forEach((wheelNode) => {
    box.setFromObject(wheelNode);
    if (box.isEmpty()) return;
    box.getCenter(center);

    // إنشاء محور للتوجيه (أمامي) وبداخله محور للدوران حول مركز العجلة الفعلي
    const steerPivot = new THREE.Group();
    steerPivot.position.copy(center);
    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    root.add(steerPivot);
    root.updateMatrixWorld(true);

    spinPivot.attach(wheelNode);
    wheels.push(spinPivot);

    const isRear = REAR_WHEEL_RE.test(wheelNode.name);
    const isFront = FRONT_WHEEL_RE.test(wheelNode.name) || (!isRear && center.z < 0);
    if (isFront) {
      frontPivots.push(steerPivot);
    }
  });

  return { root, wheels, frontPivots, bodyMats, clonedMaterials };
}

export class AssetLoader {
  private gltfLoader = new GLTFLoader();
  private ktx2Loader: KTX2Loader | null = null;
  private glbCache = new Map<string, THREE.Group>();

  constructor(renderer?: THREE.WebGLRenderer) {
    if (renderer && USE_EXTERNAL_GLB_ASSETS) {
      try {
        this.ktx2Loader = new KTX2Loader()
          .setTranscoderPath('/assets/textures/basis/')
          .detectSupport(renderer);
        this.gltfLoader.setKTX2Loader(this.ktx2Loader);
      } catch {
        this.ktx2Loader = null;
      }
    }
  }

  /**
   * يحاول تحميل نموذج المركبة الحقيقي بصيغة .glb عبر GLTFLoader مع ضبط المقياس والمركز والعجلات،
   * ويعيد النموذج الاحتياطي فوراً عند الإيقاف أو فشل التحميل.
   */
  public async loadVehicle(
    vehicleId: VehicleId,
    glbPath: string,
    colorHex: number,
    loadout: VehicleLoadout,
    castShadow: boolean,
  ): Promise<VehicleRig> {
    const fallbackRig = buildProceduralVehicle(vehicleId, colorHex, loadout, castShadow);

    if (!USE_EXTERNAL_GLB_ASSETS) {
      return fallbackRig;
    }

    const def = getVehicleDef(vehicleId);

    try {
      let cached = this.glbCache.get(glbPath);
      if (!cached) {
        const gltf = await this.gltfLoader.loadAsync(glbPath);
        cached = gltf.scene;
        this.glbCache.set(glbPath, cached);
      }

      const rawClone = cached.clone(true);
      const { root, wheels, frontPivots, bodyMats, clonedMaterials } = normalizeGltfVehicle(
        rawClone,
        def.length,
        def.width,
        colorHex,
        castShadow,
      );

      // نحذف أجسام fallback فقط مع الإبقاء على الظل الأرضي ومخاريط الإضاءة والـ SpotLight
      const keptChildren = fallbackRig.group.children.filter(
        (child) =>
          child.name === 'contactShadow' ||
          child.name === 'headlightBeam' ||
          child === fallbackRig.spotLight ||
          child === fallbackRig.spotLight.target,
      );

      const removedChildren = fallbackRig.group.children.filter((c) => !keptChildren.includes(c));
      removedChildren.forEach((child) => {
        fallbackRig.group.remove(child);
        disposeObjectGeometriesAndMaterials(child);
      });

      fallbackRig.group.add(root);
      fallbackRig.bodyMats = bodyMats;
      fallbackRig.wheels = wheels;
      fallbackRig.frontPivots = frontPivots;

      // نُفرّغ فقط المواد المستنسخة ومساعدات الظل/الإضاءة، بدون مسح geometries المشتركة في glbCache
      fallbackRig.dispose = () => {
        clonedMaterials.forEach((m) => m.dispose());
        keptChildren.forEach((child) => {
          if (child.name === 'contactShadow' || child.name === 'headlightBeam') {
            disposeObjectGeometriesAndMaterials(child);
          }
        });
      };

      return fallbackRig;
    } catch {
      // في حال عدم وجود الملف أو خطأ التحميل، يبقى النموذج الاحتياطي البسيط يعمل بسلاسة
      return fallbackRig;
    }
  }

  public dispose(): void {
    this.ktx2Loader?.dispose();
    this.glbCache.forEach((scene) => disposeObjectGeometriesAndMaterials(scene));
    this.glbCache.clear();
  }
}
