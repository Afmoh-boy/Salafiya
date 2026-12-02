// @ts-ignore
import html2pdf from 'html2pdf.js';
import { generateSchoolCrestDataUrl, getLogoBase64 } from './logoHelper';

export interface PdfExportOptions {
  elementId: string;
  filename: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'letter' | 'a4';
  margin?: number;
  widthOverride?: string;
  schoolName?: string;
  schoolLogoUrl?: string;
  fallbackLogoSrc?: string;
}

const UNSUPPORTED_COLOR_FN_RE = /(oklch|oklab|color-mix|lch|lab)\s*\(/i;
const COLOR_RESOLVE_CACHE = new Map<string, string>();
let probeCtx: CanvasRenderingContext2D | null = null;

function getProbeContext(): CanvasRenderingContext2D | null {
  if (probeCtx) return probeCtx;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  probeCtx = canvas.getContext('2d', { willReadFrequently: true });
  return probeCtx;
}

/**
 * Mathematical OKLCH -> sRGB fallback converter.
 */
function oklchLiteralToRgbaFallback(expr: string): string | null {
  const m = expr.match(
    /^oklch\(\s*([0-9.]+%?)\s+([0-9.]+%?)\s+([0-9.]+(?:deg|rad|grad|turn)?)\s*(?:\/\s*([0-9.]+%?))?\s*\)$/i
  );
  if (!m) return null;

  let l = parseFloat(m[1]);
  if (m[1].endsWith('%')) l /= 100;
  let c = parseFloat(m[2]);
  if (m[2].endsWith('%')) c = (c / 100) * 0.4;
  let hDeg = parseFloat(m[3]);
  if (m[3].toLowerCase().endsWith('rad')) hDeg = (hDeg * 180) / Math.PI;
  else if (m[3].toLowerCase().endsWith('turn')) hDeg *= 360;
  else if (m[3].toLowerCase().endsWith('grad')) hDeg *= 0.9;

  let alpha = 1;
  if (m[4]) {
    alpha = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  }

  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const rLin = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  const toSrgb = (v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    const srgb =
      clamped <= 0.0031308
        ? 12.92 * clamped
        : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(255, srgb * 255)));
  };

  const r = toSrgb(rLin);
  const g = toSrgb(gLin);
  const bl = toSrgb(bLin);
  const cleanAlpha = Math.max(0, Math.min(1, alpha));
  return cleanAlpha >= 0.999
    ? `rgb(${r}, ${g}, ${bl})`
    : `rgba(${r}, ${g}, ${bl}, ${Number(cleanAlpha.toFixed(3))})`;
}

/**
 * Resolves any CSS color expression (oklch, oklab, color-mix, lch, lab) into standard rgb/rgba/hex
 * using Canvas 2D with mathematical OKLCH fallback.
 */
function resolveColorExpression(expr: string): string {
  const cached = COLOR_RESOLVE_CACHE.get(expr);
  if (cached) return cached;

  if (expr.includes('var(')) {
    return expr;
  }

  const ctx = getProbeContext();
  if (ctx) {
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#010203';
      ctx.fillStyle = expr;
      const serialized = ctx.fillStyle;
      if (
        typeof serialized === 'string' &&
        serialized !== '#010203' &&
        (serialized.startsWith('#') || serialized.startsWith('rgb'))
      ) {
        COLOR_RESOLVE_CACHE.set(expr, serialized);
        return serialized;
      }

      ctx.fillRect(0, 0, 1, 1);
      const px = ctx.getImageData(0, 0, 1, 1).data;
      if (px[3] === 0) {
        COLOR_RESOLVE_CACHE.set(expr, 'rgba(0, 0, 0, 0)');
        return 'rgba(0, 0, 0, 0)';
      }
      const alpha = px[3] / 255;
      const r = alpha < 1 ? Math.min(255, Math.round(px[0] / alpha)) : px[0];
      const g = alpha < 1 ? Math.min(255, Math.round(px[1] / alpha)) : px[1];
      const b = alpha < 1 ? Math.min(255, Math.round(px[2] / alpha)) : px[2];
      const result =
        alpha >= 0.999
          ? `rgb(${r}, ${g}, ${b})`
          : `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`;
      COLOR_RESOLVE_CACHE.set(expr, result);
      return result;
    } catch {
      // fall through
    }
  }

  const fallback = oklchLiteralToRgbaFallback(expr);
  if (fallback) {
    COLOR_RESOLVE_CACHE.set(expr, fallback);
    return fallback;
  }

  return 'rgba(15, 23, 42, 0.9)';
}

