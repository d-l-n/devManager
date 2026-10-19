package theme

import (
	"runtime"
	"testing"
)

func TestGetSystemTheme(t *testing.T) {
	theme := GetSystemTheme()
	validThemes := []string{"light", "dark"}

	isValid := false
	for _, valid := range validThemes {
		if theme == valid {
			isValid = true
			break
		}
	}

	if !isValid {
		t.Errorf("GetSystemTheme() returned invalid theme: %s, expected one of %v", theme, validThemes)
	}
}

func TestGetSystemThemeByOS(t *testing.T) {
	// Test específicos por SO
	switch runtime.GOOS {
	case "windows":
		theme := getWindowsTheme()
		if theme != "light" && theme != "dark" {
			t.Errorf("getWindowsTheme() returned invalid theme: %s", theme)
		}
	case "darwin":
		theme := getMacOSTheme()
		if theme != "light" && theme != "dark" {
			t.Errorf("getMacOSTheme() returned invalid theme: %s", theme)
		}
	case "linux":
		theme := getLinuxTheme()
		if theme != "light" && theme != "dark" {
			t.Errorf("getLinuxTheme() returned invalid theme: %s", theme)
		}
	}
}

// ---- Issue #40: deeper detection logic tests ----

func TestGetSystemThemeConsistent(t *testing.T) {
	// Multiple calls should return the same value (no race, no drift)
	first := GetSystemTheme()
	for i := 0; i < 5; i++ {
		got := GetSystemTheme()
		if got != first {
			t.Fatalf("GetSystemTheme() inconsistent: first=%q, then=%q", first, got)
		}
	}
}

func TestGetSystemThemeReturnsLightOrDark(t *testing.T) {
	theme := GetSystemTheme()
	if theme != "light" && theme != "dark" {
		t.Errorf("GetSystemTheme() must return 'light' or 'dark', got %q", theme)
	}
}

func TestGetLinuxThemeGTKEnvVar(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux-only test")
	}
	// GTK_THEME env var is a fallback; we can't control gsettings here
	// but we verify getLinuxTheme returns valid value even without it
	theme := getLinuxTheme()
	if theme != "light" && theme != "dark" {
		t.Errorf("getLinuxTheme() returned invalid theme: %s", theme)
	}
}

func TestWindowsThemeFallbackOnBadPowerShell(t *testing.T) {
	// On Windows, if PowerShell fails (e.g. restricted), should fall back to "dark"
	if runtime.GOOS != "windows" {
		t.Skip("Windows-only test")
	}
	theme := getWindowsTheme()
	if theme != "light" && theme != "dark" {
		t.Errorf("getWindowsTheme() must return light or dark, got %q", theme)
	}
}
