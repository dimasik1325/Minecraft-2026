export const GRAPHICS_PRESETS = Object.freeze({
  eco: {
    label: 'ЭКО', description: 'Максимальный FPS на слабых GPU',
    values: { renderScale: 80, distance: 0, shadows: false, bloom: false, particles: false, animations: true, shadowQuality: 512 },
  },
  balanced: {
    label: 'БАЛАНС', description: 'Комфортный образ и производительность',
    values: { renderScale: 90, distance: 1, shadows: true, bloom: false, particles: true, animations: true, shadowQuality: 1024 },
  },
  high: {
    label: 'ВЫСОКО', description: 'Чёткость, тени и неоновое свечение',
    values: { renderScale: 110, distance: 2, shadows: true, bloom: true, particles: true, animations: true, shadowQuality: 1024 },
  },
  ultra: {
    label: 'УЛЬТРА', description: 'Максимум деталей для мощных GPU',
    values: { renderScale: 140, distance: 3, shadows: true, bloom: true, particles: true, animations: true, shadowQuality: 2048 },
  },
});

export const DISTANCE_LABELS = ['Ближняя', 'Средняя', 'Дальняя', 'Максимальная'];
export const DISTANCE_DENSITIES = [0.021, 0.013, 0.0085, 0.0055];
export const DISTANCE_FAR = [90, 140, 220, 340];
