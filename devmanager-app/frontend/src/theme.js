// Tema compartido: aplicación con persistencia y seguimiento del sistema.
import { api } from './api.js';

export const THEME_CYCLE = ['light', 'dark', 'system'];
export const SETTINGS_THEMES = ['light', 'dark', 'system'];
export const SETTINGS_STYLES = ['standard'];

// Maps each style to the CSS custom property that controls its accent color.
export const STYLE_ACCENT_VAR = {
    standard: '--accent',
};

// Default accent color
export const STYLE_DEFAULT_ACCENT = {
    standard: '#6366f1',
};

// Accent baked into each CSS palette. Used only when there is no override;
// the reset path removes the inline vars so these values win again.
export const THEME_DEFAULT_ACCENT = {
    dark: '#6366f1',
    oled: '#818cf8',
    light: '#4f46e5',
};

const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
let themePreference = 'dark';
let oledMode = false;

export function isValidTheme(theme) {
    return SETTINGS_THEMES.includes(theme);
}
export function isValidStyle(style) { return style === 'standard'; }
let _styleTransitionTimer = null;
export function applyStyle(style = 'standard', { persist = true } = {}) {
    const root = document.documentElement;
    root.dataset.style = 'standard';
    if (persist) api.setSetting('style', 'standard');
    applyAccentOverrides();
}

export function currentTheme() {
    return document.documentElement.dataset.theme || 'dark';
}

function resolvedTheme(theme) {
    if (theme === 'system') {
        return systemThemeQuery.matches ? 'dark' : 'light';
    }
    return theme;
}

// Apply OLED mode if enabled and theme is dark
function getActualTheme(theme) {
    const resolved = resolvedTheme(theme);
    return (resolved === 'dark' && oledMode) ? 'oled' : resolved;
}

// Valida light|dark|system, aplica el tema resuelto y opcionalmente persiste.
let _themeTransitionTimer = null;
export function applyTheme(theme, { persist = true } = {}) {
    themePreference = isValidTheme(theme) ? theme : 'dark';
    const newTheme = getActualTheme(themePreference);
    const root = document.documentElement;
    // Skip transition if theme hasn't actually changed
    if (root.dataset.theme === newTheme) {
        if (persist) api.setSetting('theme', themePreference);
        return;
    }
    // Brief crossfade transition for smooth theme switching
    root.classList.add('style-transitioning');
    clearTimeout(_themeTransitionTimer);
    _themeTransitionTimer = setTimeout(() => {
        root.classList.remove('style-transitioning');
    }, 350);
    root.dataset.theme = newTheme;
    // Custom accents need their fg/text pairs recomputed for the new surface.
    applyAccentOverrides();
    if (persist) api.setSetting('theme', themePreference);
}

// Set OLED mode and re-apply current theme
export function setOledMode(enabled, { persist = true } = {}) {
    oledMode = !!enabled;
    document.documentElement.dataset.theme = getActualTheme(themePreference);
    applyAccentOverrides();
    if (persist) api.setSetting('oled_mode', oledMode);
}

// Get current OLED mode state
export function getOledMode() {
    return oledMode;
}

systemThemeQuery.addEventListener('change', () => {
    if (themePreference === 'system') {
        document.documentElement.dataset.theme = getActualTheme(themePreference);
        applyAccentOverrides();
    }
});

// ---- Accent color overrides (Issue #48) ----

let _accentOverrides = {};
let _accentGlobal = false;
let _accentGlobalColor = '';

// ---- Accent contrast helpers (WCAG relative luminance) ----

function normalizeHex6(value) {
    if (!isValidHexColor(value)) return null;
    let hex = value.slice(1);
    if (hex.length === 3 || hex.length === 4) {
        hex = hex.slice(0, 3).split('').map((c) => c + c).join('');
    } else {
        hex = hex.slice(0, 6);
    }
    return `#${hex.toLowerCase()}`;
}

function hexToRgb(value) {
    const hex = normalizeHex6(value);
    if (!hex) return null;
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channelLuminance(channel) {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(value) {
    const rgb = hexToRgb(value);
    if (!rgb) return 0;
    return 0.2126 * channelLuminance(rgb[0])
        + 0.7152 * channelLuminance(rgb[1])
        + 0.0722 * channelLuminance(rgb[2]);
}

export function contrastRatio(a, b) {
    const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)]
        .sort((x, y) => y - x);
    return (lighter + 0.05) / (darker + 0.05);
}

