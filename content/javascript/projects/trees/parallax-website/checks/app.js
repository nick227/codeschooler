import { hasDeclaration, parseStylesheet, rulesMatching, usesVar } from 'virtual:css';
import { bodyHtml, readFile } from 'virtual:project';
import { mountParallax } from '../js/main.js';
import { computeScrollProgress } from '../js/scroll.js';

export function testDesignTokensOnly() {
  const parsed = parseStylesheet(readFile('/styles.css'));
  const tokenCount = Object.keys(parsed.tokens).length;
  const stageRules = rulesMatching(parsed, /\.parallax-stage/, { media: null });
  return {
    hasTokens: tokenCount >= 5,
    usesDesignTokens: usesVar(parsed.rules),
    hasStageOverflow: hasDeclaration(stageRules, 'overflow', /^(hidden|clip)$/),
  };
}

export function testDesignTokensAndLayering() {
  const parsed = parseStylesheet(readFile('/styles.css'));
  const tokenCount = Object.keys(parsed.tokens).length;
  const stageRules = rulesMatching(parsed, /\.parallax-stage/, { media: null });
  const layerRules = rulesMatching(parsed, /\.parallax-layer/, { media: null });

  const hasStageOverflow = hasDeclaration(stageRules, 'overflow', /^(hidden|clip)$/);
  const hasStagePosition = hasDeclaration(stageRules, 'position', /^(relative|sticky)$/);
  const hasLayerAbsolute = hasDeclaration(layerRules, 'position', 'absolute');
  const hasZIndex = hasDeclaration(layerRules, 'z-index');
  const usesDesignTokens = usesVar(parsed.rules);

  const depthTransforms = layerRules.filter((rule) =>
    hasDeclaration([rule], 'transform', /translate/i) && usesVar([rule], 'transform', /--scroll-/),
  );

  return {
    hasTokens: tokenCount >= 5,
    usesDesignTokens,
    hasStageOverflow,
    hasStagePosition,
    hasLayerAbsolute,
    hasZIndex,
    hasMultiLayerDepth: depthTransforms.length >= 2,
  };
}

export function testResponsiveAndReducedMotion() {
  const parsed = parseStylesheet(readFile('/styles.css'));
  const gridRules = rulesMatching(parsed, /\.story-grid/, { media: null });
  const hasGridOrFlex = hasDeclaration(gridRules, 'display', /^(grid|flex)$/);

  const responsiveRules = rulesMatching(parsed, /.*/, { media: /(max-width|min-width)/i });
  const hasResponsiveBreakpoint = responsiveRules.length >= 1;

  const reducedRules = rulesMatching(parsed, /.*/, { media: /prefers-reduced-motion/i });
  const disablesMotion =
    hasDeclaration(reducedRules, 'transform', 'none') ||
    hasDeclaration(reducedRules, 'transition', 'none') ||
    hasDeclaration(reducedRules, 'animation', 'none');

  return {
    hasGridOrFlex,
    hasResponsiveBreakpoint,
    disablesMotion,
  };
}

export function testScrollIntegration() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#parallax-app');
  if (!app) throw new Error('index.html needs #parallax-app');
  const fakeWindow = { scrollY: 150, innerHeight: 600, addEventListener() {}, removeEventListener() {} };
  const controller = mountParallax(app, fakeWindow);
  try {
    return {
      progress: computeScrollProgress(250, 1000),
      scrollVar: app.style.getPropertyValue('--scroll-y'),
      visibleCards: app.querySelectorAll('.story-card.is-visible').length,
    };
  } finally {
    controller.destroy();
  }
}
