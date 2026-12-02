import { SALAFIYA_LOGO_URL } from '../types';

// High-quality, lightweight, offline vector SVG logo of the Salafiya Islamic School crest
export const SALAFIYA_SVG_LOGO = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="45" fill="%23059669" stroke="%23f59e0b" stroke-width="4"/><polygon points="50,15 82,34 82,66 50,85 18,66 18,34" fill="none" stroke="%23ffffff" stroke-width="2.5"/><path d="M32,38 L50,26 L68,38 L68,62 L50,74 L32,62 Z" fill="%23ffffff" opacity="0.15"/><text x="50" y="48" font-family="'Outfit', 'Inter', sans-serif" font-size="14" font-weight="900" fill="%23f59e0b" text-anchor="middle">SALAFIYA</text><text x="50" y="64" font-family="'Outfit', 'Inter', sans-serif" font-size="10" font-weight="bold" fill="%23ffffff" text-anchor="middle">EST. 1986</text></svg>`;

export function generateSchoolCrestDataUrl(schoolName: string): string {
  const words = (schoolName || 'SCHOOL')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials = words
    .slice(0, 3)
    .map(w => w[0].toUpperCase())
    .join('') || 'SCH';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="45" fill="%230f172a" stroke="%2310b981" stroke-width="4"/><polygon points="50,14 82,32 82,68 50,86 18,68 18,32" fill="none" stroke="%23f59e0b" stroke-width="2.5"/><text x="50" y="55" font-family="'Outfit', sans-serif" font-size="24" font-weight="900" fill="%23ffffff" text-anchor="middle">${initials}</text><text x="50" y="72" font-family="'Outfit', sans-serif" font-size="8" font-weight="bold" fill="%23f59e0b" text-anchor="middle">ACADEMY</text></svg>`;
  return `data:image/svg+xml;utf8,${svg}`;
}

const cachedBase64Map: Record<string, string> = {};

/**
 * Safely fetches a school logo and converts it to a Base64 Data URI.
 * Falls back to an offline SVG crest if CORS or network fetch fails.
 */
export async function getLogoBase64(customUrl?: string, schoolName?: string): Promise<string> {
  const targetUrl = customUrl || SALAFIYA_LOGO_URL;

  if (targetUrl.startsWith('data:')) {
    return targetUrl;
  }

  if (cachedBase64Map[targetUrl]) {
    return cachedBase64Map[targetUrl];
  }

  try {
    const response = await fetch(targetUrl, { mode: 'cors' });
    if (!response.ok) throw new Error('Network response was not ok');

    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        cachedBase64Map[targetUrl] = result;
        resolve(result);
      };
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn("Failed to load school logo via CORS. Falling back to safe offline SVG crest:", err);
    return schoolName ? generateSchoolCrestDataUrl(schoolName) : SALAFIYA_SVG_LOGO;
  }
}
