import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { VoxelWorld, BLOCK_INFO, WORLD_HALF, WORLD_MIN_Z, WORLD_MAX_Z, CRYO_BARRIER_Z, CORE_POSITION } from './world.js';
import { MissionManager, MISSION_STEPS, MISSION_TOTAL_XP } from './mission.js';
import { GRAPHICS_PRESETS, DISTANCE_LABELS, DISTANCE_DENSITIES, DISTANCE_FAR } from './graphics.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const clamp = THREE.MathUtils.clamp;
const SETTINGS_KEY = 'nexus-2030-settings-v1';
const WORLD_KEY = 'nexus-2030-world-v1';
const HOTBAR = ['neon', 'glass', 'crystal', 'metal', 'lamp', 'portal', 'ice', 'holo'];

const defaultSettings = {
  sensitivity: 50, fov: 75, distance: 1, sound: true, bobbing: true, volume: 70, invertY: false,
  preset: 'balanced', renderScale: 90, shadows: true, bloom: false, particles: true, animations: true, shadowQuality: 1024,
};
let settings = { ...defaultSettings };
let hasSavedSettings = false;
let hasSavedGraphics = false;
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    settings = { ...settings, ...saved };
    hasSavedSettings = true;
    hasSavedGraphics = Number.isFinite(saved.renderScale);
  }
} catch { /* Storage can be unavailable in private contexts. */ }

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* no-op */ }
}

class AudioEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.enabled = settings.sound;
  }

  level() {
    return this.enabled ? 0.38 * (settings.volume / 100) : 0;
  }

  ensure() {
    if (!this.enabled) return;
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.level();
      this.master.connect(this.context.destination);

      const ambientGain = this.context.createGain();
      ambientGain.gain.value = 0.032;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      ambientGain.connect(filter);
      filter.connect(this.master);
      [55, 82.41, 110.3].forEach((frequency, index) => {
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type = index === 1 ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index * 4 - 3;
        gain.gain.value = index === 2 ? 0.18 : 0.35;
        oscillator.connect(gain);
        gain.connect(ambientGain);
        oscillator.start();
      });
      const lfo = this.context.createOscillator();
      const lfoGain = this.context.createGain();
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(ambientGain.gain);
      lfo.start();
    }
    if (this.context.state === 'suspended') this.context.resume();
    if (this.master) this.master.gain.setTargetAtTime(this.level(), this.context.currentTime, 0.04);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled && !this.context) this.ensure();
    if (this.master && this.context) {
      this.master.gain.cancelScheduledValues(this.context.currentTime);
      this.master.gain.setTargetAtTime(this.level(), this.context.currentTime, 0.04);
    }
  }

  setVolume() {
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.level(), this.context.currentTime, 0.04);
  }

  tone(frequency, duration = 0.1, type = 'sine', volume = 0.08, endFrequency = null) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  select() { this.tone(640, 0.055, 'sine', 0.035, 820); }
  place() { this.tone(280, 0.12, 'triangle', 0.09, 620); }
  break() { this.tone(150, 0.13, 'square', 0.055, 55); }
  jump() { this.tone(180, 0.08, 'sine', 0.025, 260); }
  error() { this.tone(120, 0.16, 'sawtooth', 0.045, 80); }
  confirm() { this.tone(440, 0.18, 'sine', 0.055, 880); }
}

