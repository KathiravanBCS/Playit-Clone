import { getSetting, setSetting } from './db';
import { createStore } from './store';

export type AppSettings = {
  resumeVideos: boolean;
  videoBackgroundPlay: boolean;
  seekStepSeconds: number;
  defaultVideoRate: number;
  subtitleSize: number;
};

const DEFAULTS: AppSettings = {
  resumeVideos: true,
  videoBackgroundPlay: false,
  seekStepSeconds: 10,
  defaultVideoRate: 1,
  subtitleSize: 18,
};

export const settings = createStore<AppSettings>(DEFAULTS);

export async function loadSettings() {
  const saved = await getSetting<Partial<AppSettings>>('app.settings', {});
  settings.set({ ...DEFAULTS, ...saved });
}

export function updateSettings(patch: Partial<AppSettings>) {
  settings.set(patch);
  setSetting('app.settings', settings.get()).catch(() => {});
}
