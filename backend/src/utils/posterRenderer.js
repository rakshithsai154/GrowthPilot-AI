import sharp from 'sharp';

export const POSTER_DIMENSIONS = {
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 }
};

export const POSTER_LAYOUTS = ['showcase', 'hero-top', 'full-bleed', 'editorial'];

const PRESET_PALETTES = {
  emerald: {
    bgStart: '#064e3b',
    bgMid: '#065f46',
    bgEnd: '#0f172a',
    cardBg: 'rgba(255, 251, 245, 0.95)',
    primary: '#065f46',
    accent: '#d97706',
    textDark: '#0f172a',
    textMuted: '#475569'
  },
  warm: {
    bgStart: '#7c2d12',
    bgMid: '#9a3412',
    bgEnd: '#292524',
    cardBg: 'rgba(255, 249, 242, 0.95)',
    primary: '#9a3412',
    accent: '#ca8a04',
    textDark: '#1c1917',
    textMuted: '#57534e'
  },
  modern: {
    bgStart: '#312e81',
    bgMid: '#3730a3',
    bgEnd: '#0f172a',
    cardBg: 'rgba(248, 250, 252, 0.96)',
    primary: '#4338ca',
    accent: '#e11d48',
    textDark: '#0f172a',
    textMuted: '#475569'
  },
  festive: {
    bgStart: '#881337',
    bgMid: '#9f1239',
    bgEnd: '#1e1b4b',
    cardBg: 'rgba(255, 253, 247, 0.95)',
    primary: '#9f1239',
    accent: '#b45309',
    textDark: '#1e293b',
    textMuted: '#475569'
  }
};

