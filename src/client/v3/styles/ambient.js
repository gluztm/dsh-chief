/**
 * src/client/v3/styles/ambient.js — 底层 Canvas 波动字符场挂载锚点样式
 */

export const CSS_CUI_AMBIENT = `
.cui-stage > .cui-wave-anchor {
  position: sticky;
  top: 0;
  left: 0;
  display: block;
  width: 0;
  height: 0;
  flex: none;
  align-self: flex-start;
  z-index: -1;
  pointer-events: none;
  overflow: visible;
}
.cui-wave-canvas {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 56px, black 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, black 56px, black 100%);
}
[data-motion="still"] .cui-wave-canvas {
  opacity: 0.45;
}
@media (prefers-reduced-motion: reduce) {
  .cui-wave-canvas {
    opacity: 0.45;
  }
}
`