function replaceBalancedColorFunctions(cssText: string): string {
  if (!cssText || !UNSUPPORTED_COLOR_FN_RE.test(cssText)) return cssText;

  const fnStartRe = /(?:oklch|oklab|color-mix|lch|lab)\s*\(/gi;
  let output = '';
  let lastIdx = 0;

  while (true) {
    fnStartRe.lastIndex = lastIdx;
    const match = fnStartRe.exec(cssText);
    if (!match) break;

    const start = match.index;
    const openParenIdx = cssText.indexOf('(', start);
    if (openParenIdx === -1) break;

    let depth = 0;
    let end = -1;
    for (let i = openParenIdx; i < cssText.length; i++) {
      const ch = cssText[i];
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }

    if (end === -1) break;

    output += cssText.slice(lastIdx, start);
    const fullCall = cssText.slice(start, end);

    if (fullCall.includes('var(')) {
      const innerStart = fullCall.indexOf('(') + 1;
      const innerContent = fullCall.slice(innerStart, -1);
      const sanitizedInner = UNSUPPORTED_COLOR_FN_RE.test(innerContent)
        ? replaceBalancedColorFunctions(innerContent)
        : innerContent;
      output += `${fullCall.slice(0, innerStart)}${sanitizedInner})`;
    } else {
      output += resolveColorExpression(fullCall);
    }

    lastIdx = end;
  }

  output += cssText.slice(lastIdx);
  return output;
}

function extractCssVarsFromText(cssText: string, vars: Map<string, string>) {
  const varDeclRe = /(--[a-zA-Z0-9-_]+)\s*:\s*([^;{}]+);/g;
  let m: RegExpExecArray | null;
  while ((m = varDeclRe.exec(cssText)) !== null) {
    const name = m[1].trim();
    const rawVal = m[2].trim();
    if (rawVal && !vars.has(name)) {
      vars.set(name, replaceBalancedColorFunctions(rawVal));
    }
  }
}

function buildRootVarMap(sourceDoc: Document, cssTexts: string[]): Map<string, string> {
  const vars = new Map<string, string>();
  for (const txt of cssTexts) {
    extractCssVarsFromText(txt, vars);
  }
  try {
    const rootStyle = window.getComputedStyle(sourceDoc.documentElement);
    for (let i = 0; i < rootStyle.length; i++) {
      const prop = rootStyle[i];
      if (prop.startsWith('--')) {
        const val = rootStyle.getPropertyValue(prop).trim();
        if (val) {
          vars.set(prop, replaceBalancedColorFunctions(val));
        }
      }
    }
  } catch {
    // ignore
  }
  return vars;
}

function resolveVarsInColorMix(cssText: string, rootVars: Map<string, string>): string {
  if (!cssText.includes('var(') || rootVars.size === 0) return cssText;

  return cssText.replace(/var\(\s*(--[a-zA-Z0-9-_]+)\s*(?:,\s*([^)]+))?\)/g, (full, name, fallback) => {
    const val = rootVars.get(name);
    if (val) return val;
    if (fallback) return fallback.trim();
    return full;
  });
}

async function collectSameOriginStylesheets(sourceDoc: Document): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const links = Array.from(sourceDoc.querySelectorAll('link[rel="stylesheet"]'));

  for (const link of links) {
    const href = link.getAttribute('href');
    if (!href || href.includes('fonts.googleapis.com')) continue;

    let cssText = '';
    try {
      const resolvedHref = new URL(href, window.location.href).href;
      for (const sheet of Array.from(sourceDoc.styleSheets)) {
        if (sheet.href === resolvedHref || sheet.href === href) {
          try {
            cssText = Array.from(sheet.cssRules || []).map(r => r.cssText).join('\n');
            break;
          } catch {
            // SecurityError on CORS sheet
          }
        }
      }
      if (!cssText && new URL(resolvedHref).origin === window.location.origin) {
        const resp = await fetch(resolvedHref);
        if (resp.ok) {
          cssText = await resp.text();
        }
      }
      if (cssText) {
        map.set(href, cssText);
        map.set(resolvedHref, cssText);
      }
    } catch {
      // ignore non-same-origin sheets
    }
  }

  return map;
}

