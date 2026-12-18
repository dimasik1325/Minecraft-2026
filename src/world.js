import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WORLD_SIZE = 56;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WORLD_MIN_Z = -56;
export const WORLD_MAX_Z = 28;
export const WORLD_DEPTH = WORLD_MAX_Z - WORLD_MIN_Z;
export const CRYO_BARRIER_Z = -20;
export const CORE_POSITION = Object.freeze({ x: 0, z: -48 });

export const BLOCK_INFO = {
  grass: { name: 'НЕОНОВЫЙ ДЁРН', color: 0x1d5b50, emissive: 0x073c35, emissiveIntensity: 0.35, roughness: 0.82, metalness: 0.12 },
  dirt: { name: 'ПЛОТНЫЙ ГРУНТ', color: 0x1b2940, emissive: 0x050b16, emissiveIntensity: 0.15, roughness: 0.95, metalness: 0.05 },
  stone: { name: 'БАЗАЛЬТ', color: 0x303a52, emissive: 0x080d1c, emissiveIntensity: 0.18, roughness: 0.88, metalness: 0.18 },
  neon: { name: 'НЕОНОВЫЙ БЛОК', color: 0x2bd9cb, emissive: 0x19d9cb, emissiveIntensity: 1.25, roughness: 0.32, metalness: 0.45 },
  glass: { name: 'УМНОЕ СТЕКЛО', color: 0x78d9ee, emissive: 0x1b6f8c, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.42 },
  crystal: { name: 'КРИСТАЛЛ ВОЙДА', color: 0xa778ff, emissive: 0x7c3cff, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.3 },
  metal: { name: 'ТИТАНОВЫЙ БЛОК', color: 0x71879b, emissive: 0x101c2a, emissiveIntensity: 0.25, roughness: 0.28, metalness: 0.88 },
  lamp: { name: 'ФОТОННАЯ ЛАМПА', color: 0xc9fff7, emissive: 0x8ffff1, emissiveIntensity: 2.8, roughness: 0.25, metalness: 0.15 },
  portal: { name: 'ПОРТАЛЬНЫЙ БЛОК', color: 0xd05cff, emissive: 0xa51fff, emissiveIntensity: 2.1, roughness: 0.25, metalness: 0.35 },
  ice: { name: 'КРИО-ЛЁД', color: 0x83cfe4, emissive: 0x1b5d78, emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.28 },
  snow: { name: 'НЕОНОВЫЙ СНЕГ', color: 0xb9d8e5, emissive: 0x294b60, emissiveIntensity: 0.28, roughness: 0.92, metalness: 0.04 },
  holo: { name: 'ГОЛОГРАММНЫЙ БЛОК', color: 0x55e6ff, emissive: 0x00c8ff, emissiveIntensity: 1.7, roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.48 },
};

const keyOf = (x, y, z) => `${x},${y},${z}`;
const fract = (n) => n - Math.floor(n);
const hash = (x, z, seed = 0) => fract(Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123);
const smooth = (t) => t * t * (3 - 2 * t);

function noise2(x, z, seed = 0) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash(ix, iz, seed);
  const b = hash(ix + 1, iz, seed);
  const c = hash(ix, iz + 1, seed);
  const d = hash(ix + 1, iz + 1, seed);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, fx), THREE.MathUtils.lerp(c, d, fx), fz);
}