function pickPalette(stylePreset = '', primaryColor = '', accentColor = '') {
  const lower = String(stylePreset || '').toLowerCase();
  let base = PRESET_PALETTES.modern;
  if (lower.includes('emerald') || lower.includes('cream') || lower.includes('minimal')) {
    base = PRESET_PALETTES.emerald;
  } else if (lower.includes('warm') || lower.includes('coffee') || lower.includes('editorial') || lower.includes('food')) {
    base = PRESET_PALETTES.warm;
  } else if (lower.includes('festive') || lower.includes('holiday') || lower.includes('gold')) {
    base = PRESET_PALETTES.festive;
  }

  const hexRegex = /^#[0-9a-fA-F]{6}$/;
  return {
    ...base,
    primary: hexRegex.test(primaryColor) ? primaryColor : base.primary,
    accent: hexRegex.test(accentColor) ? accentColor : base.accent
  };
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text, maxCharsPerLine, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines = [];
  let current = '';

  for (const word of words) {
    if (current.length === 0) {
      current = word.slice(0, maxCharsPerLine);
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word.slice(0, maxCharsPerLine);
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  return lines;
}

async function createRoundedImage(imageBuffer, width, height, radius, fit = 'cover') {
  const w = Math.max(20, Math.round(width));
  const h = Math.max(20, Math.round(height));
  const r = Math.min(Math.round(radius), Math.floor(Math.min(w, h) / 2));

  const resized = await sharp(imageBuffer)
    .rotate()
    .resize(w, h, {
      fit,
      position: 'center',
      background: { r: 255, g: 255, b: 255, alpha: 0 }
    })
    .png()
    .toBuffer();

  const maskSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <rect x="0" y="0" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#ffffff" />
    </svg>`,
    'utf8'
  );

  return sharp(resized)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

function buildBackgroundSvg(width, height, palette, layoutStyle, hasFullBleedPhoto) {
  if (hasFullBleedPhoto) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="scrim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0f172a" stop-opacity="0.48" />
          <stop offset="50%" stop-color="#0f172a" stop-opacity="0.32" />
          <stop offset="100%" stop-color="#0f172a" stop-opacity="0.72" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#scrim)" />
    </svg>`;
  }

  const patternDots = [];
  for (let x = 60; x < width; x += 140) {
    for (let y = 60; y < height; y += 140) {
      patternDots.push(
        `<circle cx="${x}" cy="${y}" r="2.5" fill="#ffffff" fill-opacity="0.09" />`
      );
    }
  }

  const accentOrb =
    layoutStyle === 'editorial'
      ? `<rect x="-80" y="${Math.round(height * 0.65)}" width="${width + 160}" height="280" transform="rotate(-8 ${width / 2} ${height * 0.7})" fill="${palette.accent}" fill-opacity="0.16" />`
      : `<circle cx="${Math.round(width * 0.12)}" cy="${Math.round(height * 0.14)}" r="290" fill="${palette.accent}" fill-opacity="0.22" />
         <circle cx="${Math.round(width * 0.88)}" cy="${Math.round(height * 0.86)}" r="340" fill="${palette.primary}" fill-opacity="0.32" />`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${palette.bgStart}" />
        <stop offset="55%" stop-color="${palette.bgMid}" />
        <stop offset="100%" stop-color="${palette.bgEnd}" />
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bgGrad)" />
    ${accentOrb}
    ${patternDots.join('')}
  </svg>`;
}

/**
 * Computes layout geometry and renders foreground SVG + Sharp composites for both
 * portrait/square (1:1, 4:5, 9:16) and landscape (16:9) posters.
 */
export async function renderPosterImage({
  aspectRatio = '4:5',
  outputFormat = 'png',
  layoutStyle = 'showcase',
  stylePreset = 'warm editorial',
  primaryColor = '',
  accentColor = '',
  businessName,
  offerBadge,
  headlineText,
  productName,
  priceText,
  subheadlineText,
  contactInfo,
  backgroundBuffer = null,
  heroImageBuffer = null,
  logoBuffer = null
}) {
  const { width, height } = POSTER_DIMENSIONS[aspectRatio] || POSTER_DIMENSIONS['4:5'];
  const palette = pickPalette(stylePreset, primaryColor, accentColor);
  const isLandscape = width > height;
  const effectiveLayout = POSTER_LAYOUTS.includes(layoutStyle) ? layoutStyle : 'showcase';
  const useFullBleedPhoto =
    Boolean(backgroundBuffer) || (Boolean(heroImageBuffer) && effectiveLayout === 'full-bleed');

  // 1. Base canvas (external background, full-bleed food photo, or rich local gradient)
  const bgSource = backgroundBuffer || (useFullBleedPhoto ? heroImageBuffer : null);
  const bgOverlaySvg = Buffer.from(
    buildBackgroundSvg(width, height, palette, effectiveLayout, useFullBleedPhoto),
    'utf8'
  );

  let basePipeline;
  if (bgSource) {
    basePipeline = sharp(bgSource)
      .rotate()
      .resize(width, height, { fit: 'cover', position: 'center' })
      .composite([{ input: bgOverlaySvg, top: 0, left: 0 }]);
  } else {
    basePipeline = sharp(bgOverlaySvg);
  }

  const composites = [];
  const bizLabel = String(businessName || 'GROWTHPILOT').trim().toUpperCase().slice(0, 42);
  const offerLabel = String(offerBadge || '').trim().toUpperCase().slice(0, 32);
  const productPriceLine = [productName, priceText].filter(Boolean).join('  •  ').slice(0, 52);
  const contactLine = String(contactInfo || '').trim().slice(0, 72);

  // 2. Layout-aware card, hero photo, and logo geometry
  const hasFramedHero = Boolean(heroImageBuffer) && !useFullBleedPhoto;

  let cardX;
  let cardY;
  let cardW;
  let cardH;
  let textCenterX;
  let textTopY;
  let heroBox = null;

  if (isLandscape) {
    // 1920x1080 landscape banner
    cardX = 72;
    cardY = 72;
    cardW = width - 144;
    cardH = height - 144;

    if (hasFramedHero) {
      const heroW = 740;
      const heroH = cardH - 80;
      heroBox = { x: cardX + cardW - heroW - 40, y: cardY + 40, w: heroW, h: heroH };
      textCenterX = cardX + Math.round((cardW - heroW - 60) / 2);
    } else {
      textCenterX = width / 2;
    }
    textTopY = cardY + 95;
  } else {
    // 1:1 (1080x1080), 4:5 (1080x1350), 9:16 (1080x1920)
    cardX = 68;
    cardW = width - 136;
    const verticalPad = aspectRatio === '1:1' ? 68 : aspectRatio === '4:5' ? 88 : 130;
    cardY = verticalPad;
    cardH = height - verticalPad * 2;
    textCenterX = width / 2;

    if (hasFramedHero) {
      const heroH =
        aspectRatio === '1:1'
          ? 340
          : aspectRatio === '4:5'
            ? 470
            : 690;
      const heroW = cardW - 72;
      heroBox = { x: cardX + 36, y: cardY + 135, w: heroW, h: heroH };
      textTopY = heroBox.y + heroBox.h + 44;
    } else {
      textTopY = cardY + (aspectRatio === '9:16' ? 190 : 120);
    }
  }

  // Logo sizing & placement
  const hasLogo = Boolean(logoBuffer);
  let logoBadgeSvg = '';
  if (hasLogo) {
    const logoDiameter = isLandscape ? 88 : 92;
    const logoX = isLandscape
      ? cardX + 44
      : Math.round(textCenterX - logoDiameter / 2);
    const logoY = isLandscape ? cardY + 38 : cardY + 28;

    const roundedLogo = await createRoundedImage(
      logoBuffer,
      logoDiameter - 12,
      logoDiameter - 12,
      Math.round((logoDiameter - 12) / 2),
      'contain'
    );

    logoBadgeSvg = `<circle cx="${logoX + logoDiameter / 2}" cy="${logoY + logoDiameter / 2}" r="${logoDiameter / 2 + 2}" fill="#ffffff" stroke="${palette.primary}" stroke-opacity="0.25" stroke-width="3" />`;
    composites.push({
      input: roundedLogo,
      left: logoX + 6,
      top: logoY + 6
    });
  }

  // Framed hero food/product image
  let heroFrameSvg = '';
  if (heroBox && heroImageBuffer) {
    const roundedHero = await createRoundedImage(heroImageBuffer, heroBox.w, heroBox.h, 24, 'cover');
    heroFrameSvg = `<rect x="${heroBox.x - 4}" y="${heroBox.y - 4}" width="${heroBox.w + 8}" height="${heroBox.h + 8}" rx="28" fill="#ffffff" stroke="${palette.primary}" stroke-opacity="0.2" stroke-width="3" />`;
    composites.push({
      input: roundedHero,
      left: heroBox.x,
      top: heroBox.y
    });
  }

  // Typography layout inside card
  const maxHeadlineChars = isLandscape && hasFramedHero ? 18 : 21;
  const maxHeadlineLines = hasFramedHero && aspectRatio === '1:1' ? 2 : 3;
  const headlineLines = wrapText(headlineText || businessName, maxHeadlineChars, maxHeadlineLines);
  const subLines = wrapText(subheadlineText, isLandscape && hasFramedHero ? 32 : 40, 2);

  const headlineFontSize =
    hasFramedHero && aspectRatio === '1:1'
      ? 52
      : headlineLines.length <= 2
        ? 66
        : 54;
  const headlineLineHeight = Math.round(headlineFontSize * 1.16);

  // Header business name
  const bizY = isLandscape
    ? cardY + (hasLogo ? 88 : 74)
    : cardY + (hasLogo ? 142 : 76);

  const bizSvg = `<text x="${textCenterX}" y="${bizY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="${palette.primary}" letter-spacing="3.5">${escapeXml(bizLabel)}</text>`;

  // Adjust heroBox Y if logo pushed bizLabel down in portrait
  let cursorY = textTopY;
  if (!isLandscape && hasLogo && hasFramedHero && heroBox) {
    const minHeroY = bizY + 26;
    if (heroBox.y < minHeroY) {
      const delta = minHeroY - heroBox.y;
      heroBox.y += delta;
      heroBox.h = Math.max(220, heroBox.h - delta);
      // Re-render hero image cleanly to updated height
      composites.pop();
      const roundedHero = await createRoundedImage(heroImageBuffer, heroBox.w, heroBox.h, 24, 'cover');
      heroFrameSvg = `<rect x="${heroBox.x - 4}" y="${heroBox.y - 4}" width="${heroBox.w + 8}" height="${heroBox.h + 8}" rx="28" fill="#ffffff" stroke="${palette.primary}" stroke-opacity="0.2" stroke-width="3" />`;
      composites.push({
        input: roundedHero,
        left: heroBox.x,
        top: heroBox.y
      });
      cursorY = heroBox.y + heroBox.h + 44;
    }
  } else if (isLandscape && hasLogo) {
    cursorY = cardY + 185;
  } else if (!hasFramedHero && !isLandscape) {
    cursorY = bizY + 70;
  }

  // Offer badge pill
  let badgeSvg = '';
  if (offerLabel) {
    const pillW = Math.min(460, Math.max(260, offerLabel.length * 16 + 70));
    const pillX = Math.round(textCenterX - pillW / 2);
    const pillY =
      hasFramedHero && !isLandscape && heroBox
        ? heroBox.y + heroBox.h - 28
        : cursorY;

    badgeSvg = `<rect x="${pillX}" y="${pillY}" width="${pillW}" height="52" rx="26" fill="${palette.accent}" />
      <text x="${textCenterX}" y="${pillY + 34}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#ffffff" letter-spacing="1.5">${escapeXml(offerLabel)}</text>`;

    if (!(hasFramedHero && !isLandscape)) {
      cursorY += 105;
    } else {
      cursorY += 34;
    }
  }

  const headlineSvg = headlineLines
    .map((line, idx) => {
      const y = cursorY + idx * headlineLineHeight;
      return `<text x="${textCenterX}" y="${y}" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="${headlineFontSize}" font-weight="700" fill="${palette.textDark}">${escapeXml(line)}</text>`;
    })
    .join('\n');

  cursorY += Math.max(1, headlineLines.length) * headlineLineHeight + 22;

  let productPriceSvg = '';
  if (productPriceLine) {
    const boxW = Math.min(isLandscape && hasFramedHero ? 640 : cardW - 120, Math.max(320, productPriceLine.length * 16 + 70));
    productPriceSvg = `<rect x="${Math.round(textCenterX - boxW / 2)}" y="${cursorY}" width="${boxW}" height="56" rx="14" fill="${palette.primary}" fill-opacity="0.12" />
      <text x="${textCenterX}" y="${cursorY + 37}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="${palette.primary}">${escapeXml(productPriceLine)}</text>`;
    cursorY += 86;
  }

  const subSvg = subLines
    .map((line, idx) => {
      const y = cursorY + idx * 36;
      return `<text x="${textCenterX}" y="${y}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="400" fill="${palette.textMuted}">${escapeXml(line)}</text>`;
    })
    .join('\n');

  const footerY = cardY + cardH - 42;
  const lineStart = isLandscape && hasFramedHero ? cardX + 48 : cardX + 70;
  const lineEnd = isLandscape && hasFramedHero ? heroBox.x - 40 : cardX + cardW - 70;
  const contactSvg = contactLine
    ? `<line x1="${lineStart}" y1="${footerY - 38}" x2="${lineEnd}" y2="${footerY - 38}" stroke="${palette.primary}" stroke-opacity="0.22" stroke-width="2" />
       <text x="${textCenterX}" y="${footerY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="600" fill="${palette.textDark}">${escapeXml(contactLine)}</text>`
    : '';

  const cardOverlaySvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="34" fill="${palette.cardBg}" />
      <rect x="${cardX + 16}" y="${cardY + 16}" width="${cardW - 32}" height="${cardH - 32}" rx="24" fill="none" stroke="${palette.primary}" stroke-opacity="0.22" stroke-width="2" />
      ${logoBadgeSvg}
      ${bizSvg}
      ${heroFrameSvg}
      ${headlineSvg}
      ${productPriceSvg}
      ${subSvg}
      ${contactSvg}
    </svg>`,
    'utf8'
  );

  // Put card first, then image composites (logo + hero), then floating offer badge on top!
  const finalComposites = [{ input: cardOverlaySvg, top: 0, left: 0 }, ...composites];
  if (badgeSvg) {
    finalComposites.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${badgeSvg}</svg>`,
        'utf8'
      ),
      top: 0,
      left: 0
    });
  }

  let outputPipeline = basePipeline.composite(finalComposites);

  if (outputFormat === 'webp') {
    const buffer = await outputPipeline.webp({ quality: 92 }).toBuffer();
    return { buffer, mimeType: 'image/webp', ext: 'webp', width, height };
  }

  const buffer = await outputPipeline.png({ compressionLevel: 9 }).toBuffer();
  return { buffer, mimeType: 'image/png', ext: 'png', width, height };
}
