"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
} from "postprocessing";
import { N8AOPostPass } from "n8ao";
import type { ColorGrade, RenderQuality } from "@/types/building";
import { setFrameRenderer } from "@/lib/render/frameRenderer";
import { COLOR_GRADES } from "@/lib/render/colorGrades";

const gradeFragment = /* glsl */ `
uniform float uExposure;
uniform float uSaturation;
uniform float uContrast;
uniform vec3 uTint;
uniform float uVignette;

vec3 brRRTAndODTFit(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}

// The same fitted ACES curve the renderer used before the effects pipeline,
// so Low (no effects) and Medium+ (effects) match in brightness.
vec3 brAcesFilmic(vec3 color) {
  const mat3 inMat = mat3(
    vec3(0.59719, 0.07600, 0.02840),
    vec3(0.35458, 0.90834, 0.13383),
    vec3(0.04823, 0.01566, 0.83777)
  );
  const mat3 outMat = mat3(
    vec3(1.60475, -0.10208, -0.00327),
    vec3(-0.53108, 1.10813, -0.07276),
    vec3(-0.07367, -0.00605, 1.07602)
  );
  color *= uExposure / 0.6;
  color = inMat * color;
  color = brRRTAndODTFit(color);
  color = outMat * color;
  return clamp(color, 0.0, 1.0);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = brAcesFilmic(max(inputColor.rgb, vec3(0.0)));
  c *= uTint;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation);
  c = 0.18 * pow(max(c, vec3(0.0)) / 0.18, vec3(uContrast));
  // 0 at the centre, 1 at the middle of an edge, ~1.3 in the corners.
  float r = length((uv - 0.5) * vec2(1.0, 0.82)) * 2.0;
  c *= 1.0 - uVignette * smoothstep(0.7, 1.4, r);
  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}
`;

class GradeEffect extends Effect {
  constructor() {
    super("BuildRealGrade", gradeFragment, {
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform>([
        ["uExposure", new THREE.Uniform(1.08)],
        ["uSaturation", new THREE.Uniform(1)],
        ["uContrast", new THREE.Uniform(1)],
        ["uTint", new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ["uVignette", new THREE.Uniform(0.35)],
      ]),
    });
  }

  apply(grade: ColorGrade, vignette: boolean) {
    const g = COLOR_GRADES[grade] ?? COLOR_GRADES.neutral;
    this.uniforms.get("uExposure")!.value = g.exposure;
    this.uniforms.get("uSaturation")!.value = g.saturation;
    this.uniforms.get("uContrast")!.value = g.contrast;
    (this.uniforms.get("uTint")!.value as THREE.Vector3).set(...g.tint);
    this.uniforms.get("uVignette")!.value = vignette ? 0.35 : 0;
  }
}

interface PostFXProps {
  quality: RenderQuality;
  grade: ColorGrade;
  vignette: boolean;
  /** 0 = day, 1 = full night. Bloom gets stronger as it gets darker. */
  nightness: number;
}

/**
 * Effects pipeline for Medium, High and Ultra quality:
 * HDR render → ambient occlusion (High/Ultra) → bloom on lamps → filmic tone
 * map + colour look + vignette. Low quality doesn't mount this at all.
 */
export function PostFX({ quality, grade, vignette, nightness }: PostFXProps) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  const withAO = quality === "high" || quality === "ultra";
  const msaa = quality === "ultra" ? 8 : quality === "high" ? 4 : 2;

  const pipeline = useMemo(() => {
    const size = gl.getDrawingBufferSize(new THREE.Vector2());
    const composer = new EffectComposer(gl, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: Math.min(msaa, gl.capabilities.maxSamples || 0),
    });
    composer.addPass(new RenderPass(scene, camera));

    let ao: N8AOPostPass | null = null;
    if (withAO) {
      ao = new N8AOPostPass(scene, camera, size.x, size.y);
      ao.configuration.aoRadius = 1.6;
      ao.configuration.distanceFalloff = 0.6;
      ao.configuration.intensity = 2.2;
      ao.configuration.halfRes = quality !== "ultra";
      ao.setQualityMode(quality === "ultra" ? "High" : "Medium");
      composer.addPass(ao);
    }

    const bloom = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: 1.6,
      luminanceSmoothing: 0.35,
      intensity: 0.2,
      radius: 0.72,
    });
    const gradeFx = new GradeEffect();
    composer.addPass(new EffectPass(camera, bloom, gradeFx));
    return { composer, ao, bloom, gradeFx, lastW: 0, lastH: 0, camera: camera as THREE.Camera };
    // The pipeline is rebuilt only when the tier changes; camera swaps are handled per frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, withAO, msaa, quality]);

  useEffect(() => () => pipeline.composer.dispose(), [pipeline]);

  useEffect(() => {
    pipeline.gradeFx.apply(grade, vignette);
  }, [pipeline, grade, vignette]);

  useEffect(() => {
    const n = THREE.MathUtils.clamp(nightness, 0, 1);
    // Daytime: only truly blown-out highlights glow, and barely. Night: lamps bloom.
    pipeline.bloom.intensity = THREE.MathUtils.lerp(0.12, 1.25, n);
    pipeline.bloom.luminanceMaterial.threshold = THREE.MathUtils.lerp(2.2, 0.75, n);
  }, [pipeline, nightness]);

  const renderWith = useMemo(() => {
    const v = new THREE.Vector2();
    return (cam: THREE.Camera, delta?: number) => {
      const p = pipeline;
      gl.getDrawingBufferSize(v);
      if (v.x !== p.lastW || v.y !== p.lastH) {
        const css = gl.getSize(new THREE.Vector2());
        p.composer.setSize(css.x, css.y, false);
        p.lastW = v.x;
        p.lastH = v.y;
      }
      if (p.camera !== cam) {
        p.composer.setMainCamera(cam);
        if (p.ao) p.ao.camera = cam;
        p.camera = cam;
      }
      p.composer.render(delta);
    };
  }, [gl, pipeline]);

  useEffect(() => {
    setFrameRenderer((cam) => renderWith(cam));
    return () => setFrameRenderer(null);
  }, [renderWith]);

  // Priority 1 hands the render loop to the composer.
  useFrame((state, delta) => {
    renderWith(state.camera, delta);
  }, 1);

  return null;
}