function mixHex(from, to, amount) {
    const a = hexToRgb(from);
    const b = hexToRgb(to);
    if (!a || !b) return from;
    const c = a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount));
    return `#${c.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function accentSurface(theme) {
    if (theme === 'light') return '#f4f6f9';
    if (theme === 'oled') return '#181c29';
    return '#22263d';
}

// Accent used as text. If the raw accent misses 4.5:1 on the theme's worst
// text surface, mix it towards white (dark/OLED) or black (light) until it
// passes. Hue is preserved; the raw --accent stays untouched for backgrounds.
function readableAccentText(accent, theme) {
    const surface = accentSurface(theme);
    if (contrastRatio(accent, surface) >= 4.5) return accent;
    const target = theme === 'light' ? '#000000' : '#ffffff';
    for (let step = 1; step <= 20; step++) {
        const candidate = mixHex(accent, target, step / 20);
        if (contrastRatio(candidate, surface) >= 4.5) return candidate;
    }
    return target;
}

// Text on the accent fill. Prefer black (dark text on colored fills); fall
// back to white only when black misses 4.5:1.
function readableAccentFg(accent) {
    if (contrastRatio('#000000', accent) >= 4.5) return '#000000';
    return '#ffffff';
}

// Apply accent overrides to the root element via CSS custom properties.
// If global mode is on, the global color overrides every style.
// Otherwise, each style uses its own override (or the default).
export function applyAccentOverrides() {
    const root = document.documentElement;
    const currentStyle = root.dataset.style || 'standard';

    // Determine which color to use
    let accentColor = null;
    if (_accentGlobal && _accentGlobalColor) {
        accentColor = _accentGlobalColor;
    } else if (_accentOverrides[currentStyle]) {
        accentColor = _accentOverrides[currentStyle];
    }

    const cssVar = STYLE_ACCENT_VAR[currentStyle] || '--accent';
    const normalized = accentColor ? normalizeHex6(accentColor) : null;
    if (normalized) {
        const theme = root.dataset.theme || 'dark';
        root.style.setProperty(cssVar, accentColor);
        root.style.setProperty('--accent', accentColor);
        root.style.setProperty('--accent-fg', readableAccentFg(normalized));
        root.style.setProperty('--accent-text', readableAccentText(normalized, theme));
    } else {
        // No override (or invalid value): drop inline vars so the palette
        // default for the active theme (OLED included) is restored.
        root.style.removeProperty(cssVar);
        root.style.removeProperty('--accent');
        root.style.removeProperty('--accent-fg');
        root.style.removeProperty('--accent-text');
    }
}

// Set accent overrides from settings object
export function setAccentOverrides(overrides, globalMode, globalColor) {
    _accentOverrides = overrides || {};
    _accentGlobal = !!globalMode;
    _accentGlobalColor = globalColor || '';
    applyAccentOverrides();
}

// Get current accent overrides state
export function getAccentOverrides() {
    return {
        overrides: { ..._accentOverrides },
        global: _accentGlobal,
        globalColor: _accentGlobalColor,
    };
}

// Default accent for an actual theme (dark/oled/light). Useful for the
// settings picker, which must not show the dark default while OLED is active.
export function getThemeDefaultAccent(theme) {
    return THEME_DEFAULT_ACCENT[theme] || STYLE_DEFAULT_ACCENT.standard;
}

// Get the current effective accent color for a given style. Passing a theme
// returns that palette's default when there is no user override.
export function getEffectiveAccent(style, theme = null) {
    if (_accentGlobal && _accentGlobalColor) return _accentGlobalColor;
    if (_accentOverrides[style]) return _accentOverrides[style];
    if (theme) return getThemeDefaultAccent(theme);
    return (STYLE_DEFAULT_ACCENT && STYLE_DEFAULT_ACCENT[style]) || STYLE_DEFAULT_ACCENT.standard || '#6366f1';
}

// Hex color validation (matches Go isValidHexColor)
export function isValidHexColor(s) {
    if (!s || s[0] !== '#' || s.length < 4) return false;
    for (let i = 1; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102))) return false;
    }
    const l = s.length;
    return l === 4 || l === 5 || l === 7 || l === 9;
}
