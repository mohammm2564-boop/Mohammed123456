import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getRouteDef } from '../data/routes';
import { getVehicleDef, VEHICLE_COLORS } from '../data/vehicles';
import { AssetLoader } from './assetLoader';
import { HighwayAudio } from './audio';
import { createHighwayWorld, type HighwayWorld } from './highwayWorld';
import type { VehicleRig } from './proceduralModels';
import { makeSkyTex } from './textures';
import type {
  CameraAngle,
  GameScreen,
  GameSettings,
  HudSnapshot,
  TimeMode,
  WeatherMode,
} from './types';

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const str = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
  } catch {
    return true;
  }
}

export class YemenSimulatorEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private onComplete?: (elapsedSec: number, damagePct: number) => void;
  private audio = new HighwayAudio();
  private loader!: AssetLoader;

  private renderer!: THREE.WebGLRenderer;
  private roadScene!: THREE.Scene;
  private garageScene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private world!: HighwayWorld;
  private skyMesh!: THREE.Mesh;
  private skyTextures!: Record<TimeMode, THREE.CanvasTexture>;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rainPoints!: THREE.Points;

  private playerRig: VehicleRig | null = null;
  private garageRig: VehicleRig | null = null;
  private turntable!: THREE.Group;

  private isSoftwareGl = false;
  private settings: GameSettings;
  private screen: GameScreen = 'home';
  private cameraAngle: CameraAngle = 'chase';
  private finishReason: 'none' | 'completed' | 'wrecked' = 'none';

  // Driving physics along curved route spline
  private zPos = -18;
  private lateralX = 3.2; // relative to road center
  private speedMs = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private hp = 115;
  private maxHp = 115;
  private fuel = 100;
  private lap = 1;
  private elapsedSec = 0;
  private totalDrivenM = 0;
  private shake = 0;
  private hitCooldown = 0;

  // Garage orbit controls
  private garageYaw = 0.55;
  private garagePitch = 0.24;
  private garageDist = 8.4;
  private dragging = false;
  private lastPX = 0;
  private lastPY = 0;

  // Inputs (shared across arrows, joystick, thumb-arc, steering wheel, tilt, keyboard!)
  public input = {
    gas: false,
    brake: false,
    steerAxis: 0, // -1 left .. +1 right continuous!
    leftBtn: false,
    rightBtn: false,
  };

  private frameId = 0;
  private lastTs = 0;
  private hudAccum = 0;
  private animTime = 0;
  private disposed = false;

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundPtrDown: (e: PointerEvent) => void;
  private boundPtrMove: (e: PointerEvent) => void;
  private boundPtrUp: () => void;
  private boundBlur: () => void;
  private boundOrient: (e: DeviceOrientationEvent) => void;
  private tiltValue = 0;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    onHud: (snap: HudSnapshot) => void,
    onComplete?: (elapsedSec: number, damagePct: number) => void,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.onHud = onHud;
    this.onComplete = onComplete;

    this.boundResize = this.handleResize.bind(this);
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundPtrDown = this.handlePointerDown.bind(this);
    this.boundPtrMove = this.handlePointerMove.bind(this);
    this.boundPtrUp = () => { this.dragging = false; };
    this.boundBlur = () => this.clearInputs();
    this.boundOrient = (e: DeviceOrientationEvent) => {
      if (this.settings.controlScheme !== 'tilt') return;
      const g = e.gamma || 0;
      this.tiltValue = Math.max(-1, Math.min(1, g / 26));
    };

    try {
      const test = document.createElement('canvas');
      if (!(test.getContext('webgl2') || test.getContext('webgl'))) {
        this.screen = 'webgl_error';
        this.emitHud();
        return;
      }
      this.init();
      this.bindEvents();
      this.lastTs = performance.now();
      this.loop(this.lastTs);
    } catch {
      this.screen = 'webgl_error';
      this.emitHud();
    }
  }

  private effectiveShadows(): boolean {
    if (this.isSoftwareGl) return false;
    return this.settings.quality === 'high' || this.settings.quality === 'balanced' || this.settings.quality === 'auto';
  }

  private effectivePixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (this.settings.quality === 'perf') return 1;
    if (this.settings.quality === 'balanced') return Math.min(dpr, 1.5);
    return Math.min(dpr, 2);
  }

  private init(): void {
    this.isSoftwareGl = detectSoftwareGl();
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.renderer.shadowMap.enabled = this.effectiveShadows();
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = this.renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.touchAction = 'none';
    dom.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.container.innerHTML = '';
    this.container.appendChild(dom);

    this.loader = new AssetLoader(this.renderer);
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.25, 420);

    // 1. HIGHWAY SCENE
    this.roadScene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.roadScene.environment = envTex;

    this.skyTextures = {
      day: makeSkyTex('#3a7bc8', '#79b2e6', '#e6d8c3', '#c8aa82'),
      sunset: makeSkyTex('#2b2957', '#9c4c63', '#e88b55', '#f7c982'),
      night: makeSkyTex('#060916', '#101936', '#212244', '#161428'),
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(320, 20, 14),
      new THREE.MeshBasicMaterial({ map: this.skyTextures[this.settings.timeMode], side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.roadScene.add(this.skyMesh);
    this.roadScene.fog = new THREE.FogExp2(0xc97b5b, 0.005);

    this.hemiLight = new THREE.HemisphereLight(0xffdec2, 0x453528, 0.9);
    this.roadScene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe0b2, 2.2);
    this.sunLight.position.set(-45, 52, -40);
    this.sunLight.castShadow = this.effectiveShadows();
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -45;
    this.sunLight.shadow.camera.right = 45;
    this.sunLight.shadow.camera.top = 45;
    this.sunLight.shadow.camera.bottom = -45;
    this.sunLight.shadow.bias = -0.0005;
    this.roadScene.add(this.sunLight, this.sunLight.target);

    // Rain particle overlay
    const rCount = 360;
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 48;
      rPos[i * 3 + 1] = Math.random() * 24;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainPoints = new THREE.Points(
      rGeo,
      new THREE.PointsMaterial({ color: 0xd0e8ff, size: 0.24, transparent: true, opacity: 0.65 }),
    );
    this.rainPoints.visible = false;
    this.roadScene.add(this.rainPoints);

    // 2. GARAGE TURNTABLE SCENE
    this.garageScene = new THREE.Scene();
    this.garageScene.background = new THREE.Color(0x161923);
    this.garageScene.fog = new THREE.Fog(0x161923, 18, 42);
    this.garageScene.environment = envTex;

    const gHemi = new THREE.HemisphereLight(0xf6efe6, 0x262936, 0.9);
    const gKey = new THREE.DirectionalLight(0xffebc8, 2.2);
    gKey.position.set(8, 12, 10);
    const gRim = new THREE.DirectionalLight(0x52c7ff, 1.0);
    gRim.position.set(-10, 6, -8);
    this.garageScene.add(gHemi, gKey, gRim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(32, 32),
      new THREE.MeshStandardMaterial({ color: 0x1d212d, roughness: 0.78, metalness: 0.16 }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.garageScene.add(floor);

    this.turntable = new THREE.Group();
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.7, 0.32, 36),
      new THREE.MeshStandardMaterial({ color: 0x292e3d, roughness: 0.42, metalness: 0.55 }),
    );
    plinth.position.y = 0.16;
    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.45, 0.08, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xf4c542, emissive: 0xf4c542, emissiveIntensity: 1.4 }),
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.32;
    this.turntable.add(plinth, plinthRing);
    this.garageScene.add(this.turntable);

    this.rebuildWorld();
    this.rebuildVehicle();
    this.applyAtmosphere();
    this.emitHud();
  }

  private rebuildWorld(): void {
    if (this.world) {
      this.roadScene.remove(this.world.group);
      this.world.dispose();
    }
    const route = getRouteDef(this.settings.selectedRoute);
    this.world = createHighwayWorld(route, this.renderer.capabilities.getMaxAnisotropy(), this.effectiveShadows());
    this.roadScene.add(this.world.group);
  }

  private async rebuildVehicle(): Promise<void> {
    const def = getVehicleDef(this.settings.selectedVehicle);
    const col = VEHICLE_COLORS[this.settings.selectedColorIdx] || VEHICLE_COLORS[0];
    this.maxHp = def.maxHp;
    this.hp = def.maxHp;

    const roadRig = await this.loader.loadVehicle(
      def.id,
      def.glbPath,
      col.hex,
      this.settings.selectedLoadout,
      this.effectiveShadows(),
    );
    if (this.disposed) {
      roadRig.dispose();
      return;
    }
    if (this.playerRig) {
      this.roadScene.remove(this.playerRig.group);
      this.playerRig.dispose();
    }
    this.playerRig = roadRig;
    this.roadScene.add(roadRig.group);

    // Build clone for Garage turntable
    const garRig = await this.loader.loadVehicle(
      def.id,
      def.glbPath,
      col.hex,
      this.settings.selectedLoadout,
      false,
    );
    if (this.disposed) {
      garRig.dispose();
      return;
    }
    if (this.garageRig) {
      this.turntable.remove(this.garageRig.group);
      this.garageRig.dispose();
    }
    garRig.group.position.set(0, 0.32, 0);
    garRig.spotLight.visible = false;
    this.turntable.add(garRig.group);
    this.garageRig = garRig;
    this.applyAtmosphere();
  }

  public applySettings(next: GameSettings): void {
    const routeChanged = next.selectedRoute !== this.settings.selectedRoute;
    const vehChanged =
      next.selectedVehicle !== this.settings.selectedVehicle ||
      next.selectedColorIdx !== this.settings.selectedColorIdx ||
      next.selectedLoadout !== this.settings.selectedLoadout;
    const qualChanged = next.quality !== this.settings.quality;

    this.settings = { ...next };

    if (qualChanged && this.renderer) {
      this.renderer.setPixelRatio(this.effectivePixelRatio());
      const sh = this.effectiveShadows();
      this.renderer.shadowMap.enabled = sh;
      this.sunLight.castShadow = sh;
    }
    if (routeChanged) {
      this.rebuildWorld();
      this.resetTripState();
    }
    if (vehChanged) {
      this.rebuildVehicle();
    }
    this.applyAtmosphere();
    this.audio.applyRadioSettings(
      this.settings.muted,
      this.settings.musicEnabled,
      this.settings.radioIndex,
      this.screen === 'driving',
    );
    this.emitHud();
  }

  private applyAtmosphere(): void {
    if (!this.roadScene || !this.skyMesh) return;
    const route = getRouteDef(this.settings.selectedRoute);
    const fog = this.roadScene.fog as THREE.FogExp2;
    const t = this.settings.timeMode;
    const w = this.settings.weather;

    (this.skyMesh.material as THREE.MeshBasicMaterial).map = this.skyTextures[t];
    (this.skyMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;

    const baseFog = t === 'day' ? route.palette.fogDay : t === 'sunset' ? route.palette.fogSunset : route.palette.fogNight;
    this.roadScene.background = new THREE.Color(baseFog);
    fog.color.setHex(baseFog);
    fog.density = w === 'dust' ? 0.014 : w === 'rain' ? 0.0085 : t === 'night' ? 0.0068 : 0.0046;

    if (t === 'day') {
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = w === 'rain' ? 1.2 : 2.3;
      this.hemiLight.intensity = 1.0;
    } else if (t === 'sunset') {
      this.sunLight.color.setHex(0xffb56e);
      this.sunLight.intensity = 2.0;
      this.hemiLight.intensity = 0.85;
    } else {
      this.sunLight.color.setHex(0x9fb8ff);
      this.sunLight.intensity = 0.8;
      this.hemiLight.intensity = 0.5;
    }

    this.rainPoints.visible = w === 'rain' && this.screen !== 'garage';
    if (this.playerRig) {
      this.playerRig.spotLight.visible = t === 'night' && !this.isSoftwareGl;
      this.playerRig.beams.forEach((b) => {
        (b.material as THREE.MeshBasicMaterial).opacity = t === 'night' ? 0.3 : t === 'sunset' ? 0.16 : 0.04;
      });
    }
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.clearInputs();
    if (screen === 'driving') {
      this.audio.unlock();
      if (this.finishReason !== 'none') this.resetTripState();
    }
    this.audio.applyRadioSettings(
      this.settings.muted,
      this.settings.musicEnabled,
      this.settings.radioIndex,
      screen === 'driving',
    );
    this.rainPoints.visible = this.settings.weather === 'rain' && screen !== 'garage';
    this.emitHud();
  }

  public startNewTrip(): void {
    this.resetTripState();
    this.setScreen('driving');
    this.audio.checkpoint();
  }

  public resetTripState(): void {
    const def = getVehicleDef(this.settings.selectedVehicle);
    this.zPos = -18;
    this.lateralX = 3.2;
    this.speedMs = 0;
    this.steerAngle = 0;
    this.hp = def.maxHp;
    this.maxHp = def.maxHp;
    this.fuel = 100;
    this.lap = 1;
    this.elapsedSec = 0;
    this.totalDrivenM = 0;
    this.finishReason = 'none';
    this.shake = 0;
  }

  public cycleCamera(): void {
    this.audio.tick(520);
    const list: CameraAngle[] = ['chase', 'far', 'hood', 'cinematic'];
    this.cameraAngle = list[(list.indexOf(this.cameraAngle) + 1) % list.length];
    this.emitHud();
  }

  public honk(): void {
    this.audio.horn();
  }

  public clearInputs(): void {
    this.input.gas = false;
    this.input.brake = false;
    this.input.leftBtn = false;
    this.input.rightBtn = false;
    this.input.steerAxis = 0;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('deviceorientation', this.boundOrient);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPtrDown);
    window.addEventListener('pointermove', this.boundPtrMove);
    window.addEventListener('pointerup', this.boundPtrUp);
    window.addEventListener('pointercancel', this.boundPtrUp);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.screen !== 'garage') return;
    this.dragging = true;
    this.lastPX = e.clientX;
    this.lastPY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.dragging || this.screen !== 'garage') return;
    const dx = e.clientX - this.lastPX;
    const dy = e.clientY - this.lastPY;
    this.lastPX = e.clientX;
    this.lastPY = e.clientY;
    this.garageYaw -= dx * 0.008;
    this.garagePitch = Math.max(0.08, Math.min(0.65, this.garagePitch + dy * 0.005));
  }

  public zoomGarage(delta: number): void {
    this.garageDist = Math.max(5.5, Math.min(13.5, this.garageDist + delta));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.screen !== 'driving') return;
    this.audio.unlock();
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.gas = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') this.input.brake = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.leftBtn = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.rightBtn = true;
    if (e.code === 'KeyH' && !e.repeat) this.honk();
    if (e.code === 'KeyC' && !e.repeat) this.cycleCamera();
    if (e.code === 'Escape' && !e.repeat) this.setScreen('paused');
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.gas = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') this.input.brake = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.leftBtn = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.rightBtn = false;
  }

  private updateDriving(dt: number): void {
    const def = getVehicleDef(this.settings.selectedVehicle);
    const route = getRouteDef(this.settings.selectedRoute);
    const hw = route.roadHalfWidth;
    this.elapsedSec += dt;
    if (this.hitCooldown > 0) this.hitCooldown -= dt;

    // Combine steering input across active scheme
    let rawSteer = this.input.steerAxis;
    if (this.input.leftBtn) rawSteer = -1;
    if (this.input.rightBtn) rawSteer = 1;
    if (this.settings.controlScheme === 'tilt' && !this.input.leftBtn && !this.input.rightBtn) {
      rawSteer = this.tiltValue;
    }
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, rawSteer, 10, dt);

    // Acceleration / Brake / Auto-Brake
    if (this.fuel > 0) {
      if (this.input.gas) {
        this.speedMs += def.accel * dt;
      } else if (this.input.brake) {
        if (this.speedMs > 1) this.speedMs -= def.brakePower * dt;
        else this.speedMs -= def.accel * 0.5 * dt;
      } else {
        const drag = this.settings.autoBrake ? 8.5 : 3.6;
        this.speedMs = THREE.MathUtils.damp(this.speedMs, 0, drag * 0.35, dt);
      }
    } else {
      this.speedMs = THREE.MathUtils.damp(this.speedMs, 0, 1.5, dt);
    }

    this.speedMs = Math.max(-10, Math.min(def.maxSpeedMs, this.speedMs));

    // Fuel consumption
    if (Math.abs(this.speedMs) > 0.5) {
      this.fuel = Math.max(0, this.fuel - (0.35 + (Math.abs(this.speedMs) / def.maxSpeedMs) * 0.9) * dt);
    }

    // Move along curved highway spline
    const dzMove = this.speedMs * dt;
    this.zPos -= dzMove;
    this.totalDrivenM += Math.max(0, dzMove);

    // Lateral steering relative to road direction
    const steerLatSpeed = def.turnRate * 6.8 * Math.min(1, Math.abs(this.speedMs) / 7);
    this.lateralX += this.steerAngle * steerLatSpeed * (this.speedMs >= 0 ? 1 : -1) * dt;

    // Soft shoulder guard collision + damage
    const maxLat = hw + 1.8 - def.width * 0.45;
    if (Math.abs(this.lateralX) > maxLat) {
      this.lateralX = Math.sign(this.lateralX) * maxLat;
      if (Math.abs(this.speedMs) > 8 && this.hitCooldown <= 0) {
        const dmg = Math.max(2, Math.round(Math.abs(this.speedMs) * 0.25));
        this.hp = Math.max(0, this.hp - dmg);
        this.speedMs *= 0.68;
        this.shake = 0.55;
        this.hitCooldown = 0.45;
        this.audio.crash(Math.min(1, Math.abs(this.speedMs) / 30));
      }
    }

    // AI traffic collision
    for (let i = 0; i < this.world.traffic.length; i++) {
      const t = this.world.traffic[i];
      if (Math.abs(t.z - this.zPos) < 4.8 && Math.abs(t.laneOffset - this.lateralX) < 2.2) {
        if (this.hitCooldown <= 0) {
          this.hp = Math.max(0, this.hp - 12);
          this.speedMs *= 0.35;
          this.shake = 0.9;
          this.hitCooldown = 0.8;
          this.audio.crash(0.9);
        }
      }
    }

    // Fuel zone auto-refill
    for (let i = 0; i < this.world.fuelStopsZ.length; i++) {
      if (Math.abs(this.zPos - this.world.fuelStopsZ[i]) < 12 && this.lateralX > hw * 0.25 && this.fuel < 99.5) {
        this.fuel = Math.min(100, this.fuel + 36 * dt);
      }
    }

    // Laps & Route Completion!
    if (this.zPos <= -this.world.lengthM + 16) {
      if (this.lap < route.laps) {
        this.lap += 1;
        this.zPos = -18;
        this.audio.checkpoint();
      } else {
        this.finishReason = 'completed';
        this.screen = 'finished';
        this.audio.checkpoint();
        this.onComplete?.(Math.round(this.elapsedSec), Math.round(((this.maxHp - this.hp) / this.maxHp) * 100));
        this.clearInputs();
        this.audio.updateEngine(0, false);
        this.emitHud();
        return;
      }
    }

    if (this.hp <= 0) {
      this.finishReason = 'wrecked';
      this.screen = 'finished';
      this.clearInputs();
      this.audio.updateEngine(0, false);
      this.emitHud();
      return;
    }

    this.audio.updateEngine(Math.abs(this.speedMs) / def.maxSpeedMs, this.fuel > 0);
  }

  private updateTraffic(dt: number): void {
    const len = this.world.lengthM;
    for (let i = 0; i < this.world.traffic.length; i++) {
      const t = this.world.traffic[i];
      t.z += t.dir * t.speed * dt;
      if (t.z < -len + 20) t.z = -15;
      if (t.z > -10) t.z = -len + 30;
      const cx = this.world.sampleX(t.z);
      const cy = this.world.sampleY(t.z);
      t.rig.group.position.set(cx + t.laneOffset, cy + 0.04, t.z);
      t.rig.group.rotation.y = this.world.sampleHeading(t.z) + (t.dir === 1 ? Math.PI : 0);
      t.rig.wheels.forEach((w) => { w.rotation.x -= t.speed * dt * 1.8; });
    }
  }

  private syncPlayerMeshAndCamera(dt: number): void {
    const wx = this.world.sampleX(this.zPos) + this.lateralX;
    const wy = this.world.sampleY(this.zPos);
    const roadYaw = this.world.sampleHeading(this.zPos);
    const slope = this.world.sampleSlope(this.zPos);

    if (this.playerRig) {
      this.playerRig.group.position.set(wx, wy + 0.04, this.zPos);
      this.playerRig.group.rotation.set(slope, roadYaw - this.steerAngle * 0.2, 0);
      this.playerRig.frontPivots.forEach((p) => { p.rotation.y = -this.steerAngle * 0.55; });
      this.wheelSpin -= this.speedMs * dt * 2.1;
      this.playerRig.wheels.forEach((w) => { w.rotation.x = this.wheelSpin; });
      this.playerRig.brakeMat.emissiveIntensity = this.input.brake ? 3.8 : 0.65;
    }

    this.skyMesh.position.set(wx, wy, this.zPos);
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(wx, wy, this.zPos);
      const pos = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let ry = pos.getY(i) - dt * 26;
        if (ry < 0) ry = 22;
        pos.setY(i, ry);
      }
      pos.needsUpdate = true;
    }

    if (this.screen === 'home') {
      // Iconic hero framing for the Yemen Highway home screen (leaves left UI panel crystal clear!)
      const sway = Math.sin(this.animTime * 0.35) * 1.2;
      this.camera.position.set(wx + 6.2 + sway, wy + 2.8, this.zPos + 8.5);
      this.camera.lookAt(wx - 2.2, wy + 1.8, this.zPos - 9.0);
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
    } else {
      let dist = 9.2;
      let height = 3.6;
      let lookAhead = 14;
      if (this.cameraAngle === 'far') { dist = 13.5; height = 5.6; lookAhead = 18; }
      else if (this.cameraAngle === 'hood') { dist = -0.3; height = 1.95; lookAhead = 28; }
      else if (this.cameraAngle === 'cinematic') { dist = 10.5; height = 2.4; lookAhead = 16; }

      const camX = wx + Math.sin(roadYaw) * dist;
      const camZ = this.zPos + Math.cos(roadYaw) * dist;
      const camY = wy + height;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, 9, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 9, dt);

      if (this.shake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.shake;
        this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.6;
        this.shake = Math.max(0, this.shake - dt * 2.5);
      }

      this.camera.lookAt(
        this.world.sampleX(this.zPos - lookAhead) + this.lateralX * 0.45,
        this.world.sampleY(this.zPos - lookAhead) + 1.5,
        this.zPos - lookAhead,
      );
      const tgtFov = 58 + Math.min(14, Math.abs(this.speedMs) * 0.35);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, tgtFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.sunLight.castShadow) {
      this.sunLight.position.set(wx - 40, wy + 52, this.zPos - 35);
      this.sunLight.target.position.set(wx, wy, this.zPos - 10);
    }
  }

  private emitHud(): void {
    const route = getRouteDef(this.settings.selectedRoute);
    const totalM = route.distanceKm * 1000;
    const lapProg = this.world ? Math.max(0, Math.min(1, (-this.zPos) / this.world.lengthM)) : 0;
    const overallProg = Math.max(0, Math.min(1, ((this.lap - 1) + lapProg) / route.laps));
    const speedKmh = Math.round(Math.abs(this.speedMs) * 3.8);
    const gear = this.speedMs < -0.5 ? 'R' : speedKmh < 3 ? 'N' : speedKmh < 35 ? '1' : speedKmh < 70 ? '2' : speedKmh < 108 ? '3' : '4';

    const nextSt =
      route.stations.find((s) => s.progress > lapProg) || route.stations[route.stations.length - 1];
    const nextDistM = Math.max(0, Math.round((nextSt.progress - lapProg) * (totalM / route.laps)));
    const hw = route.roadHalfWidth;
    const inFuel = this.world
      ? this.world.fuelStopsZ.some((fz) => Math.abs(this.zPos - fz) < 12 && this.lateralX > hw * 0.25)
      : false;

    const trafficRel = this.world
      ? this.world.traffic
          .filter((t) => Math.abs(t.z - this.zPos) < 95)
          .map((t) => ({ dx: t.laneOffset - this.lateralX, dz: t.z - this.zPos }))
      : [];

    this.onHud({
      screen: this.screen,
      speedKmh,
      gear,
      rpmRatio: Math.min(1, (speedKmh % 42) / 42 + (speedKmh > 10 ? 0.18 : 0)),
      damagePct: Math.max(0, Math.min(100, Math.round(((this.maxHp - this.hp) / this.maxHp) * 100))),
      fuelPct: Math.round(this.fuel),
      distanceDoneM: Math.round(overallProg * totalM),
      totalDistanceM: totalM,
      progressRatio: overallProg,
      lap: this.lap,
      totalLaps: route.laps,
      elapsedSec: Math.round(this.elapsedSec),
      nextStationName: nextSt.name,
      nextStationDistM: nextDistM,
      headingDeg: this.world ? Math.round((this.world.sampleHeading(this.zPos) * 180) / Math.PI) : 0,
      cameraAngle: this.cameraAngle,
      inFuelZone: inFuel,
      finishReason: this.finishReason,
      roadOffsetNorm: Math.max(-1, Math.min(1, this.lateralX / hw)),
      elevationM: Math.round(route.elevationDropM * (1 - lapProg)),
      trafficRel,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.animTime += dt;

    if (this.screen === 'garage') {
      if (!this.dragging) this.garageYaw += dt * 0.25;
      this.camera.position.set(
        Math.sin(this.garageYaw) * this.garageDist * Math.cos(this.garagePitch * 0.4),
        1.4 + Math.sin(this.garagePitch) * this.garageDist * 0.58,
        Math.cos(this.garageYaw) * this.garageDist * Math.cos(this.garagePitch * 0.4),
      );
      this.camera.lookAt(0, 1.25, 0);
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.garageScene, this.camera);
    } else {
      if (this.world) {
        this.updateTraffic(dt);
        if (this.screen === 'driving') this.updateDriving(dt);
        this.syncPlayerMeshAndCamera(dt);
        this.renderer.render(this.roadScene, this.camera);
      }
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) this.afterDraw(() => this.loop(performance.now()));
    else this.frameId = window.requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('deviceorientation', this.boundOrient);
    window.removeEventListener('pointermove', this.boundPtrMove);
    window.removeEventListener('pointerup', this.boundPtrUp);
    window.removeEventListener('pointercancel', this.boundPtrUp);
    this.audio.dispose();
    this.loader?.dispose();
    this.world?.dispose();
    this.playerRig?.dispose();
    this.garageRig?.dispose();
    this.renderer?.dispose();
  }
}