function canvasTexture(draw, width = 512, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  draw(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeGlowTexture() {
  return canvasTexture((ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, 'rgba(160,190,255,0.8)');
    gradient.addColorStop(0.18, 'rgba(112,139,255,0.35)');
    gradient.addColorStop(0.5, 'rgba(88,74,190,0.1)');
    gradient.addColorStop(1, 'rgba(40,30,100,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }, 256, 256);
}

function mergeStaticMeshes(group, exclude = new Set()) {
  const batches = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || exclude.has(child) || Array.isArray(child.material) || child.material.isShaderMaterial) continue;
    child.updateMatrix();
    const key = `${child.material.uuid}/${child.castShadow}/${child.receiveShadow}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(child);
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => {
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrix);
      return geometry;
    });
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((geometry) => geometry.dispose());
    if (!merged) continue;
    const combined = new THREE.Mesh(merged, meshes[0].material);
    combined.castShadow = meshes[0].castShadow;
    combined.receiveShadow = meshes[0].receiveShadow;
    combined.name = `Merged ${meshes.length} static parts`;
    meshes.forEach((mesh) => group.remove(mesh));
    group.add(combined);
  }
}

function makeLabelTexture(title, subtitle, accent = '#59f7e8') {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(4,12,25,0.78)';
    ctx.strokeStyle = 'rgba(89,247,232,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(8, 8, 9, h - 16);
    ctx.font = '600 54px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e6fffc';
    ctx.fillText(title, w / 2, h * 0.47);
    ctx.font = '500 23px Arial';
    ctx.fillStyle = accent;
    ctx.fillText(subtitle, w / 2, h * 0.72);
    ctx.fillStyle = 'rgba(89,247,232,0.5)';
    for (let x = 40; x < w - 30; x += 24) ctx.fillRect(x, h - 28, 12, 2);
  }, 1024, 256);
}

export class VoxelWorld {
  constructor(scene) {
    this.scene = scene;
    this.blocks = new Map();
    this.baseHeight = new Map();
    this.blockMeshes = [];
    this.blockGroup = new THREE.Group();
    this.blockGroup.name = 'Voxel terrain';
    this.scene.add(this.blockGroup);
    this.decor = new THREE.Group();
    this.decor.name = 'Future structures';
    this.scene.add(this.decor);
    this.animatedCrystals = [];
    this.floatingIslands = [];
    this.drones = [];
    this.portalBits = [];
    this.coreRings = [];
    this.auroraMaterials = [];
    this.elapsed = 0;
    this.animationsEnabled = true;
    this.biome = 'neon';
    this.portalActivated = false;
    this.coreActivated = false;
    this.shadowQuality = 1024;
    this.geometry = new THREE.BoxGeometry(0.985, 0.985, 0.985);
    this.topGeometry = new THREE.BoxGeometry(0.91, 0.026, 0.91);
    this.materials = {};
    Object.entries(BLOCK_INFO).forEach(([type, info]) => {
      this.materials[type] = new THREE.MeshStandardMaterial({
        color: info.color,
        emissive: info.emissive,
        emissiveIntensity: info.emissiveIntensity,
        roughness: info.roughness,
        metalness: info.metalness,
        transparent: Boolean(info.transparent),
        opacity: info.opacity ?? 1,
        depthWrite: !info.transparent,
      });
    });
    this.topMaterial = new THREE.MeshStandardMaterial({
      color: 0x39c9ba,
      emissive: 0x1b8f83,
      emissiveIntensity: 0.45,
      roughness: 0.5,
      metalness: 0.25,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.generateTerrain();
    this.initialBlocks = new Map(this.blocks);
    this.rebuild();
    this.createEnvironment();
    this.createPortal();
    this.createCity();
    this.createFlora();
    this.createCryoBiome();
    this.createFloatingIslands();
    this.createDrones();
    this.createParticles();
  }

  terrainHeight(x, z) {
    const broad = noise2(x * 0.075, z * 0.075, 3) - 0.5;
    const detail = noise2(x * 0.19 + 13, z * 0.19 - 7, 8) - 0.5;
    let height = Math.floor(4.6 + broad * 7 + detail * 2.2);
    const distance = Math.hypot(x, z + 1);
    if (distance < 8) height = 4;
    else if (distance < 14) {
      const blend = smooth((distance - 8) / 6);
      height = Math.round(THREE.MathUtils.lerp(4, height, blend));
    }
    const portalDistance = Math.hypot(x, z + 12);
    if (portalDistance < 5.5) height = Math.min(height, 4);

    const cryoBlend = smooth(THREE.MathUtils.clamp((CRYO_BARRIER_Z + 4 - z) / 10, 0, 1));
    if (cryoBlend > 0) {
      const cryoHeight = Math.floor(4.8 + (noise2(x * 0.09, z * 0.09, 23) - 0.5) * 8 + (noise2(x * 0.21, z * 0.21, 29) - 0.5) * 2);
      height = Math.round(THREE.MathUtils.lerp(height, cryoHeight, cryoBlend));
    }
    if (Math.abs(x) <= 1 && z < -14) {
      const roadBlend = smooth(THREE.MathUtils.clamp((-14 - z) / 6, 0, 1));
      height = Math.round(THREE.MathUtils.lerp(height, 4, roadBlend));
    }
    if (Math.hypot(x, z - CORE_POSITION.z) < 6) height = 4;
    return THREE.MathUtils.clamp(height, 2, 10);
  }

  generateTerrain() {
    for (let x = -WORLD_HALF; x < WORLD_HALF; x++) {
      for (let z = WORLD_MIN_Z; z < WORLD_MAX_Z; z++) {
        const h = this.terrainHeight(x, z);
        this.baseHeight.set(`${x},${z}`, h);
        const cryo = z < CRYO_BARRIER_Z;
        const onPath = Math.abs(x) <= 1 && z >= CORE_POSITION.z - 4 && z <= 13;
        const inPlaza = Math.hypot(x, z + 12) < 5 || Math.hypot(x, z - CORE_POSITION.z) < 6;
        for (let y = Math.max(0, h - 3); y <= h; y++) {
          let type;
          if (cryo) type = y === h ? (hash(x, z, 61) > 0.68 ? 'snow' : 'ice') : y === h - 1 ? 'ice' : 'stone';
          else type = y === h ? 'grass' : y === h - 1 ? 'dirt' : 'stone';
          if (y === h && (onPath || inPlaza)) type = 'metal';
          if (y < h - 1 && hash(x + y * 3, z - y, 11) > 0.965) type = 'crystal';
          this.blocks.set(keyOf(x, y, z), type);
        }
      }
    }
  }

  rebuild() {
    for (const mesh of this.blockMeshes) this.blockGroup.remove(mesh);
    for (const child of [...this.blockGroup.children]) {
      if (child.userData.isTopOverlay) this.blockGroup.remove(child);
    }
    this.blockMeshes = [];
    const groups = new Map();
    for (const [key, type] of this.blocks) {
      if (!groups.has(type)) groups.set(type, []);
      const [x, y, z] = key.split(',').map(Number);
      groups.get(type).push({ x, y, z, key });
    }
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    for (const [type, list] of groups) {
      const mesh = new THREE.InstancedMesh(this.geometry, this.materials[type], list.length);
      mesh.name = `Blocks: ${type}`;
      mesh.userData.coords = list;
      mesh.userData.blockType = type;
      mesh.castShadow = !['grass', 'dirt', 'glass'].includes(type);
      mesh.receiveShadow = true;
      list.forEach((block, index) => {
        matrix.makeTranslation(block.x + 0.5, block.y + 0.5, block.z + 0.5);
        mesh.setMatrixAt(index, matrix);
        const variation = 0.82 + hash(block.x + block.y * 7, block.z, 19) * 0.26;
        color.setRGB(variation, variation, variation);
        mesh.setColorAt(index, color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.blockGroup.add(mesh);
      this.blockMeshes.push(mesh);
    }
    const grass = groups.get('grass') || [];
    if (grass.length) {
      const overlay = new THREE.InstancedMesh(this.topGeometry, this.topMaterial, grass.length);
      overlay.userData.isTopOverlay = true;
      overlay.receiveShadow = true;
      grass.forEach((block, index) => {
        matrix.makeTranslation(block.x + 0.5, block.y + 1.002, block.z + 0.5);
        overlay.setMatrixAt(index, matrix);
        const variation = 0.65 + hash(block.x, block.z, 27) * 0.45;
        color.setRGB(variation, variation, variation);
        overlay.setColorAt(index, color);
      });
      overlay.instanceMatrix.needsUpdate = true;
      if (overlay.instanceColor) overlay.instanceColor.needsUpdate = true;
      overlay.computeBoundingSphere();
      this.blockGroup.add(overlay);
    }
  }

  getBlock(x, y, z) {
    return this.blocks.get(keyOf(x, y, z)) || null;
  }

  isSolid(x, y, z) {
    return this.blocks.has(keyOf(x, y, z));
  }

  isInside(x, z) {
    return x >= -WORLD_HALF && x < WORLD_HALF && z >= WORLD_MIN_Z && z < WORLD_MAX_Z;
  }

  setBlock(x, y, z, type) {
    if (!BLOCK_INFO[type] || y < 0 || y > 40) return false;
    if (!this.isInside(x, z)) return false;
    this.blocks.set(keyOf(x, y, z), type);
    this.rebuild();
    return true;
  }

  removeBlock(x, y, z) {
    if (y <= 0 || !this.blocks.has(keyOf(x, y, z))) return false;
    this.blocks.delete(keyOf(x, y, z));
    this.rebuild();
    return true;
  }

  getBaseHeight(x, z) {
    return this.baseHeight.get(`${Math.floor(x)},${Math.floor(z)}`) ?? 4;
  }

  getColumnHeight(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    for (let y = 35; y >= 0; y--) if (this.isSolid(ix, y, iz)) return y;
    return -1;
  }

  getSpawn() {
    const x = 0;
    const z = 10;
    return new THREE.Vector3(x + 0.5, this.getColumnHeight(x, z) + 1.05, z + 0.5);
  }

  getEdits() {
    const edits = [];
    const keys = new Set([...this.initialBlocks.keys(), ...this.blocks.keys()]);
    for (const key of keys) {
      const before = this.initialBlocks.get(key) || null;
      const after = this.blocks.get(key) || null;
      if (before !== after) {
        const [x, y, z] = key.split(',').map(Number);
        edits.push({ x, y, z, type: after });
      }
    }
    return edits;
  }

  applyEdits(edits) {
    if (!Array.isArray(edits)) return;
    for (const edit of edits) {
      if (!edit || !Number.isFinite(edit.x + edit.y + edit.z)) continue;
      const key = keyOf(edit.x, edit.y, edit.z);
      if (edit.type && BLOCK_INFO[edit.type]) this.blocks.set(key, edit.type);
      else this.blocks.delete(key);
    }
    this.rebuild();
  }

  reset() {
    this.blocks = new Map(this.initialBlocks);
    this.rebuild();
  }

  setPortalActivated(active) {
    this.portalActivated = Boolean(active);
    if (this.barrierGroup) this.barrierGroup.visible = !this.portalActivated;
    if (this.portalLight) this.portalLight.intensity = this.portalActivated ? 75 : 42;
  }

  setCoreActivated(active) {
    this.coreActivated = Boolean(active);
    if (this.coreMaterial) {
      this.coreMaterial.color.set(this.coreActivated ? 0x45c4e6 : 0x38516b);
      this.coreMaterial.emissive.set(this.coreActivated ? 0x147a9c : 0x1b4c68);
      this.coreMaterial.emissiveIntensity = this.coreActivated ? 0.9 : 0.45;
      this.coreMaterial.needsUpdate = true;
    }
    if (this.coreLight) this.coreLight.intensity = this.coreActivated ? 20 : 10;
    this.auroraMaterials.forEach((material) => { material.uniforms.uPower.value = this.coreActivated ? 1.35 : 0.55; });
    if (this.coreLabel) {
      const previous = this.coreLabel.material.map;
      this.coreLabel.material.map = this.coreActivated
        ? makeLabelTexture('CRYO CORE', 'ЯДРО АКТИВНО // АВРОРА ОНЛАЙН', '#8affea')
        : makeLabelTexture('CRYO CORE', 'ЯДРО ОЖИДАЕТ АКТИВАЦИИ', '#78dfff');
      this.coreLabel.material.needsUpdate = true;
      previous?.dispose();
    }
  }

  setBiome(biome) {
    const next = biome === 'cryo' ? 'cryo' : 'neon';
    if (this.biome === next) return;
    this.biome = next;
    const cryo = next === 'cryo';
    if (this.scene.fog) this.scene.fog.color.set(cryo ? 0x0b1c2c : 0x080d20);
    if (this.scene.background?.isColor) this.scene.background.set(cryo ? 0x071322 : 0x050816);
    if (this.hemi) {
      this.hemi.color.set(cryo ? 0xa9ddff : 0x8ea7ff);
      this.hemi.groundColor.set(cryo ? 0x102c3c : 0x082a29);
    }
    if (this.keyLight) this.keyLight.color.set(cryo ? 0xd5efff : 0xb5eaff);
  }

  setShadowQuality(size) {
    const quality = [512, 1024, 2048].includes(Number(size)) ? Number(size) : 1024;
    if (this.shadowQuality === quality || !this.keyLight) return;
    this.shadowQuality = quality;
    if (this.keyLight.shadow.map) {
      this.keyLight.shadow.map.dispose();
      this.keyLight.shadow.map = null;
    }
    this.keyLight.shadow.mapSize.set(quality, quality);
  }

  enableCompatibilityMaterials() {
    const cache = new Map();
    const convert = (material) => {
      if (!material?.isMeshStandardMaterial) return material;
      if (cache.has(material)) return cache.get(material);
      const simple = new THREE.MeshLambertMaterial({
        color: material.color,
        emissive: material.emissive,
        emissiveIntensity: material.emissiveIntensity * 0.8,
        map: material.map,
        transparent: material.transparent,
        opacity: material.opacity,
        side: material.side,
        depthWrite: material.depthWrite,
        depthTest: material.depthTest,
        blending: material.blending,
        vertexColors: material.vertexColors,
        flatShading: material.flatShading,
        fog: material.fog,
      });
      cache.set(material, simple);
      return simple;
    };
    Object.keys(this.materials).forEach((type) => { this.materials[type] = convert(this.materials[type]); });
    this.topMaterial = convert(this.topMaterial);
    this.coreMaterial = convert(this.coreMaterial);
    this.cryoIceMaterial = convert(this.cryoIceMaterial);
    this.scene.traverse((object) => {
      if (!object.material) return;
      object.material = Array.isArray(object.material) ? object.material.map(convert) : convert(object.material);
    });
  }

  raycast(raycaster, maxDistance = 7) {
    raycaster.far = maxDistance;
    const hits = raycaster.intersectObjects(this.blockMeshes, false);
    if (!hits.length) return null;
    const hit = hits[0];
    const block = hit.object.userData.coords[hit.instanceId];
    if (!block) return null;
    const local = hit.point.clone().sub(new THREE.Vector3(block.x + 0.5, block.y + 0.5, block.z + 0.5));
    const ax = Math.abs(local.x);
    const ay = Math.abs(local.y);
    const az = Math.abs(local.z);
    const normal = new THREE.Vector3();
    if (ax >= ay && ax >= az) normal.x = Math.sign(local.x) || 1;
    else if (ay >= az) normal.y = Math.sign(local.y) || 1;
    else normal.z = Math.sign(local.z) || 1;
    return { ...hit, block, normal, type: hit.object.userData.blockType };
  }

  createEnvironment() {
    this.scene.background = new THREE.Color(0x050816);
    this.scene.fog = new THREE.FogExp2(0x080d20, 0.0115);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(350, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vPos; void main(){ float h = normalize(vPos).y; vec3 low = vec3(0.025,0.035,0.09); vec3 mid = vec3(0.075,0.045,0.16); vec3 high = vec3(0.008,0.018,0.055); vec3 col = mix(low, mid, exp(-abs(h)*7.0)); col = mix(col, high, smoothstep(0.0,0.75,h)); gl_FragColor = vec4(col,1.0); }`,
      }),
    );
    sky.name = 'Gradient sky';
    this.scene.add(sky);

    const starPositions = [];
    for (let i = 0; i < 1400; i++) {
      const theta = hash(i, 1, 31) * Math.PI * 2;
      const phi = Math.acos(2 * hash(i, 2, 32) - 1);
      const radius = 170 + hash(i, 3, 33) * 100;
      starPositions.push(radius * Math.sin(phi) * Math.cos(theta), Math.abs(radius * Math.cos(phi)) * 0.75 + 8, radius * Math.sin(phi) * Math.sin(theta));
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    this.stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xb9d7ff, size: 0.42, transparent: true, opacity: 0.78, depthWrite: false, fog: false }));
    this.scene.add(this.stars);

    const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 24), new THREE.MeshBasicMaterial({ color: 0x9aabff, fog: false }));
    moon.position.set(-68, 52, -125);
    this.scene.add(moon);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0x899cff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.position.copy(moon.position);
    glow.scale.set(48, 48, 1);
    this.scene.add(glow);
    const moonRing = new THREE.Mesh(new THREE.TorusGeometry(13, 0.12, 6, 96), new THREE.MeshBasicMaterial({ color: 0x626fc4, transparent: true, opacity: 0.35, fog: false }));
    moonRing.position.copy(moon.position);
    moonRing.rotation.set(1.15, 0.25, 0.35);
    this.scene.add(moonRing);

    const grid = new THREE.GridHelper(280, 100, 0x1b5a70, 0x15243e);
    grid.position.y = -3.8;
    grid.material.transparent = true;
    grid.material.opacity = 0.16;
    grid.material.depthWrite = false;
    this.scene.add(grid);

    const hemi = new THREE.HemisphereLight(0x8ea7ff, 0x082a29, 2.0);
    this.hemi = hemi;
    this.scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xb5eaff, 2.6);
    this.keyLight = keyLight;
    keyLight.position.set(-24, 38, 18);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -38;
    keyLight.shadow.camera.right = 38;
    keyLight.shadow.camera.top = 38;
    keyLight.shadow.camera.bottom = -38;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 100;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);
    const rim = new THREE.DirectionalLight(0x9b5cff, 1.4);
    rim.position.set(25, 15, -30);
    this.scene.add(rim);
  }

  createPortal() {
    const group = new THREE.Group();
    const ground = this.getBaseHeight(0, -12) + 1;
    group.position.set(0, ground, -12);
    group.name = 'Nexus portal';
    this.portal = group;
    this.decor.add(group);

    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x26344a, metalness: 0.9, roughness: 0.25 });
    const purple = new THREE.MeshStandardMaterial({ color: 0x6e3ea0, emissive: 0xa855f7, emissiveIntensity: 3.2, metalness: 0.65, roughness: 0.22 });
    const cyan = new THREE.MeshBasicMaterial({ color: 0x69fff1 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.2, 12, 80), purple);
    ring.position.y = 4.25;
    ring.castShadow = true;
    group.add(ring);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.035, 6, 96), cyan);
    outerRing.position.y = 4.25;
    group.add(outerRing);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.045, 6, 96), new THREE.MeshBasicMaterial({ color: 0xb78aff, transparent: true, opacity: 0.75 }));
    innerRing.position.y = 4.25;
    group.add(innerRing);

    this.portalMaterial = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float a=atan(p.y,p.x); float swirl=sin(a*5.0-uTime*1.7+r*13.0)*0.5+0.5; float rings=sin(r*30.0-uTime*3.2)*0.5+0.5; vec3 col=mix(vec3(0.05,0.75,1.0),vec3(0.62,0.16,1.0),swirl); float alpha=(1.0-smoothstep(0.72,1.0,r))*(0.16+0.24*swirl+0.1*rings); gl_FragColor=vec4(col*(1.15+rings*0.55),alpha); }`,
    });
    const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(2.96, 64), this.portalMaterial);
    portalDisc.position.set(0, 4.25, -0.03);
    group.add(portalDisc);

    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.35, 1.5), darkMetal);
      base.position.set(side * 3.85, 0.18, 0);
      base.castShadow = true;
      group.add(base);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.25, 0.72), darkMetal);
      pylon.position.set(side * 3.85, 1.9, 0);
      pylon.castShadow = true;
      group.add(pylon);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.65, 0.76), side < 0 ? cyan : purple);
      strip.position.set(side * 3.85, 1.95, 0);
      group.add(strip);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), side < 0 ? cyan : purple);
      cap.position.set(side * 3.85, 3.95, 0);
      cap.rotation.z = Math.PI / 4;
      group.add(cap);
      this.animatedCrystals.push({ mesh: cap, baseY: cap.position.y, phase: side, speed: 1.4, spin: 0.35 });
    }
    for (let i = 0; i < 3; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(5.8 - i * 0.7, 0.18, 1.1 + i * 0.55), darkMetal);
      step.position.set(0, 0.09 + i * 0.02, 1.2 + i * 0.45);
      step.receiveShadow = true;
      group.add(step);
    }

    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture('NEXUS PORTAL', 'СЕКТОР 07  //  СТАБИЛЬНЫЙ', '#b78aff'), transparent: true, depthWrite: false }));
    label.position.set(0, 8.65, 0);
    label.scale.set(7.2, 1.8, 1);
    group.add(label);
    const light = new THREE.PointLight(0xa855f7, 42, 20, 2);
    this.portalLight = light;
    light.position.set(0, 4.3, 2.2);
    group.add(light);
    const bitGeometry = new THREE.BoxGeometry(0.13, 0.13, 0.13);
    for (let i = 0; i < 12; i++) {
      const bit = new THREE.Mesh(bitGeometry, i % 3 === 0 ? purple : cyan);
      group.add(bit);
      this.portalBits.push({ mesh: bit, phase: (i / 12) * Math.PI * 2, radius: 3.45 + (i % 2) * 0.25 });
    }
    mergeStaticMeshes(group, new Set([
      ...this.portalBits.map((bit) => bit.mesh),
      ...this.animatedCrystals.map((crystal) => crystal.mesh),
    ]));
  }

  createCity() {
    const towerMaterial = new THREE.MeshStandardMaterial({ color: 0x24344a, metalness: 0.65, roughness: 0.42 });
    const towers = [
      [-20, -19, 15, 0x43e8dc], [18, -22, 20, 0x9b5cff], [-23, 10, 11, 0x9b5cff],
      [22, 2, 11, 0x43e8dc], [-13, -25, 9, 0x43e8dc], [25, -5, 10, 0x9b5cff],
    ];
    towers.forEach(([x, z, height, glowColor], towerIndex) => {
      const group = new THREE.Group();
      const ground = this.getBaseHeight(x, z) + 1;
      group.position.set(x, ground, z);
      const width = 2.7 + (towerIndex % 2) * 0.8;
      const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), towerMaterial);
      body.position.y = height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      const glowMaterial = new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.55, metalness: 0.4, roughness: 0.3 });
      for (let y = 2.5; y < height; y += 3.1) {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.07, width + 0.18), glowMaterial);
        floor.position.y = y;
        group.add(floor);
        for (const side of [-1, 1]) {
          const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.55, 0.65, 0.035), glowMaterial);
          windowMesh.position.set(0, y + 1.15, side * (width / 2 + 0.02));
          group.add(windowMesh);
        }
      }
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, height * 0.88, width + 0.12), glowMaterial);
      spine.position.set(width / 2 + 0.03, height * 0.48, 0);
      group.add(spine);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.8, 6), towerMaterial);
      antenna.position.y = height + 1.4;
      group.add(antenna);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMaterial);
      beacon.position.y = height + 2.85;
      group.add(beacon);
      this.animatedCrystals.push({ mesh: beacon, baseY: beacon.position.y, phase: towerIndex, speed: 1.1, spin: 0.8 });
      if (towerIndex === 1) {
        const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture('NEXUS CITY', 'ВЕРХНИЙ УРОВЕНЬ  //  2030', '#59f7e8'), transparent: true, depthWrite: false }));
        label.position.set(0, height * 0.72, width / 2 + 0.15);
        label.scale.set(6.5, 1.63, 1);
        group.add(label);
      }
      mergeStaticMeshes(group, new Set([beacon]));
      this.decor.add(group);
    });
  }

  createFlora() {
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x26354a, metalness: 0.65, roughness: 0.5 });
    const trees = [
      [-7, 5, 1.1, 0x35e6d0], [7, 3, 0.9, 0x9b5cff], [-10, -5, 1.25, 0x35e6d0],
      [10, -7, 1.05, 0x35e6d0], [-6, -17, 0.9, 0x9b5cff], [7, -18, 1.2, 0x35e6d0],
      [-16, 1, 1.1, 0x35e6d0], [15, 6, 0.85, 0x9b5cff], [-15, 17, 1.2, 0x35e6d0],
      [13, 19, 1.05, 0x35e6d0], [20, -13, 1.25, 0x9b5cff], [-21, -9, 0.9, 0x35e6d0],
    ];
    trees.forEach(([x, z, scale, colorValue], index) => {
      const group = new THREE.Group();
      group.position.set(x, this.getBaseHeight(x, z) + 1, z);
      group.scale.setScalar(scale);
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.3, 0.42), trunkMaterial);
      trunk.position.y = 1.15;
      trunk.castShadow = true;
      group.add(trunk);
      const leafMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorValue).multiplyScalar(0.32), emissive: colorValue, emissiveIntensity: 0.65, roughness: 0.65, metalness: 0.18, flatShading: true });
      const crowns = [
        [0, 2.75, 0, 1.75], [-0.85, 2.45, 0.15, 0.9], [0.8, 2.5, 0.25, 0.95],
        [0.1, 2.45, -0.8, 0.9], [0.15, 3.45, 0.1, 0.85],
      ];
      crowns.forEach(([cx, cy, cz, size], crownIndex) => {
        const crown = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.72, size), leafMaterial);
        crown.position.set(cx, cy, cz);
        crown.rotation.y = (index + crownIndex) * 0.37;
        crown.castShadow = true;
        group.add(crown);
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: colorValue }));
      core.position.set(0, 2.1, 0.35);
      group.add(core);
      if (index < 1) {
        const light = new THREE.PointLight(colorValue, 9, 8, 2);
        light.position.set(0, 2.6, 0);
        group.add(light);
      }
      mergeStaticMeshes(group);
      this.decor.add(group);
    });

    const clusters = [
      [-4, 7, 0x52f7e5, 0.8], [4, -3, 0xa855f7, 1], [-5, -10, 0xa855f7, 0.85],
      [5, -15, 0x52f7e5, 1.1], [-12, 11, 0x52f7e5, 0.9], [13, -2, 0xa855f7, 0.8],
    ];
    clusters.forEach(([x, z, colorValue, scale], clusterIndex) => {
      const group = new THREE.Group();
      group.position.set(x, this.getBaseHeight(x, z) + 1, z);
      const material = new THREE.MeshStandardMaterial({ color: colorValue, emissive: colorValue, emissiveIntensity: 1.8, metalness: 0.25, roughness: 0.18, flatShading: true });
      for (let i = 0; i < 4; i++) {
        const height = (0.8 + hash(i, clusterIndex, 41) * 1.25) * scale;
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42 * scale, 0), material);
        crystal.scale.y = height * 1.65;
        crystal.position.set((i - 1.5) * 0.42 * scale, height * 0.72, (hash(i, clusterIndex, 42) - 0.5) * 0.8);
        crystal.rotation.z = (hash(i, clusterIndex, 43) - 0.5) * 0.45;
        crystal.castShadow = true;
        group.add(crystal);
        this.animatedCrystals.push({ mesh: crystal, baseY: crystal.position.y, phase: clusterIndex + i * 0.7, speed: 0.8, spin: 0.12 });
      }
      if (clusterIndex < 2) {
        const light = new THREE.PointLight(colorValue, 13, 9, 2);
        light.position.y = 1.4;
        group.add(light);
      }
      this.decor.add(group);
    });
  }

  createCryoBiome() {
    const group = new THREE.Group();
    group.name = 'Cryo Wastes';
    this.cryoGroup = group;
    this.decor.add(group);

    const iceMaterial = new THREE.MeshStandardMaterial({ color: 0x8edff2, emissive: 0x1d6f8c, emissiveIntensity: 0.75, metalness: 0.28, roughness: 0.18, flatShading: true });
    const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x26394d, metalness: 0.78, roughness: 0.32 });
    const glowMaterial = new THREE.MeshStandardMaterial({ color: 0x8aefff, emissive: 0x39cfff, emissiveIntensity: 1.8, metalness: 0.35, roughness: 0.25 });
    this.cryoIceMaterial = iceMaterial;

    for (let i = 0; i < 2; i++) {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPower: { value: 0.55 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform float uTime; uniform float uPower; varying vec2 vUv; void main(){ float wave=sin(vUv.x*12.0+uTime*0.24)+sin(vUv.x*23.0-uTime*0.17)*0.4; float band=1.0-smoothstep(0.02,0.22,abs(vUv.y-0.54-wave*0.07)); float rays=pow(max(0.0,sin(vUv.x*90.0+wave*2.0)),8.0)*0.28; vec3 col=mix(vec3(0.05,0.9,0.62),vec3(0.38,0.16,0.9),vUv.x); float edges=smoothstep(0.0,0.18,vUv.x)*smoothstep(0.0,0.18,1.0-vUv.x); gl_FragColor=vec4(col*1.25,band*(0.12+rays)*edges*uPower); }`,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(105, 30), material);
      plane.position.set(0, 28 + i * 7, -70 - i * 9);
      plane.rotation.z = i === 0 ? -0.12 : 0.16;
      group.add(plane);
      this.auroraMaterials.push(material);
    }

    const spikes = new THREE.Group();
    const spikeLocations = [
      [-7, -27, 3.8], [6, -29, 4.6], [-11, -34, 5.4], [10, -36, 3.5], [-6, -39, 4.2],
      [7, -43, 5.8], [-12, -46, 4.4], [12, -49, 5.1], [-8, -52, 3.4], [7, -53, 4.1],
      [-18, -29, 5.2], [18, -34, 4.4], [-19, -43, 5.8], [19, -47, 4.7], [-15, -53, 3.8], [15, -54, 5.5],
    ];
    spikeLocations.forEach(([x, z, height], index) => {
      const radius = 0.55 + hash(x, z, 71) * 0.65;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 5), iceMaterial);
      spike.position.set(x, this.getBaseHeight(x, z) + height / 2 + 0.85, z);
      spike.rotation.y = hash(x, z, 72) * Math.PI;
      spike.rotation.z = (hash(x, z, 73) - 0.5) * 0.18;
      spike.castShadow = true;
      spikes.add(spike);
      if (index % 3 === 0) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.55, height * 0.55, 5), iceMaterial);
        shard.position.set(x + 0.8, this.getBaseHeight(x, z) + height * 0.28 + 0.85, z + 0.35);
        shard.rotation.z = -0.28;
        spikes.add(shard);
      }
    });
    mergeStaticMeshes(spikes);
    group.add(spikes);

    [-32, -41].forEach((z, archIndex) => {
      const arch = new THREE.Group();
      arch.position.set(0, this.getBaseHeight(0, z) + 1, z);
      for (const side of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 6.2, 0.85), darkMaterial);
        pylon.position.set(side * 4.1, 3.1, 0);
        pylon.castShadow = true;
        arch.add(pylon);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.5, 0.89), glowMaterial);
        strip.position.set(side * 4.1, 3.15, 0);
        arch.add(strip);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.72, 0.85), darkMaterial);
      beam.position.y = 6.15;
      beam.castShadow = true;
      arch.add(beam);
      const beamGlow = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.09, 0.89), glowMaterial);
      beamGlow.position.y = 5.75;
      arch.add(beamGlow);
      for (let i = 0; i < 7; i++) {
        const length = 0.45 + hash(i, archIndex, 81) * 1.1;
        const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.13, length, 5), iceMaterial);
        icicle.position.set(-3.3 + i * 1.1, 5.65 - length / 2, 0);
        icicle.rotation.z = Math.PI;
        arch.add(icicle);
      }
      mergeStaticMeshes(arch);
      group.add(arch);
    });

    this.barrierGroup = new THREE.Group();
    this.barrierGroup.name = 'Cryo energy barrier';
    this.barrierMaterial = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uOpacity; varying vec2 vUv; void main(){ vec2 cell=abs(fract(vUv*vec2(18.0,6.0))-0.5); float line=smoothstep(0.46,0.5,max(cell.x,cell.y)); float scan=pow(max(0.0,sin(vUv.y*18.0-uTime*2.2)),12.0); float edge=sin(vUv.x*3.14159); vec3 col=mix(vec3(0.08,0.8,1.0),vec3(0.55,0.2,1.0),vUv.y); gl_FragColor=vec4(col*1.4,(0.025+line*0.12+scan*0.08)*edge*uOpacity); }`,
    });
    for (let x = -WORLD_HALF; x < WORLD_HALF; x += 4) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(4.04, 7), this.barrierMaterial);
      plane.position.set(x + 2, this.getBaseHeight(x, CRYO_BARRIER_Z) + 4.1, CRYO_BARRIER_Z);
      this.barrierGroup.add(plane);
    }
    for (let x = -WORLD_HALF; x < WORLD_HALF; x += 8) {
      const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.4, 0.35), darkMaterial);
      emitter.position.set(x, this.getBaseHeight(x, CRYO_BARRIER_Z) + 4.1, CRYO_BARRIER_Z);
      this.barrierGroup.add(emitter);
      const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 6.8, 0.38), glowMaterial);
      lightStrip.position.copy(emitter.position);
      this.barrierGroup.add(lightStrip);
    }
    mergeStaticMeshes(this.barrierGroup);
    group.add(this.barrierGroup);

    const core = new THREE.Group();
    core.position.set(CORE_POSITION.x, this.getBaseHeight(CORE_POSITION.x, CORE_POSITION.z) + 1, CORE_POSITION.z);
    core.name = 'Cryo Core';
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.5, 0.55, 8), darkMaterial);
    base.position.y = 0.28;
    base.castShadow = true;
    core.add(base);
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.09, 8, 48), glowMaterial);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.62;
    core.add(baseRing);
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), darkMaterial);
      pylon.position.set(Math.cos(angle) * 2.65, 1.35, Math.sin(angle) * 2.65);
      core.add(pylon);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMaterial);
      cap.position.set(Math.cos(angle) * 2.65, 2.65, Math.sin(angle) * 2.65);
      core.add(cap);
    }
    this.coreMaterial = new THREE.MeshStandardMaterial({ color: 0x38516b, emissive: 0x1b4c68, emissiveIntensity: 0.45, metalness: 0.35, roughness: 0.18, flatShading: true });
    this.coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), this.coreMaterial);
    this.coreMesh.scale.y = 1.85;
    this.coreMesh.position.y = 3.25;
    this.coreMesh.castShadow = true;
    core.add(this.coreMesh);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85 + i * 0.35, 0.045, 6, 48), glowMaterial);
      ring.position.y = 3.25;
      ring.rotation.set(i * 0.65, i * 0.8, i * 0.4);
      core.add(ring);
      this.coreRings.push(ring);
    }
    this.coreLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture('CRYO CORE', 'ЯДРО ОЖИДАЕТ АКТИВАЦИИ', '#78dfff'), transparent: true, depthWrite: false }));
    this.coreLabel.position.set(0, 7.2, 0);
    this.coreLabel.scale.set(7.2, 1.8, 1);
    core.add(this.coreLabel);
    this.coreLight = new THREE.PointLight(0x59cfff, 10, 20, 2);
    this.coreLight.position.y = 3.2;
    core.add(this.coreLight);
    mergeStaticMeshes(core, new Set([this.coreMesh, ...this.coreRings]));
    this.coreGroup = core;
    group.add(core);

    const snowCount = 650;
    const snowPositions = new Float32Array(snowCount * 3);
    this.snowSpeeds = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (hash(i, 1, 91) - 0.5) * 60;
      snowPositions[i * 3 + 1] = hash(i, 2, 92) * 24 + 2;
      snowPositions[i * 3 + 2] = -54 + hash(i, 3, 93) * 36;
      this.snowSpeeds[i] = 0.45 + hash(i, 4, 94) * 0.85;
    }
    const snowGeometry = new THREE.BufferGeometry();
    snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    this.snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xd7f4ff, size: 0.09, transparent: true, opacity: 0.72, depthWrite: false }));
    group.add(this.snow);
  }

  createFloatingIslands() {
    const islands = [[-19, 15, -27, 1], [20, 17, -31, 1.25], [28, 12, 16, 0.85]];
    islands.forEach(([x, y, z, scale], islandIndex) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.scale.setScalar(scale);
      const rock = new THREE.MeshStandardMaterial({ color: 0x273149, roughness: 0.8, metalness: 0.25, flatShading: true });
      const neon = new THREE.MeshStandardMaterial({ color: 0x2a8f88, emissive: 0x36e8d5, emissiveIntensity: 0.8, roughness: 0.55 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          if (Math.abs(ix) + Math.abs(iz) > 3) continue;
          const block = new THREE.Mesh(this.geometry, neon);
          block.position.set(ix, 0, iz);
          group.add(block);
          if (Math.abs(ix) + Math.abs(iz) < 3) {
            const under = new THREE.Mesh(this.geometry, rock);
            under.position.set(ix, -1 - (2 - Math.abs(ix) - Math.abs(iz)) * 0.45, iz);
            under.scale.setScalar(0.9);
            group.add(under);
          }
        }
      }
      const crystalMaterial = new THREE.MeshStandardMaterial({ color: islandIndex % 2 ? 0xa855f7 : 0x52f7e5, emissive: islandIndex % 2 ? 0xa855f7 : 0x52f7e5, emissiveIntensity: 2, roughness: 0.2 });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), crystalMaterial);
      crystal.scale.y = 2.2;
      crystal.position.y = 1.6;
      group.add(crystal);
      this.animatedCrystals.push({ mesh: crystal, baseY: crystal.position.y, phase: islandIndex * 2, speed: 0.7, spin: 0.25 });
      mergeStaticMeshes(group, new Set([crystal]));
      this.decor.add(group);
      this.floatingIslands.push({ group, baseY: y, phase: islandIndex * 1.8 });
    });
  }

  createDrones() {
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x718399, metalness: 0.9, roughness: 0.25 });
    const glowMaterial = new THREE.MeshBasicMaterial({ color: 0x59f7e8 });
    for (let i = 0; i < 5; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.72), bodyMaterial);
      body.castShadow = false;
      group.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 24), glowMaterial);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.08), bodyMaterial);
        arm.rotation.y = side * Math.PI / 2;
        group.add(arm);
        const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 5, 20), bodyMaterial);
        rotor.rotation.x = Math.PI / 2;
        rotor.position.x = side * 0.62;
        group.add(rotor);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xa855f7 : 0x59f7e8 }));
      eye.position.set(0, -0.03, 0.38);
      group.add(eye);
      mergeStaticMeshes(group, new Set([ring, eye]));
      this.decor.add(group);
      this.drones.push({ group, ring, phase: i * 1.27, radius: 7 + i * 2.1, height: 9 + (i % 3) * 2.5, speed: 0.13 + i * 0.018 });
    }
  }

  createParticles() {
    const positions = [];
    const colors = [];
    const cyan = new THREE.Color(0x59f7e8);
    const purple = new THREE.Color(0xa78bfa);
    for (let i = 0; i < 420; i++) {
      positions.push((hash(i, 1, 51) - 0.5) * 64, hash(i, 2, 52) * 20 + 1, (hash(i, 3, 53) - 0.5) * 64);
      const color = i % 3 === 0 ? purple : cyan;
      colors.push(color.r, color.g, color.b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.particles = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.particles);
  }

  update(time, delta) {
    if (!this.animationsEnabled) delta = 0;
    this.elapsed += delta;
    const t = this.elapsed;
    if (this.portalMaterial) this.portalMaterial.uniforms.uTime.value = t;
    if (this.barrierMaterial) this.barrierMaterial.uniforms.uTime.value = t;
    this.auroraMaterials.forEach((material) => { material.uniforms.uTime.value = t; });
    this.coreRings.forEach((ring, index) => {
      ring.rotation.z += delta * (0.22 + index * 0.08);
      ring.rotation.y += delta * (0.13 + index * 0.05);
    });
    if (this.coreMesh) {
      this.coreMesh.rotation.y += delta * 0.32;
      this.coreMesh.position.y = 3.25 + Math.sin(t * 1.15) * 0.12;
    }
    if (delta > 0 && this.snow?.visible) {
      const attribute = this.snow.geometry.attributes.position;
      for (let i = 0; i < this.snowSpeeds.length; i++) {
        let y = attribute.getY(i) - this.snowSpeeds[i] * delta;
        if (y < 1) y = 25;
        attribute.setY(i, y);
        attribute.setX(i, attribute.getX(i) + Math.sin(t + i) * delta * 0.025);
      }
      attribute.needsUpdate = true;
    }
    this.portalBits.forEach(({ mesh, phase, radius }, index) => {
      const angle = phase + t * (0.22 + (index % 3) * 0.035);
      mesh.position.set(Math.cos(angle) * radius, 4.25 + Math.sin(angle) * radius, 0.25 + Math.sin(angle * 2) * 0.18);
      mesh.rotation.set(angle, angle * 0.7, 0);
    });
    this.animatedCrystals.forEach(({ mesh, baseY, phase, speed, spin }) => {
      mesh.position.y = baseY + Math.sin(t * speed + phase) * 0.09;
      mesh.rotation.y += delta * spin;
    });
    this.floatingIslands.forEach(({ group, baseY, phase }) => {
      group.position.y = baseY + Math.sin(t * 0.35 + phase) * 0.65;
      group.rotation.y = Math.sin(t * 0.1 + phase) * 0.08;
    });
    this.drones.forEach(({ group, ring, phase, radius, height, speed }, index) => {
      const angle = t * speed + phase;
      group.position.set(Math.cos(angle) * radius, height + Math.sin(t * 0.8 + phase) * 0.7, Math.sin(angle) * radius - 4);
      group.rotation.y = -angle + Math.PI / 2;
      group.rotation.z = Math.sin(t + phase) * 0.08;
      ring.rotation.z += delta * (2 + index * 0.2);
    });
    if (this.particles) {
      this.particles.rotation.y = t * 0.006;
      this.particles.position.y = Math.sin(t * 0.18) * 0.5;
    }
    if (this.stars) this.stars.rotation.y = t * 0.0015;
  }
}
