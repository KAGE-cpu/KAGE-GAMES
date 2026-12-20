export function setRendererQuality(renderer, width, height, quality = 'auto') {
  const isMobile = matchMedia('(max-width: 840px), (pointer: coarse)').matches;
  const nativeRatio = window.devicePixelRatio || 1;
  const cap = quality === 'high' ? 2 : isMobile ? 1.35 : 1.6;
  const pixelRatio = Math.min(nativeRatio, cap);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  return { pixelRatio, quality: isMobile ? 'mobile' : quality };
}
