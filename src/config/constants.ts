export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
export const PALETTE = { bgDeep: 0x0a0806, panel: 0x1a140d, accent: 0xfbbf24, accentLight: 0xfef08a, danger: 0xf43f5e, textPrimary: '#fef9c3', textSecondary: '#d6c3a5', textMuted: '#8a7a62', accentCss: '#fbbf24' } as const;
export const GAME_CONSTANTS = { GAME_ID: 'GAME-005', TITLE: 'LAMP LIGHTER', STORAGE_KEY: 'lamp_lighter_v1', FONT_FAMILY: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif", MONO_FAMILY: "'SF Mono', 'Fira Code', Consolas, monospace" } as const;
export const SCENES = { BOOT: 'BootScene', PRELOAD: 'PreloadScene', MENU: 'MenuScene', GAME: 'GameScene', PAUSE: 'PauseScene', GAME_OVER: 'GameOverScene' } as const;
