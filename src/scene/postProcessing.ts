import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { VillageMood } from '../types/village';

export interface PostProcessingController {
  render: () => void;
  setSize: (width: number, height: number) => void;
  setMoodBloom: (mood: VillageMood) => void;
  dispose: () => void;
}

interface MoodBloomProfile {
  threshold: number;
  strength: number;
  radius: number;
  warmLift: number;
  vignette: number;
}

const MOOD_BLOOM_PROFILES: Record<VillageMood, MoodBloomProfile> = {
  dusk: {
    threshold: 0.86,
    strength: 0.36,
    radius: 0.58,
    warmLift: 1.0,
    vignette: 0.16
  },
  night: {
    threshold: 0.8,
    strength: 0.48,
    radius: 0.58,
    warmLift: 0.92,
    vignette: 0.18
  },
  morning: {
    threshold: 1.05,
    strength: 0.18,
    radius: 0.58,
    warmLift: 0.62,
    vignette: 0.13
  }
};

/**
 * Subtle warm miniature-photography vignette, midtone amber micro-lift,
 * and delicate filmic micro-contrast applied in display space after OutputPass.
 */
const WarmMiniatureVignetteShader = {
  name: 'WarmMiniatureVignetteShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteStrength: { value: 0.16 },
    uWarmLift: { value: 1.0 },
    uContrast: { value: 0.055 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform float uWarmLift;
    uniform float uContrast;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // 1. Delicate warm amber micro-lift peaking in midtones (preserves crisp snow highlights & deep blacks)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float midtoneBell = 4.0 * clamp(luma, 0.0, 1.0) * (1.0 - clamp(luma, 0.0, 1.0));
      col += vec3(0.016, 0.007, -0.006) * midtoneBell * uWarmLift;

      // 2. Subtle editorial filmic micro-contrast
      vec3 clamped = clamp(col, 0.0, 1.0);
      vec3 sCurve = clamped * clamped * (3.0 - 2.0 * clamped);
      col = mix(clamped, sCurve, uContrast);

      // 3. Soft warm corner vignette (untouched center, velvety feathered corners)
      vec2 centered = vUv - 0.5;
      float radial = length(centered * vec2(1.12, 1.04));
      float vigMask = smoothstep(0.38, 0.92, radial);
      vec3 vigFactor = mix(
        vec3(1.0),
        vec3(
          1.0 - uVignetteStrength * 0.90,
          1.0 - uVignetteStrength * 0.98,
          1.0 - uVignetteStrength * 1.06
        ),
        vigMask
      );
      col *= vigFactor;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `
};

/**
 * Creates the warm photographic post-processing pipeline for Alpenglow Gingerbread Village:
 * RenderPass -> restrained UnrealBloomPass -> OutputPass (ACESFilmic + sRGB) -> Warm Miniature Vignette.
 */
export function createPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
): PostProcessingController {
  const size = renderer.getSize(new THREE.Vector2());
  const width = Math.max(1, Math.floor(size.x));
  const height = Math.max(1, Math.floor(size.y));
  const pixelRatio = renderer.getPixelRatio();

  // Half-float HDR render target with WebGL2 MSAA when float color buffers are supported
  const canMsaaHalfFloat =
    renderer.capabilities.isWebGL2 &&
    renderer.extensions.has('EXT_color_buffer_float');
  const maxSamples = canMsaaHalfFloat
    ? Math.min(4, renderer.capabilities.maxSamples)
    : 0;
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: maxSamples
  });
  renderTarget.texture.name = 'AlpenglowComposerTarget';

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const initial = MOOD_BLOOM_PROFILES.dusk;
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, width * pixelRatio), Math.max(1, height * pixelRatio)),
    initial.strength,
    initial.radius,
    initial.threshold
  );
  composer.addPass(bloomPass);

  // Applies renderer.toneMapping (ACESFilmic) + toneMappingExposure + SRGB output transfer
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Final pass renders directly to default drawing buffer (compatible with preserveDrawingBuffer PNG export)
  const vignettePass = new ShaderPass(WarmMiniatureVignetteShader);
  vignettePass.uniforms.uVignetteStrength.value = initial.vignette;
  vignettePass.uniforms.uWarmLift.value = initial.warmLift;
  vignettePass.renderToScreen = true;
  composer.addPass(vignettePass);

  const setMoodBloom = (mood: VillageMood): void => {
    const profile = MOOD_BLOOM_PROFILES[mood] ?? MOOD_BLOOM_PROFILES.dusk;
    bloomPass.threshold = profile.threshold;
    bloomPass.strength = profile.strength;
    bloomPass.radius = profile.radius;
    vignettePass.uniforms.uWarmLift.value = profile.warmLift;
    vignettePass.uniforms.uVignetteStrength.value = profile.vignette;
  };

  const setSize = (nextWidth: number, nextHeight: number): void => {
    const safeW = Math.max(1, Math.floor(nextWidth));
    const safeH = Math.max(1, Math.floor(nextHeight));
    const nextPr = renderer.getPixelRatio();
    composer.setPixelRatio(nextPr);
    composer.setSize(safeW, safeH);
  };

  const render = (): void => {
    composer.render();
  };

  const dispose = (): void => {
    renderPass.dispose();
    bloomPass.dispose();
    outputPass.dispose();
    vignettePass.dispose();
    composer.dispose();
  };

  return {
    render,
    setSize,
    setMoodBloom,
    dispose
  };
}
