import { proxy, subscribe } from 'valtio';
import { type ThemeMode, themeApplyMode } from '../utils/theme-apply';
import { type PanelSizes, getValidPanelSizes } from './2-panel-sizes';

const STORE_KEY = "webpan";
const STORE_VER = "v1.0";
const STORAGE_ID = `${STORE_KEY}__${STORE_VER}`;
// Settings saved under the template-era key are migrated to STORAGE_ID on load (see loadSettings).
const LEGACY_STORAGE_ID = `tm-template-shadcn-26__${STORE_VER}`;

/** How the Welcome page opens onto the main page and closes back over it */
export const WelcomeTransition = {
    quadrants: 'quadrants',      // Splits into four quarters that fly out to the corners
    doors: 'doors',              // Parts in the middle like a pair of sliding doors
} as const;

export type WelcomeTransition = typeof WelcomeTransition[keyof typeof WelcomeTransition];

function isWelcomeTransition(value: unknown): value is WelcomeTransition {
    return Object.values<unknown>(WelcomeTransition).includes(value);
}

/** Default Pixi-spritesheet grouping for newly opened files (see editor/0-model). */
export type PlayerGroupingMode = 'A' | 'B' | 'C';

export interface PlayerDefaults {
    groupingMode: PlayerGroupingMode; // A: by prefix, B: single natural-sorted, C: JSON order
    defaultFrameDurationMs: number;   // Used when a source provides no frame durations
}

function isPlayerGroupingMode(value: unknown): value is PlayerGroupingMode {
    return value === 'A' || value === 'B' || value === 'C';
}

const DEFAULT_PLAYER_DEFAULTS: PlayerDefaults = {
    groupingMode: 'A',
    defaultFrameDurationMs: 100,
};

function getValidPlayerDefaults(value: unknown): PlayerDefaults {
    if (!value || typeof value !== 'object') {
        return { ...DEFAULT_PLAYER_DEFAULTS };
    }
    const parsed = value as Partial<PlayerDefaults>;
    const duration = parsed.defaultFrameDurationMs;
    return {
        groupingMode: isPlayerGroupingMode(parsed.groupingMode) ? parsed.groupingMode : DEFAULT_PLAYER_DEFAULTS.groupingMode,
        defaultFrameDurationMs: typeof duration === 'number' && Number.isFinite(duration) && duration > 0 ? duration : DEFAULT_PLAYER_DEFAULTS.defaultFrameDurationMs,
    };
}

export interface AppSettings {
    theme: ThemeMode;            // Theme mode
    showWelcome: boolean;        // Show the Welcome page at startup
    welcomeTransition: WelcomeTransition; // Transition between the Welcome and main pages
    showFooter: boolean;         // Show footer in main layout
    showFrameBorder: boolean;    // Outline the displayed frame in the editor Preview (status-bar / Options Preview toggle)
    panelSizes: PanelSizes;      // ResizablePanelGroup panel sizes
    expandedSections: string[];  // Expanded accordion sections by name
    playerDefaults: PlayerDefaults; // Animation-player defaults (editor/)
}

const DEFAULT_SETTINGS: AppSettings = {
    theme: 'light',
    showWelcome: true,
    welcomeTransition: WelcomeTransition.quadrants,
    showFooter: true,
    showFrameBorder: true,
    panelSizes: getValidPanelSizes(),
    expandedSections: ['resizable-panels', 'pierre-trees'],
    playerDefaults: { ...DEFAULT_PLAYER_DEFAULTS },
};

// Load settings from localStorage

function loadSettings(): AppSettings {
    try {
        const stored = localStorage.getItem(STORAGE_ID) ?? localStorage.getItem(LEGACY_STORAGE_ID);
        if (stored) {
            const parsed = JSON.parse(stored) as Partial<AppSettings>;
            
            // merge stored settings with defaults to ensure new fields are present
            return {
                ...DEFAULT_SETTINGS,
                ...parsed,
                welcomeTransition: isWelcomeTransition(parsed.welcomeTransition) ? parsed.welcomeTransition : DEFAULT_SETTINGS.welcomeTransition,
                panelSizes: getValidPanelSizes(parsed.panelSizes),
                expandedSections: parsed.expandedSections ?? DEFAULT_SETTINGS.expandedSections,
                playerDefaults: getValidPlayerDefaults(parsed.playerDefaults),
            };
        }
    } catch (e) {
        console.error("Failed to load settings", e);
    }
    return { ...DEFAULT_SETTINGS };
}

export const appSettings = proxy<AppSettings>(loadSettings());

themeApplyMode(appSettings.theme);

subscribe(appSettings, () => {
    try {
        themeApplyMode(appSettings.theme);
        localStorage.setItem(STORAGE_ID, JSON.stringify(appSettings));
    } catch (e) {
        console.error("Failed to save settings", e);
    }
});
