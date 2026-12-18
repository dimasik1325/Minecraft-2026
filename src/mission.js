export const PORTAL_TARGET = Object.freeze({ x: 0.5, z: -11.5, label: 'NEXUS-ПОРТАЛ' });
export const CORE_TARGET = Object.freeze({ x: 0.5, z: -47.5, label: 'КРИО-ЯДРО' });

export const MISSION_STEPS = Object.freeze([
  {
    id: 'move', title: 'Начни движение', short: 'Пройди 8 метров',
    description: 'Зажми W и пройди 8 метров вперёд. Для движения также используй A, S и D.',
    hint: 'W A S D', goal: 8, reward: 50, target: null,
  },
  {
    id: 'look', title: 'Осмотрись вокруг', short: 'Двигай мышью',
    description: 'Двигай мышью, чтобы осмотреть сектор. Найди светящийся портал впереди.',
    hint: 'МЫШЬ', goal: 240, reward: 50, target: null,
  },
  {
    id: 'mine', title: 'Собери ресурсы', short: 'Разрушь 3 блока',
    description: 'Наведись на блок и нажми ЛКМ три раза. Подойди ближе, если блок не подсвечивается.',
    hint: 'ЛКМ · 0/3', goal: 3, reward: 100, target: null,
  },
  {
    id: 'build', title: 'Построй укрытие', short: 'Установи 5 блоков',
    description: 'Нажми ПКМ пять раз, чтобы установить выбранные блоки. Меняй их клавишами 1–8.',
    hint: 'ПКМ · 0/5', goal: 5, reward: 150, target: null,
  },
  {
    id: 'portal', title: 'Восстанови портал', short: 'Активируй портал',
    description: 'Следуй за фиолетовым маркером. Подойди к NEXUS-порталу и нажми E.',
    hint: 'E · ПОРТАЛ', goal: 1, reward: 200, target: PORTAL_TARGET,
  },
  {
    id: 'reach', title: 'Войди в крио-сектор', short: 'Дойди до крио-ядра',
    description: 'Барьер отключён! Иди на север по титановой дороге к синему маркеру крио-ядра.',
    hint: 'W · СЕВЕР', goal: 1, reward: 250, target: CORE_TARGET,
  },
  {
    id: 'core', title: 'Запусти крио-ядро', short: 'Активируй ядро',
    description: 'Подойди к большому синему кристаллу в конце дороги и нажми E, чтобы включить аврору.',
    hint: 'E · ЯДРО', goal: 1, reward: 500, target: CORE_TARGET,
  },
]);

export const FREE_PLAY_STEP = Object.freeze({
  id: 'free', title: 'Миссия выполнена!', short: 'Свободная игра',
  description: 'Аврора-режим разблокирован. Строй, исследуй два биома или нажми G для настройки графики.',
  hint: 'G · ГРАФИКА', goal: 1, reward: 0, target: null,
});

export const MISSION_TOTAL_XP = MISSION_STEPS.reduce((sum, step) => sum + step.reward, 0);

const freshState = () => ({
  step: 0,
  progress: 0,
  completed: false,
  portalActivated: false,
  coreActivated: false,
  xp: 0,
  stats: { mined: 0, placed: 0, distance: 0, look: 0 },
});

export class MissionManager {
  constructor(saved, onEvent = () => {}) {
    this.state = freshState();
    this.onEvent = onEvent;
    if (saved && typeof saved === 'object') {
      const step = Math.max(0, Math.min(MISSION_STEPS.length - 1, Number(saved.step) || 0));
      this.state = {
        ...this.state,
        ...saved,
        step,
        progress: Math.max(0, Number(saved.progress) || 0),
        completed: Boolean(saved.completed),
        portalActivated: Boolean(saved.portalActivated),
        coreActivated: Boolean(saved.coreActivated),
        xp: Math.max(0, Number(saved.xp) || 0),
        stats: { ...this.state.stats, ...(saved.stats || {}) },
      };
    }
  }

  get current() {
    return this.state.completed ? FREE_PLAY_STEP : MISSION_STEPS[this.state.step];
  }

  get ratio() {
    if (this.state.completed) return 1;
    return Math.min(1, this.state.progress / this.current.goal);
  }

  get target() {
    return this.state.completed ? null : this.current.target;
  }

  progress(action, amount = 1) {
    if (this.state.completed || this.current.id !== action) return false;
    if (!['move', 'look', 'mine', 'build'].includes(action)) return false;
    const validAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
    if (!validAmount) return false;
    this.state.progress += validAmount;
    if (action === 'mine') this.state.stats.mined += validAmount;
    if (action === 'build') this.state.stats.placed += validAmount;
    if (action === 'move') this.state.stats.distance += validAmount;
    if (action === 'look') this.state.stats.look += validAmount;
    this.emit('progress');
    this.checkGoal();
    return true;
  }

  updateReach(distance) {
    if (this.state.completed || this.current.id !== 'reach') return false;
    if (distance > 5) return false;
    this.state.progress = 1;
    this.emit('progress');
    this.checkGoal();
    return true;
  }

  interact(targetId) {
    if (this.state.completed || !['portal', 'core'].includes(targetId) || this.current.id !== targetId) return false;
    this.state.progress = 1;
    if (targetId === 'portal') this.state.portalActivated = true;
    if (targetId === 'core') this.state.coreActivated = true;
    this.emit('progress');
    this.checkGoal();
    return true;
  }

  checkGoal() {
    if (this.state.completed || this.state.progress < this.current.goal) return;
    const completedStep = this.current;
    this.state.xp += completedStep.reward;
    if (completedStep.id === 'core') {
      this.state.completed = true;
      this.state.progress = 1;
      this.emit('mission', completedStep);
      return;
    }
    this.state.step = Math.min(MISSION_STEPS.length - 1, this.state.step + 1);
    this.state.progress = 0;
    this.emit('step', completedStep);
  }

  reset() {
    this.state = freshState();
    this.emit('reset');
  }

  emit(type, completedStep = null) {
    this.onEvent({ type, completedStep, mission: this });
  }
}