function sanitizeClonedDocumentStyles(
  clonedDoc: Document,
  sourceDoc: Document,
  prefetchedSheets: Map<string, string>
) {
  const collectedTexts: string[] = [];
  prefetchedSheets.forEach(txt => collectedTexts.push(txt));
  clonedDoc.querySelectorAll('style').forEach(s => {
    if (s.textContent) collectedTexts.push(s.textContent);
  });

  const rootVars = buildRootVarMap(sourceDoc, collectedTexts);

  // 1. Replace <link rel="stylesheet"> with sanitized inline <style>
  const clonedLinks = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
  for (const link of clonedLinks) {
    const href = link.getAttribute('href') || '';
    if (!href || href.includes('fonts.googleapis.com')) continue;

    let cssText = prefetchedSheets.get(href) || '';
    if (!cssText) {
      try {
        const resolvedHref = new URL(href, window.location.href).href;
        cssText = prefetchedSheets.get(resolvedHref) || '';
      } catch {
        // ignore
      }
    }

    if (cssText) {
      const withVars = resolveVarsInColorMix(cssText, rootVars);
      const sanitized = replaceBalancedColorFunctions(withVars);
      const styleEl = clonedDoc.createElement('style');
      styleEl.setAttribute('data-pdf-inlined', href);
      styleEl.textContent = sanitized;
      link.parentNode?.replaceChild(styleEl, link);
    }
  }

  // 2. Sanitize all <style> elements
  clonedDoc.querySelectorAll('style').forEach(styleEl => {
    try {
      const content = styleEl.textContent || styleEl.innerHTML;
      if (content && (UNSUPPORTED_COLOR_FN_RE.test(content) || content.includes('--color-'))) {
        const withVars = resolveVarsInColorMix(content, rootVars);
        styleEl.textContent = replaceBalancedColorFunctions(withVars);
      }
    } catch {
      // ignore
    }
  });

  // 3. Sanitize inline style="..." attributes
  clonedDoc.querySelectorAll('[style]').forEach(el => {
    try {
      const raw = el.getAttribute('style');
      if (raw && UNSUPPORTED_COLOR_FN_RE.test(raw)) {
        const withVars = resolveVarsInColorMix(raw, rootVars);
        el.setAttribute('style', replaceBalancedColorFunctions(withVars));
      }
    } catch {
      // ignore
    }
  });

  // 4. Belt-and-suspenders: walk computed styles inside .html2pdf__container and override any remaining modern color functions
  const win = clonedDoc.defaultView;
  const container = clonedDoc.querySelector('.html2pdf__container') || clonedDoc.body;
  if (win && container) {
    const propsToCheck = [
      'color',
      'backgroundColor',
      'borderTopColor',
      'borderRightColor',
      'borderBottomColor',
      'borderLeftColor',
      'outlineColor',
      'textDecorationColor',
      'backgroundImage',
      'boxShadow'
    ] as const;

    const nodes = [container, ...Array.from(container.querySelectorAll('*'))];
    for (const node of nodes) {
      if (!(node instanceof win.HTMLElement) && !(node instanceof HTMLElement)) {
        continue;
      }
      try {
        const cs = win.getComputedStyle(node);
        for (const prop of propsToCheck) {
          const val = cs[prop];
          if (val && UNSUPPORTED_COLOR_FN_RE.test(val)) {
            (node.style as any)[prop] = replaceBalancedColorFunctions(val);
          }
        }
      } catch {
        // ignore
      }
    }
  }
}

export async function exportElementToPdf(options: PdfExportOptions): Promise<void> {
  const {
    elementId,
    filename,
    orientation = 'portrait',
    format = 'letter',
    margin = 0.25,
    widthOverride,
    schoolName,
    schoolLogoUrl,
    fallbackLogoSrc
  } = options;

  const originalElement = document.getElementById(elementId);
  if (!originalElement) {
    throw new Error('Printable content not found on this page.');
  }

  let safeLogoDataUri = fallbackLogoSrc || '';
  if (!safeLogoDataUri) {
    try {
      safeLogoDataUri = await getLogoBase64(schoolLogoUrl, schoolName);
    } catch {
      safeLogoDataUri = generateSchoolCrestDataUrl(schoolName || 'School');
    }
  }

  // Clone cleanly without fixed offscreen offsets so html2pdf's container captures the full bounds
  const clone = originalElement.cloneNode(true) as HTMLElement;
  clone.classList.remove('hidden', 'print:block', 'print:hidden');
  clone.querySelectorAll('.print\\:hidden').forEach(el => el.remove());
  clone.style.display = 'block';
  clone.style.position = 'relative';
  clone.style.left = '0';
  clone.style.top = '0';
  clone.style.background = '#ffffff';
  clone.style.margin = '0 auto';
  clone.style.width = widthOverride || '100%';

  // Inline all images inside the clone to safe data URIs and decode before capture
  const imgs = Array.from(clone.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      const currentSrc = img.getAttribute('src') || '';
      if (!currentSrc.startsWith('data:')) {
        try {
          const converted = await getLogoBase64(currentSrc || schoolLogoUrl, schoolName);
          img.src = converted || safeLogoDataUri;
        } catch {
          img.src = safeLogoDataUri;
        }
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
    })
  );

  const sourceDoc = document;
  const prefetchedSheets = await collectSameOriginStylesheets(sourceDoc);

  const opt = {
    margin,
    filename,
    image: { type: 'jpeg' as const, quality: 0.98 },
    pagebreak: { mode: ['css', 'legacy'] },
    html2canvas: {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      onclone: (clonedDoc: Document) => {
        sanitizeClonedDocumentStyles(clonedDoc, sourceDoc, prefetchedSheets);
      }
    },
    jsPDF: {
      unit: 'in' as const,
      format,
      orientation
    }
  };

  try {
    let lib = (html2pdf as any).default || html2pdf;
    if (typeof lib !== 'function' && typeof window !== 'undefined') {
      lib = (window as any).html2pdf;
    }
    if (typeof lib !== 'function') {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('PDF generator library failed to load.'));
        document.head.appendChild(script);
      });
      lib = (window as any).html2pdf;
    }

    if (typeof lib !== 'function') {
      throw new Error('PDF export library is unavailable.');
    }

    await lib().set(opt).from(clone).save();
  } finally {
    document.querySelectorAll('.html2pdf__overlay').forEach(el => {
      el.parentNode?.removeChild(el);
    });
  }
}