async function init() {
  const canvas = $('#game-canvas');
  const loadingScreen = $('#loading-screen');
  const loaderProgress = $('#loader-progress');
  const loaderStatus = $('#loader-status');
  loaderProgress.style.width = '12%';
  await nextFrame();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (error) {
    loaderStatus.textContent = 'WebGL недоступен. Включи аппаратное ускорение в браузере.';
    throw error;
  }
  const gl = renderer.getContext();
  const debugRenderer = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = debugRenderer ? gl.getParameter(debugRenderer.UNMASKED_RENDERER_WEBGL) : '';
  const softwareRenderer = /swiftshader|llvmpipe|software/i.test(gpuName);
  canvas.dataset.renderMode = softwareRenderer ? 'compatibility' : 'high';
  if (softwareRenderer && !hasSavedGraphics) Object.assign(settings, GRAPHICS_PRESETS.eco.values, { preset: 'eco' });
  settings.renderScale = clamp(Number(settings.renderScale) || 90, 50, 150);
  settings.distance = clamp(Number(settings.distance) || 0, 0, 3);
  settings.shadowQuality = [512, 1024, 2048].includes(Number(settings.shadowQuality)) ? Number(settings.shadowQuality) : 1024;
  const basePixelRatio = softwareRenderer ? 1 : Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(basePixelRatio * settings.renderScale / 100);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = Boolean(settings.shadows);
  renderer.shadowMap.type = settings.shadowQuality >= 1024 ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.08, DISTANCE_FAR[settings.distance] ?? DISTANCE_FAR[1]);
  camera.rotation.order = 'YXZ';
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.48, 0.5, 0.78);
  bloom.enabled = Boolean(settings.bloom);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  loaderProgress.style.width = '32%';
  loaderStatus.textContent = 'Генерация рельефа и неонового биома…';
  await nextFrame();
  const world = new VoxelWorld(scene);
  let savedWorld = null;
  try { savedWorld = JSON.parse(localStorage.getItem(WORLD_KEY) || 'null'); } catch { /* no-op */ }
  if (savedWorld?.edits) world.applyEdits(savedWorld.edits);
  if (softwareRenderer) {
    world.enableCompatibilityMaterials();
    scene.traverse((object) => {
      if (object.isPointLight) object.visible = false;
      if (object.isHemisphereLight) object.intensity *= 0.8;
      if (object.isDirectionalLight) {
        if (object.castShadow) object.intensity *= 0.85;
        else object.visible = false;
      }
    });
  }
  world.animationsEnabled = Boolean(settings.animations);
  if (world.particles) world.particles.visible = Boolean(settings.particles);
  if (world.snow) world.snow.visible = Boolean(settings.particles);
  world.setShadowQuality(settings.shadowQuality);

  loaderProgress.style.width = '76%';
  loaderStatus.textContent = 'Синхронизация портала, крио-ядра и дронов…';
  await nextFrame();

  const audio = new AudioEngine();
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.045, 1.045, 1.045)),
    new THREE.LineBasicMaterial({ color: 0x8ffff4, transparent: true, opacity: 0.92, depthTest: true }),
  );
  highlight.visible = false;
  highlight.renderOrder = 5;
  scene.add(highlight);

  const spawn = world.getSpawn();
  const player = {
    position: spawn.clone(),
    velocity: new THREE.Vector3(),
    yaw: 0,
    pitch: -0.07,
    grounded: false,
    flying: false,
    energy: 100,
    bobTime: 0,
  };
  if (savedWorld?.player && Array.isArray(savedWorld.player.position) && savedWorld.player.position.every(Number.isFinite)) {
    player.position.fromArray(savedWorld.player.position);
    player.yaw = Number.isFinite(savedWorld.player.yaw) ? savedWorld.player.yaw : 0;
    player.pitch = Number.isFinite(savedWorld.player.pitch) ? savedWorld.player.pitch : -0.07;
    player.flying = Boolean(savedWorld.player.flying);
  }

  const mission = new MissionManager(savedWorld?.mission, (event) => handleMissionEvent(event));
  world.setPortalActivated(mission.state.portalActivated);
  world.setCoreActivated(mission.state.coreActivated);
  document.body.classList.toggle('aurora-unlocked', mission.state.coreActivated);
  if (!mission.state.portalActivated && player.position.z < CRYO_BARRIER_Z) player.position.copy(spawn);
  const previousPosition = player.position.clone();

  let state = 'menu';
  let selectedIndex = Math.min(Math.max(savedWorld?.selected ?? 0, 0), HOTBAR.length - 1);
  let currentTarget = null;
  let hasStarted = false;
  let menuTime = 0;
  let elapsed = 0;
  let lastTime = performance.now();
  let hudTimer = 0;
  let mapTimer = 0;
  let fpsFrames = 0;
  let fpsTime = 0;
  let currentFps = 60;
  let toastTimer = null;
  let saveTimer = null;
  let saveIndicatorTimer = null;
  let restartArmed = false;
  let restartTimer = null;
  let openModal = null;
  let skipMouseMoves = 0;
  let currentBiome = player.position.z < CRYO_BARRIER_Z ? 'cryo' : 'neon';
  let barrierHintAt = 0;
  let biomeBannerTimer = null;
  let missionBannerTimer = null;
  let lastShadowSetting = Boolean(settings.shadows);
  const waypointWorld = new THREE.Vector3();
  const waypointProjected = new THREE.Vector3();
  const cameraDirection = new THREE.Vector3();
  const keys = Object.create(null);
  const effects = [];
  const effectGeometry = new THREE.BoxGeometry(0.09, 0.09, 0.09);

  function showToast(message, duration = 2600) {
    clearTimeout(toastTimer);
    $('#toast-text').textContent = message;
    $('#toast').classList.remove('hidden');
    toastTimer = setTimeout(() => $('#toast').classList.add('hidden'), duration);
  }

  function updateQuestUI() {
    const current = mission.current;
    const stepNumber = Math.min(mission.state.step + 1, MISSION_STEPS.length);
    const overall = mission.state.completed ? 1 : (mission.state.step + mission.ratio) / MISSION_STEPS.length;
    $('#quest-step-count').textContent = mission.state.completed ? `${MISSION_STEPS.length} / ${MISSION_STEPS.length}` : `${stepNumber} / ${MISSION_STEPS.length}`;
    $('#quest-title').textContent = current.title;
    $('#quest-description').textContent = current.description;
    $('#objective-short').textContent = current.short;
    $('#biome-label').textContent = mission.state.completed ? 'МИССИЯ ВЫПОЛНЕНА // СВОБОДНАЯ ИГРА' : `ТЕКУЩАЯ ЗАДАЧА // ${stepNumber} ИЗ ${MISSION_STEPS.length}`;
    $('#xp-value').textContent = mission.state.xp;
    $('#quest-reward').textContent = mission.state.completed ? 'ВСЕ НАГРАДЫ ПОЛУЧЕНЫ' : `НАГРАДА +${current.reward} XP`;
    $('#quest-progress-bar').style.width = `${mission.ratio * 100}%`;
    $('#menu-quest-progress').textContent = `${Math.round(overall * 100)}%`;
    $('#menu-quest-bar').style.width = `${overall * 100}%`;
    $('#start-button-label').textContent = mission.state.completed ? 'ПРОДОЛЖИТЬ ИССЛЕДОВАНИЕ' : (savedWorld || mission.state.xp > 0 ? 'ПРОДОЛЖИТЬ МИССИЮ' : 'НАЧАТЬ МИССИЮ');
    let hint = current.hint;
    let progressText = `${Math.round(mission.ratio * 100)}%`;
    if (current.id === 'move') progressText = `${Math.floor(mission.state.progress)} / ${current.goal} М`;
    if (current.id === 'mine' || current.id === 'build') {
      const action = current.id === 'mine' ? 'ЛКМ' : 'ПКМ';
      hint = `${action} · ${Math.floor(mission.state.progress)}/${current.goal}`;
      progressText = `${Math.floor(mission.state.progress)} / ${current.goal}`;
    }
    if (current.id === 'look') progressText = `${Math.min(100, Math.round(mission.ratio * 100))}%`;
    if (['portal', 'reach', 'core'].includes(current.id)) progressText = mission.ratio >= 1 ? 'ГОТОВО' : 'В ПРОЦЕССЕ';
    if (mission.state.completed) progressText = '100%';
    $('#quest-hint').textContent = hint;
    $('#quest-progress-text').textContent = progressText;
    $('#quest-tracker').classList.toggle('completed', mission.state.completed);
  }

  function handleMissionEvent({ type, completedStep }) {
    updateQuestUI();
    saveWorldSoon();
    if (type === 'progress' || type === 'reset') return;
    if (type === 'step') {
      player.energy = Math.min(100, player.energy + 25);
      audio.confirm();
      if (completedStep.id === 'portal') {
        world.setPortalActivated(true);
        showToast(`Портал активирован! Крио-сектор открыт · +${completedStep.reward} XP`, 4200);
      } else {
        showToast(`Задача выполнена: ${completedStep.title} · +${completedStep.reward} XP`, 3600);
      }
    }
    if (type === 'mission') {
      clearTimeout(toastTimer);
      clearTimeout(biomeBannerTimer);
      $('#toast').classList.add('hidden');
      $('#biome-banner').classList.add('hidden');
      $('#interaction-prompt').classList.add('hidden');
      world.setCoreActivated(true);
      document.body.classList.add('aurora-unlocked');
      audio.confirm();
      clearTimeout(missionBannerTimer);
      $('#mission-banner').classList.remove('hidden');
      missionBannerTimer = setTimeout(() => $('#mission-banner').classList.add('hidden'), 7000);
      saveWorldNow();
    }
    updateQuestUI();
  }

  function updateBiome() {
    const next = player.position.z < CRYO_BARRIER_Z ? 'cryo' : 'neon';
    if (next === currentBiome) return;
    currentBiome = next;
    world.setBiome(next);
    $('#biome-hud').textContent = next === 'cryo' ? 'СЕКТОР 02 // CRYO WASTES' : 'СЕКТОР 01 // NEON HAVEN';
    if (next === 'cryo') {
      clearTimeout(biomeBannerTimer);
      $('#biome-banner').classList.remove('hidden');
      biomeBannerTimer = setTimeout(() => $('#biome-banner').classList.add('hidden'), 4500);
    }
  }

  function updateMissionMovement() {
    const travelled = Math.hypot(player.position.x - previousPosition.x, player.position.z - previousPosition.z);
    previousPosition.copy(player.position);
    if (travelled > 0 && travelled < 2) mission.progress('move', travelled);
    updateBiome();
    if (mission.current.id === 'reach') {
      const distance = Math.hypot(player.position.x - CORE_POSITION.x, player.position.z - CORE_POSITION.z);
      mission.updateReach(distance);
    }
  }

  function updateWaypoint() {
    const target = mission.target;
    const waypoint = $('#waypoint');
    if (state !== 'playing' || !target) {
      waypoint.classList.add('hidden');
      return;
    }
    const targetY = world.getBaseHeight(target.x, target.z) + (target.label.includes('ЯДРО') ? 4 : 5);
    waypointWorld.set(target.x, targetY, target.z);
    camera.getWorldDirection(cameraDirection);
    const behind = waypointWorld.clone().sub(camera.position).dot(cameraDirection) < 0;
    waypointProjected.copy(waypointWorld).project(camera);
    let x = (waypointProjected.x * 0.5 + 0.5) * window.innerWidth;
    let y = (-waypointProjected.y * 0.5 + 0.5) * window.innerHeight;
    if (behind) {
      x = window.innerWidth - x;
      y = window.innerHeight - y;
    }
    const marginX = 75;
    const marginTop = 115;
    const marginBottom = 155;
    const outside = behind || x < marginX || x > window.innerWidth - marginX || y < marginTop || y > window.innerHeight - marginBottom;
    x = clamp(x, marginX, window.innerWidth - marginX);
    y = clamp(y, marginTop, window.innerHeight - marginBottom);
    waypoint.style.left = `${x}px`;
    waypoint.style.top = `${y}px`;
    waypoint.classList.toggle('edge', outside);
    waypoint.classList.remove('hidden');
    $('#waypoint-label').textContent = target.label;
    $('#waypoint-distance').textContent = `${Math.round(Math.hypot(player.position.x - target.x, player.position.z - target.z))} М`;
  }

  function updateInteractionPrompt() {
    const prompt = $('#interaction-prompt');
    let interaction = null;
    if (!mission.state.completed && mission.current.id === 'portal' && Math.hypot(player.position.x, player.position.z + 12) < 5.5) interaction = 'portal';
    if (!mission.state.completed && mission.current.id === 'core' && Math.hypot(player.position.x - CORE_POSITION.x, player.position.z - CORE_POSITION.z) < 5.5) interaction = 'core';
    prompt.classList.toggle('hidden', !interaction);
    if (interaction) $('#interaction-text').textContent = interaction === 'portal' ? 'АКТИВИРОВАТЬ NEXUS-ПОРТАЛ' : 'ЗАПУСТИТЬ КРИО-ЯДРО';
  }

  function interactWithMission() {
    const nearPortal = Math.hypot(player.position.x, player.position.z + 12) < 5.5;
    const nearCore = Math.hypot(player.position.x - CORE_POSITION.x, player.position.z - CORE_POSITION.z) < 5.5;
    if (nearPortal && mission.interact('portal')) return;
    if (nearCore && mission.interact('core')) return;
    if (nearPortal || nearCore) showToast(`Сначала выполни задачу: ${mission.current.title}`, 3200);
    else if (mission.target) showToast(`Следуй за маркером: ${mission.target.label}`, 2600);
    else showToast(mission.current.description, 4200);
  }

  function buildHotbar() {
    const hotbar = $('#hotbar');
    hotbar.innerHTML = '';
    HOTBAR.forEach((type, index) => {
      const button = document.createElement('button');
      button.className = 'hotbar-slot';
      button.dataset.index = index;
      button.title = `${BLOCK_INFO[type].name} · клавиша ${index + 1}`;
      button.setAttribute('aria-label', BLOCK_INFO[type].name);
      button.innerHTML = `<span class="slot-key">0${index + 1}</span><span class="block-icon" data-block="${type}"><i class="cube-top"></i><i class="cube-left"></i><i class="cube-right"></i></span><span class="slot-count">∞</span>`;
      button.addEventListener('click', () => selectBlock(index));
      hotbar.appendChild(button);
    });
    selectBlock(selectedIndex, false);
  }

  function selectBlock(index, withSound = true) {
    selectedIndex = (index + HOTBAR.length) % HOTBAR.length;
    $$('.hotbar-slot').forEach((slot, slotIndex) => slot.classList.toggle('selected', slotIndex === selectedIndex));
    $('#selected-block-label').textContent = BLOCK_INFO[HOTBAR[selectedIndex]].name;
    if (withSound) audio.select();
  }

  function updateSoundUI() {
    $('#sound-button use').setAttribute('href', settings.sound ? '#i-volume' : '#i-muted');
    $('#setting-sound').checked = settings.sound;
  }

  function toggleSound() {
    settings.sound = !settings.sound;
    audio.setEnabled(settings.sound);
    saveSettings();
    updateSoundUI();
    showToast(settings.sound ? 'Звук включён' : 'Звук выключен');
    if (settings.sound) audio.confirm();
  }

  function requestLock() {
    if (document.pointerLockElement === canvas) return;
    try {
      const request = canvas.requestPointerLock();
      if (request?.catch) request.catch(() => showToast('Нажми на игровой мир, чтобы захватить курсор'));
    } catch { showToast('Нажми на игровой мир, чтобы захватить курсор'); }
  }

  function closeModal(id = openModal) {
    if (!id) return;
    $(`#${id}`)?.classList.add('hidden');
    if (openModal === id) openModal = null;
    if (!$$('.overlay:not(.hidden)').length) document.body.classList.remove('modal-open');
  }

  function closeAllModals() {
    ['settings-modal', 'help-modal'].forEach((id) => $(`#${id}`).classList.add('hidden'));
    openModal = null;
    document.body.classList.remove('modal-open');
  }

  function showModal(id, tab = null) {
    if (state === 'playing') pauseGame();
    if (openModal && openModal !== id) closeModal(openModal);
    openModal = id;
    const modal = $(`#${id}`);
    modal.classList.remove('hidden');
    modal.scrollTop = 0;
    const dialog = modal.querySelector('.modal');
    if (dialog) dialog.scrollTop = 0;
    if (id === 'settings-modal') showSettingsTab(tab || 'graphics');
    document.body.classList.add('modal-open');
  }

  function startGame() {
    closeAllModals();
    $('#pause-screen').classList.add('hidden');
    $('#menu-screen').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    document.body.classList.add('playing');
    state = 'playing';
    hasStarted = true;
    audio.ensure();
    audio.confirm();
    updateCamera(0);
    requestLock();
    updateQuestUI();
    showToast(mission.state.completed
      ? 'Свободная игра: строй и исследуй. G — настройки графики.'
      : `Задача ${mission.state.step + 1}/${MISSION_STEPS.length}: ${mission.current.short}. Подробности — слева. G — графика.`, 5200);
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    Object.keys(keys).forEach((key) => { keys[key] = false; });
    $('#pause-screen').classList.remove('hidden');
    highlight.visible = false;
    saveWorldNow();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  function resumeGame() {
    closeAllModals();
    $('#pause-screen').classList.add('hidden');
    $('#menu-screen').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    document.body.classList.add('playing');
    state = 'playing';
    audio.ensure();
    requestLock();
  }

  function showMainMenu() {
    state = 'menu';
    closeAllModals();
    clearTimeout(toastTimer);
    $('#toast').classList.add('hidden');
    saveWorldNow();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    $('#pause-screen').classList.add('hidden');
    $('#hud').classList.add('hidden');
    $('#menu-screen').classList.remove('hidden', 'leaving');
    document.body.classList.remove('playing');
    highlight.visible = false;
    Object.keys(keys).forEach((key) => { keys[key] = false; });
    updateQuestUI();
  }

  function respawn(showMessage = true) {
    player.position.copy(world.getSpawn());
    player.velocity.set(0, 0, 0);
    player.yaw = 0;
    player.pitch = -0.07;
    player.energy = 100;
    if (showMessage) showToast('Координаты базы восстановлены');
    saveWorldSoon();
  }

  function saveWorldSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveWorldNow, 300);
  }

  function saveWorldNow() {
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(WORLD_KEY, JSON.stringify({
        version: 2,
        edits: world.getEdits(),
        player: { position: player.position.toArray(), yaw: player.yaw, pitch: player.pitch, flying: player.flying },
        mission: mission.state,
        selected: selectedIndex,
        savedAt: Date.now(),
      }));
      const indicator = $('#save-indicator');
      indicator.classList.add('visible');
      clearTimeout(saveIndicatorTimer);
      saveIndicatorTimer = setTimeout(() => indicator.classList.remove('visible'), 1400);
    } catch { /* The game remains playable without storage. */ }
  }

  function spawnEffect(position, type, count = 9) {
    if (!settings.particles) return;
    const info = BLOCK_INFO[type] || BLOCK_INFO.stone;
    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshBasicMaterial({ color: info.emissive || info.color, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(effectGeometry, material);
      mesh.position.copy(position);
      mesh.scale.setScalar(0.65 + Math.random() * 1.25);
      scene.add(mesh);
      effects.push({
        mesh,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 3.8, Math.random() * 3.2 + 0.8, (Math.random() - 0.5) * 3.8),
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
      });
    }
  }

  function updateTarget() {
    if (state !== 'playing') {
      currentTarget = null;
      highlight.visible = false;
      return;
    }
    raycaster.setFromCamera(screenCenter, camera);
    currentTarget = world.raycast(raycaster, 7);
    if (currentTarget) {
      const { block, type } = currentTarget;
      highlight.position.set(block.x + 0.5, block.y + 0.5, block.z + 0.5);
      highlight.visible = true;
      $('#target-name').textContent = BLOCK_INFO[type]?.name || 'БЛОК';
      $('#target-name').classList.remove('hidden');
      $('#crosshair').classList.add('active');
    } else {
      highlight.visible = false;
      $('#target-name').classList.add('hidden');
      $('#crosshair').classList.remove('active');
    }
  }

  function breakTargetBlock() {
    updateTarget();
    if (!currentTarget) return;
    const { block, type, point } = currentTarget;
    if (block.y <= 0) {
      audio.error();
      showToast('Базальтовый фундамент нельзя разрушить');
      return;
    }
    if (world.removeBlock(block.x, block.y, block.z)) {
      renderer.shadowMap.needsUpdate = true;
      spawnEffect(point, type, 11);
      audio.break();
      mission.progress('mine', 1);
      saveWorldSoon();
      currentTarget = null;
      highlight.visible = false;
    }
  }

  function playerIntersectsBlock(x, y, z) {
    const p = player.position;
    const radius = 0.3;
    return p.x + radius > x && p.x - radius < x + 1 &&
      p.y + 1.78 > y && p.y < y + 1 &&
      p.z + radius > z && p.z - radius < z + 1;
  }

  function placeTargetBlock() {
    updateTarget();
    if (!currentTarget) return;
    const { block, normal, point } = currentTarget;
    const x = block.x + normal.x;
    const y = block.y + normal.y;
    const z = block.z + normal.z;
    if (world.getBlock(x, y, z) || playerIntersectsBlock(x, y, z) || !world.isInside(x, z) || y < 0 || y > 40) {
      audio.error();
      return;
    }
    const type = HOTBAR[selectedIndex];
    if (world.setBlock(x, y, z, type)) {
      renderer.shadowMap.needsUpdate = true;
      spawnEffect(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5).add(point.clone().sub(new THREE.Vector3(block.x + 0.5, block.y + 0.5, block.z + 0.5)).multiplyScalar(0.15)), type, 7);
      audio.place();
      mission.progress('build', 1);
      saveWorldSoon();
    }
  }

  function collides(position) {
    const radius = 0.29;
    const height = 1.78;
    const coreY = world.getBaseHeight(CORE_POSITION.x, CORE_POSITION.z) + 1;
    const coreDX = position.x - CORE_POSITION.x;
    const coreDZ = position.z - CORE_POSITION.z;
    const overlapsCore = (bottom, top) => position.y < top && position.y + height > bottom;
    const baseRadius = 3.5 + radius;
    if (coreDX * coreDX + coreDZ * coreDZ < baseRadius * baseRadius && overlapsCore(coreY, coreY + 0.56)) return true;
    const crystalRadius = 1.2 + radius;
    if (coreDX * coreDX + coreDZ * coreDZ < crystalRadius * crystalRadius && overlapsCore(coreY + 0.94, coreY + 5.57)) return true;
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const pylonX = CORE_POSITION.x + Math.cos(angle) * 2.65;
      const pylonZ = CORE_POSITION.z + Math.sin(angle) * 2.65;
      if (Math.abs(position.x - pylonX) < 0.275 + radius && Math.abs(position.z - pylonZ) < 0.275 + radius && overlapsCore(coreY + 0.25, coreY + 2.45)) return true;
    }
    const minX = Math.floor(position.x - radius);
    const maxX = Math.floor(position.x + radius - 0.00001);
    const minY = Math.floor(position.y + 0.00001);
    const maxY = Math.floor(position.y + height - 0.00001);
    const minZ = Math.floor(position.z - radius);
    const maxZ = Math.floor(position.z + radius - 0.00001);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          if (world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  function updatePlayer(delta) {
    const forwardInput = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    const sideInput = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    const inputLength = Math.hypot(forwardInput, sideInput) || 1;
    const forward = forwardInput / inputLength;
    const side = sideInput / inputLength;
    const sprinting = keys.ShiftLeft || keys.ShiftRight;
    const speed = (player.flying ? 9 : 5.2) * (sprinting ? 1.65 : 1);
    const wishX = (-Math.sin(player.yaw) * forward + Math.cos(player.yaw) * side) * speed;
    const wishZ = (-Math.cos(player.yaw) * forward - Math.sin(player.yaw) * side) * speed;
    const response = 1 - Math.exp(-delta * (player.grounded || player.flying ? 13 : 4.5));
    player.velocity.x = THREE.MathUtils.lerp(player.velocity.x, wishX, response);
    player.velocity.z = THREE.MathUtils.lerp(player.velocity.z, wishZ, response);

    if (player.flying) {
      const vertical = (keys.Space ? 1 : 0) - (keys.ControlLeft || keys.ControlRight ? 1 : 0);
      player.velocity.y = THREE.MathUtils.lerp(player.velocity.y, vertical * speed, 1 - Math.exp(-delta * 10));
      player.energy = Math.max(0, player.energy - delta * (vertical || forwardInput || sideInput ? 1.7 : 0.45));
      if (player.energy <= 0) {
        player.flying = false;
        showToast('Энергия костюма исчерпана — полёт отключён');
      }
    } else {
      player.velocity.y -= 24 * delta;
      if (keys.Space && player.grounded) {
        player.velocity.y = 8.3;
        player.grounded = false;
        audio.jump();
      }
      player.energy = Math.min(100, player.energy + delta * 5.5);
    }

    const oldX = player.position.x;
    player.position.x = clamp(player.position.x + player.velocity.x * delta, -WORLD_HALF + 0.35, WORLD_HALF - 0.35);
    if (collides(player.position)) {
      player.position.x = oldX;
      player.velocity.x = 0;
    }
    const oldZ = player.position.z;
    player.position.z = clamp(player.position.z + player.velocity.z * delta, WORLD_MIN_Z + 0.35, WORLD_MAX_Z - 0.35);
    const barrierBoundary = CRYO_BARRIER_Z + 0.45;
    const crossedBarrier = (oldZ >= barrierBoundary && player.position.z < barrierBoundary) || (oldZ < barrierBoundary && player.position.z >= barrierBoundary);
    if (!mission.state.portalActivated && crossedBarrier) {
      player.position.z = oldZ;
      player.velocity.z = 0;
      const now = performance.now();
      if (now - barrierHintAt > 2500) {
        barrierHintAt = now;
        audio.error();
        showToast('Энергобарьер активен. Сначала выполни задачу и активируй портал.', 3200);
      }
    }
    if (collides(player.position)) {
      player.position.z = oldZ;
      player.velocity.z = 0;
    }
    const oldY = player.position.y;
    player.position.y += player.velocity.y * delta;
    player.grounded = false;
    if (collides(player.position)) {
      player.position.y = oldY;
      if (player.velocity.y < 0) player.grounded = true;
      player.velocity.y = 0;
    } else if (!player.flying && player.velocity.y <= 0) {
      const groundProbe = player.position.clone();
      groundProbe.y -= 0.075;
      player.grounded = collides(groundProbe);
    }

    if (player.position.y < -14) {
      respawn(false);
      showToast('Костюм NEXUS вернул тебя на базу');
      audio.error();
    }
    const horizontalSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    if (player.grounded && horizontalSpeed > 0.5) player.bobTime += delta * horizontalSpeed;
    updateCamera(delta, horizontalSpeed);
    updateMissionMovement();
    updateWaypoint();
    updateInteractionPrompt();
  }

  function updateCamera(delta, horizontalSpeed = 0) {
    if (state === 'menu') return;
    const bobEnabled = settings.bobbing && player.grounded && !player.flying;
    const bob = bobEnabled ? Math.sin(player.bobTime * 2.2) * Math.min(horizontalSpeed / 5, 1) * 0.035 : 0;
    camera.position.set(player.position.x, player.position.y + 1.62 + bob, player.position.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }

  function updateMenuCamera(delta) {
    menuTime += delta;
    const t = menuTime;
    camera.position.set(23.5 + Math.sin(t * 0.13) * 2.2, 15.5 + Math.sin(t * 0.21) * 0.55, 27 + Math.cos(t * 0.13) * 1.8);
    camera.lookAt(-1.5, 5.2, -5.5);
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
  }

  function updateEffects(delta) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i];
      effect.life -= delta;
      effect.velocity.y -= 7 * delta;
      effect.mesh.position.addScaledVector(effect.velocity, delta);
      effect.mesh.rotation.x += delta * 5;
      effect.mesh.rotation.y += delta * 4;
      effect.mesh.material.opacity = Math.max(0, effect.life / effect.maxLife);
      if (effect.life <= 0) {
        scene.remove(effect.mesh);
        effect.mesh.material.dispose();
        effects.splice(i, 1);
      }
    }
  }

  function updateModeUI() {
    $('#mode-label').textContent = player.flying ? 'РЕЖИМ ПОЛЁТА // АКТИВЕН' : 'ТВОРЧЕСКИЙ РЕЖИМ';
    $('#energy-value').textContent = Math.round(player.energy);
    $('#energy-bar').style.width = `${player.energy}%`;
  }

  function updateHUD(delta, realDelta = delta) {
    hudTimer += realDelta;
    mapTimer += realDelta;
    fpsFrames++;
    fpsTime += realDelta;
    if (fpsTime >= 1) {
      currentFps = Math.max(1, Math.round(fpsFrames / fpsTime));
      fpsFrames = 0;
      fpsTime = 0;
    }
    if (hudTimer < 0.1) return;
    hudTimer = 0;
    const p = player.position;
    $('#coordinates').textContent = `X ${Math.floor(p.x)} · Y ${Math.floor(p.y)} · Z ${Math.floor(p.z)}`;
    $('#fps').textContent = currentFps;
    updateModeUI();
    updateQuestUI();
    if (mapTimer > 0.22) {
      drawMinimap();
      mapTimer = 0;
    }
  }

  function drawMinimap() {
    const map = $('#minimap');
    const ctx = map.getContext('2d');
    const w = map.width;
    const center = w / 2;
    const scale = 7.1;
    const range = 21;
    const px = player.position.x;
    const pz = player.position.z;
    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, center - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#07111e';
    ctx.fillRect(0, 0, w, w);
    const startX = Math.floor(px) - range;
    const startZ = Math.floor(pz) - range;
    for (let x = startX; x <= startX + range * 2; x++) {
      for (let z = startZ; z <= startZ + range * 2; z++) {
        const h = world.getColumnHeight(x, z);
        if (h < 0) continue;
        const type = world.getBlock(x, h, z);
        const colors = { grass: '#1c5a50', metal: '#52677a', dirt: '#26354a', stone: '#354057', crystal: '#73509a', neon: '#2aa99f', ice: '#5f9fbd', snow: '#a7c7d4', holo: '#39cfff' };
        ctx.fillStyle = colors[type] || '#263a48';
        const brightness = clamp(0.72 + h * 0.035, 0.72, 1);
        ctx.globalAlpha = brightness;
        const sx = center + (x + 0.5 - px) * scale;
        const sz = center + (z + 0.5 - pz) * scale;
        ctx.fillRect(sx - scale / 2 - 0.3, sz - scale / 2 - 0.3, scale + 0.6, scale + 0.6);
      }
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(100,180,190,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 35) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, w); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    const target = mission.target;
    if (target) {
      const targetX = center + (target.x - px) * scale;
      const targetY = center + (target.z - pz) * scale;
      if (Math.hypot(targetX - center, targetY - center) < center - 15) {
        const coreTarget = target.label.includes('ЯДРО');
        ctx.save();
        ctx.translate(targetX, targetY);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = coreTarget ? '#78dfff' : '#b78aff';
        ctx.shadowColor = coreTarget ? '#39cfff' : '#a855f7';
        ctx.shadowBlur = 12;
        ctx.fillRect(-6, -6, 12, 12);
        ctx.restore();
      }
    }
    ctx.translate(center, center);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#8ffff4';
    ctx.shadowColor = '#59f7e8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function updatePresetUI() {
    const preset = GRAPHICS_PRESETS[settings.preset];
    $$('[data-preset]').forEach((button) => button.classList.toggle('active', button.dataset.preset === settings.preset));
    $('#preset-name').textContent = preset?.label || 'СВОИ';
    $('#preset-description').textContent = preset?.description || 'Индивидуальная конфигурация графики.';
    $('#graphics-mode-badge').textContent = softwareRenderer ? 'GPU // COMPAT' : 'GPU // HARDWARE';
    $('#graphics-note-text').textContent = softwareRenderer
      ? 'Обнаружен программный WebGL. Для плавной игры рекомендован пресет «ЭКО».'
      : 'Изменения применяются сразу. Если FPS упал, выбери пресет «ЭКО» или «БАЛАНС».';
  }

  function applyGraphicsSettings() {
    const ratio = basePixelRatio * clamp(Number(settings.renderScale) || 90, 50, 150) / 100;
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(ratio);
    composer.setSize(window.innerWidth, window.innerHeight);
    const shadows = Boolean(settings.shadows);
    const shadowType = Number(settings.shadowQuality) >= 1024 ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
    if (lastShadowSetting !== shadows || renderer.shadowMap.type !== shadowType) {
      scene.traverse((object) => {
        if (!object.material) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => { material.needsUpdate = true; });
      });
    }
    lastShadowSetting = shadows;
    renderer.shadowMap.enabled = shadows;
    renderer.shadowMap.type = shadowType;
    renderer.shadowMap.needsUpdate = true;
    bloom.enabled = Boolean(settings.bloom);
    world.animationsEnabled = Boolean(settings.animations);
    if (world.particles) world.particles.visible = Boolean(settings.particles);
    if (world.snow) world.snow.visible = Boolean(settings.particles);
    world.setShadowQuality(settings.shadowQuality);
    if (scene.fog) scene.fog.density = DISTANCE_DENSITIES[settings.distance] ?? DISTANCE_DENSITIES[1];
    camera.fov = Number(settings.fov) || 75;
    camera.far = DISTANCE_FAR[settings.distance] ?? DISTANCE_FAR[1];
    camera.updateProjectionMatrix();
  }

  function showSettingsTab(tab) {
    $$('.settings-tab').forEach((button) => button.classList.toggle('active', button.dataset.settingsTab === tab));
    ['graphics', 'controls', 'sound'].forEach((name) => $(`#settings-panel-${name}`).classList.toggle('hidden', name !== tab));
  }

  function markCustomGraphics() {
    settings.preset = 'custom';
    updatePresetUI();
  }

  function applySettingsToUI() {
    $('#sensitivity').value = settings.sensitivity;
    $('#sensitivity-output').textContent = `${settings.sensitivity}%`;
    $('#fov').value = settings.fov;
    $('#fov-output').textContent = `${settings.fov}°`;
    $('#render-scale').value = settings.renderScale;
    $('#scale-output').textContent = `${settings.renderScale}%`;
    $('#render-distance').value = settings.distance;
    $('#distance-output').textContent = DISTANCE_LABELS[settings.distance] || 'Средняя';
    $('#shadow-quality').value = String(settings.shadowQuality);
    $('#setting-shadows').checked = Boolean(settings.shadows);
    $('#setting-bloom').checked = Boolean(settings.bloom);
    $('#setting-particles').checked = Boolean(settings.particles);
    $('#setting-animations').checked = Boolean(settings.animations);
    $('#setting-sound').checked = Boolean(settings.sound);
    $('#setting-bobbing').checked = Boolean(settings.bobbing);
    $('#setting-invert').checked = Boolean(settings.invertY);
    $('#volume').value = settings.volume;
    $('#volume-output').textContent = `${settings.volume}%`;
    updateSoundUI();
    updatePresetUI();
    applyGraphicsSettings();
  }

  $('#start-button').addEventListener('click', startGame);
  $('#resume-button').addEventListener('click', resumeGame);
  $('#main-menu-button').addEventListener('click', showMainMenu);
  $('#brand-home').addEventListener('click', (event) => { event.preventDefault(); if (state !== 'menu') showMainMenu(); });
  $('#sound-button').addEventListener('click', toggleSound);
  $('#fullscreen-button').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { showToast('Полноэкранный режим недоступен в этом браузере'); }
  });
  ['#settings-button', '#menu-settings-button', '#pause-settings-button'].forEach((selector) => $(selector).addEventListener('click', () => showModal('settings-modal', 'graphics')));
  $$('.settings-tab').forEach((button) => button.addEventListener('click', () => showSettingsTab(button.dataset.settingsTab)));
  $$('[data-preset]').forEach((button) => button.addEventListener('click', () => {
    const preset = GRAPHICS_PRESETS[button.dataset.preset];
    if (!preset) return;
    Object.assign(settings, preset.values, { preset: button.dataset.preset });
    applySettingsToUI();
    saveSettings();
    audio.select();
    showToast(`Графика: ${preset.label} · ${preset.description}`, 3000);
  }));
  ['#help-button', '#pause-help-button'].forEach((selector) => $(selector).addEventListener('click', () => showModal('help-modal')));
  $$('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal(button.dataset.close)));
  ['settings-modal', 'help-modal'].forEach((id) => $(`#${id}`).addEventListener('click', (event) => { if (event.target.id === id) closeModal(id); }));

  $('#sensitivity').addEventListener('input', (event) => {
    settings.sensitivity = Number(event.target.value);
    $('#sensitivity-output').textContent = `${settings.sensitivity}%`;
    saveSettings();
  });
  $('#fov').addEventListener('input', (event) => {
    settings.fov = Number(event.target.value);
    $('#fov-output').textContent = `${settings.fov}°`;
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
    saveSettings();
  });
  $('#render-scale').addEventListener('input', (event) => {
    settings.renderScale = Number(event.target.value);
    $('#scale-output').textContent = `${settings.renderScale}%`;
    markCustomGraphics();
    applyGraphicsSettings();
    saveSettings();
  });
  $('#render-distance').addEventListener('input', (event) => {
    settings.distance = Number(event.target.value);
    $('#distance-output').textContent = DISTANCE_LABELS[settings.distance];
    markCustomGraphics();
    applyGraphicsSettings();
    saveSettings();
  });
  $('#shadow-quality').addEventListener('change', (event) => {
    settings.shadowQuality = Number(event.target.value);
    markCustomGraphics();
    applyGraphicsSettings();
    saveSettings();
  });
  [
    ['#setting-shadows', 'shadows'], ['#setting-bloom', 'bloom'],
    ['#setting-particles', 'particles'], ['#setting-animations', 'animations'],
  ].forEach(([selector, key]) => $(selector).addEventListener('change', (event) => {
    settings[key] = event.target.checked;
    markCustomGraphics();
    applyGraphicsSettings();
    saveSettings();
  }));
  $('#setting-sound').addEventListener('change', (event) => {
    settings.sound = event.target.checked;
    audio.setEnabled(settings.sound);
    saveSettings();
    updateSoundUI();
  });
  $('#volume').addEventListener('input', (event) => {
    settings.volume = Number(event.target.value);
    $('#volume-output').textContent = `${settings.volume}%`;
    audio.setVolume();
    saveSettings();
  });
  $('#setting-bobbing').addEventListener('change', (event) => {
    settings.bobbing = event.target.checked;
    saveSettings();
  });
  $('#setting-invert').addEventListener('change', (event) => {
    settings.invertY = event.target.checked;
    saveSettings();
  });

  $('#restart-button').addEventListener('click', () => {
    const button = $('#restart-button');
    if (!restartArmed) {
      restartArmed = true;
      button.innerHTML = '<svg><use href="#i-restart"/></svg>НАЖМИ ЕЩЁ РАЗ ДЛЯ ПОДТВЕРЖДЕНИЯ<svg class="end-icon"><use href="#i-arrow"/></svg>';
      clearTimeout(restartTimer);
      restartTimer = setTimeout(() => {
        restartArmed = false;
        button.innerHTML = '<svg><use href="#i-restart"/></svg>СОЗДАТЬ МИР ЗАНОВО<svg class="end-icon"><use href="#i-arrow"/></svg>';
      }, 4000);
      return;
    }
    clearTimeout(restartTimer);
    restartArmed = false;
    button.innerHTML = '<svg><use href="#i-restart"/></svg>СОЗДАТЬ МИР ЗАНОВО<svg class="end-icon"><use href="#i-arrow"/></svg>';
    world.reset();
    world.setPortalActivated(false);
    world.setCoreActivated(false);
    world.setBiome('neon');
    currentBiome = 'neon';
    document.body.classList.remove('aurora-unlocked');
    $('#biome-hud').textContent = 'СЕКТОР 01 // NEON HAVEN';
    $('#mission-banner').classList.add('hidden');
    $('#waypoint').classList.add('hidden');
    mission.reset();
    renderer.shadowMap.needsUpdate = true;
    try { localStorage.removeItem(WORLD_KEY); } catch { /* no-op */ }
    savedWorld = null;
    updateQuestUI();
    respawn(false);
    audio.confirm();
    showToast('Новый мир NEXUS успешно создан');
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) skipMouseMoves = 2;
    if (!locked && state === 'playing' && hasStarted) pauseGame();
  });
  document.addEventListener('pointerlockerror', () => {
    if (state === 'playing') pauseGame();
    showToast('Не удалось захватить курсор. Попробуй ещё раз.');
  });
  document.addEventListener('mousemove', (event) => {
    if (state !== 'playing' || document.pointerLockElement !== canvas) return;
    if (skipMouseMoves > 0) {
      skipMouseMoves--;
      return;
    }
    const sensitivity = 0.0011 + (settings.sensitivity / 100) * 0.0022;
    const movementX = clamp(event.movementX, -140, 140);
    const movementY = clamp(event.movementY, -140, 140);
    player.yaw -= movementX * sensitivity;
    player.pitch -= movementY * sensitivity * (settings.invertY ? -1 : 1);
    player.pitch = clamp(player.pitch, -1.48, 1.48);
    mission.progress('look', Math.hypot(movementX, movementY));
  });
  canvas.addEventListener('mousedown', (event) => {
    if (state !== 'playing') return;
    if (document.pointerLockElement !== canvas) {
      requestLock();
      return;
    }
    if (event.button === 0) breakTargetBlock();
    if (event.button === 2) placeTargetBlock();
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    if (state !== 'playing') return;
    event.preventDefault();
    selectBlock(selectedIndex + (event.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code) && state === 'playing') event.preventDefault();
    if (state === 'playing') keys[event.code] = true;
    if (event.repeat) return;
    if (event.code === 'KeyM') { toggleSound(); return; }
    if (event.code === 'KeyG' && (state === 'playing' || state === 'paused')) {
      showModal('settings-modal', 'graphics');
      return;
    }
    if (event.code === 'Escape') {
      if (openModal) closeModal();
      else if (state === 'paused') resumeGame();
      else if (state === 'playing') pauseGame();
      return;
    }
    if (state !== 'playing') return;
    if (/^Digit[1-8]$/.test(event.code)) selectBlock(Number(event.code.slice(-1)) - 1);
    if (event.code === 'KeyE') interactWithMission();
    if (event.code === 'KeyF') {
      player.flying = !player.flying;
      player.velocity.y = 0;
      audio.confirm();
      updateModeUI();
      showToast(player.flying ? 'Полёт включён · SPACE вверх · CTRL вниз' : 'Полёт выключен');
      saveWorldSoon();
    }
    if (event.code === 'KeyR') respawn();
    if (event.code === 'KeyH') showModal('help-modal');
  });
  window.addEventListener('keyup', (event) => { keys[event.code] = false; });
  window.addEventListener('blur', () => {
    Object.keys(keys).forEach((key) => { keys[key] = false; });
    if (state === 'playing') pauseGame();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') pauseGame(); });
  window.addEventListener('beforeunload', saveWorldNow);
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  buildHotbar();
  applySettingsToUI();
  showSettingsTab('graphics');
  updateQuestUI();
  world.setBiome(currentBiome);
  $('#biome-hud').textContent = currentBiome === 'cryo' ? 'СЕКТОР 02 // CRYO WASTES' : 'СЕКТОР 01 // NEON HAVEN';
  updateMenuCamera(0);
  updateModeUI();
  drawMinimap();
  loaderProgress.style.width = '100%';
  loaderStatus.textContent = 'NEXUS готов к запуску';
  await nextFrame();
  setTimeout(() => loadingScreen.classList.add('done'), 350);

  function animate(now) {
    requestAnimationFrame(animate);
    const realDelta = Math.max((now - lastTime) / 1000, 0.0001);
    const delta = Math.min(realDelta, 0.05);
    lastTime = now;
    elapsed += delta;
    world.update(elapsed, delta);
    updateEffects(delta);
    if (state === 'menu') updateMenuCamera(delta);
    else if (state === 'playing') {
      updatePlayer(delta);
      updateTarget();
      updateHUD(delta, realDelta);
    }
    if (settings.bloom) composer.render();
    else renderer.render(scene, camera);
  }
  if (import.meta.env.DEV) {
    window.__NEXUS__ = { player, camera, world, renderer, scene, composer, bloom, mission, settings, keys, collides, applyGraphicsSettings, interactWithMission, get state() { return state; } };
  }
  requestAnimationFrame(animate);
}

init().catch((error) => {
  console.error('NEXUS initialization failed:', error);
  const status = $('#loader-status');
  if (status) status.textContent = 'Ошибка запуска. Обнови браузер или включи WebGL.';
});
