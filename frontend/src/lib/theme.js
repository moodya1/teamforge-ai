// Apply a workspace's brand colors to the shadcn CSS variables at runtime.
function hexToHsl(hex) {
  if (!hex) return null;
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let hue = 0, sat = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: hue = (g - b) / d + (g < b ? 6 : 0); break;
      case g: hue = (b - r) / d + 2; break;
      default: hue = (r - g) / d + 4;
    }
    hue /= 6;
  }
  return `${Math.round(hue * 360)} ${Math.round(sat * 100)}% ${Math.round(l * 100)}%`;
}

export function applyBranding(branding) {
  const root = document.documentElement;
  const primary = hexToHsl(branding?.primary_color);
  const accent = hexToHsl(branding?.accent_color);
  if (primary) {
    root.style.setProperty("--primary", primary);
    root.style.setProperty("--ring", primary);
  } else {
    root.style.removeProperty("--primary");
    root.style.removeProperty("--ring");
  }
  if (accent) {
    root.style.setProperty("--accent", accent);
  } else {
    root.style.removeProperty("--accent");
  }
  // expose raw hex for the teal accent used in a few spots
  if (branding?.primary_color) root.style.setProperty("--teal", branding.primary_color);
}

export function resetBranding() {
  const root = document.documentElement;
  ["--primary", "--ring", "--accent", "--teal"].forEach((v) => root.style.removeProperty(v));
}
