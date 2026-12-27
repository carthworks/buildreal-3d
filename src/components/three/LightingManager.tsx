"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { ContactShadows, Environment, Lightformer, Sky, Stars } from "@react-three/drei";
import { LightingConfig, RenderQuality } from "@/types/building";

interface LightingManagerProps {
  lighting: LightingConfig;
  quality: RenderQuality;
  /**
   * Continuous time-of-day blend used by the video renderer:
   * 0 = day, 0.4 = evening, 0.7 = sunset, 1 = night. When set, colours are
   * interpolated instead of switching by preset, so a day-to-night shot is smooth.
   */
  paletteMix?: number;
  /**
   * Sphere around the plot (house + garden). The sun's shadow camera is fitted
   * to it, so shadow texels are spent on the house instead of empty ground.
   */
  shadowFocus?: { center: [number, number, number]; radius: number };
}

const MIX_STOPS = [0, 0.4, 0.7, 1];
const PALETTE = {
  sun: ["#fff5e4", "#ffbe78", "#ff7e3b", "#7b93c4"],
  bg: ["#9ec8eb", "#597aa1", "#c26c48", "#0b1120"],
  fog: ["#c7dff2", "#7e95ad", "#d98d68", "#0f172a"],
  hemiSky: ["#cfe8ff", "#cfe8ff", "#ffb07c", "#33476b"],
  hemiGround: ["#516143", "#516143", "#516143", "#151a24"],
  skyTop: ["#4f8fd0", "#3d5f8f", "#5b5486", "#03060d"],
  zenith: ["#cce5ff", "#cce5ff", "#ff9e66", "#4f6d9e"],
  horizon: ["#fff0d8", "#fff0d8", "#ff8c4c", "#1e293b"],
  turbidity: [2.2, 3.8, 4.5, 4.5],
  rayleigh: [0.7, 1.4, 2.4, 2.4],
};

function mixStop(mix: number): { i: number; t: number } {
  const m = THREE.MathUtils.clamp(mix, 0, 1);
  for (let i = 0; i < MIX_STOPS.length - 1; i++) {
    if (m <= MIX_STOPS[i + 1]) {
      return { i, t: (m - MIX_STOPS[i]) / (MIX_STOPS[i + 1] - MIX_STOPS[i]) };
    }
  }
  return { i: MIX_STOPS.length - 2, t: 1 };
}

function mixColor(stops: string[], mix: number): string {
  const { i, t } = mixStop(mix);
  return "#" + new THREE.Color(stops[i]).lerp(new THREE.Color(stops[i + 1]), t).getHexString();
}

function mixNumber(stops: number[], mix: number): number {
  const { i, t } = mixStop(mix);
  return stops[i] + (stops[i + 1] - stops[i]) * t;
}

const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
}
`;

const skyFragment = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uSunGlow;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uTop, pow(h, 0.55));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSun * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.9) * uSunGlow * (1.0 - h * 0.6);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Gradient sky used for night and for the day-to-night video blend, where the
 * physical sky can't fade smoothly. Horizon colour matches the fog, so the
 * ground melts into the sky instead of meeting it at a hard line.
 */
const GradientSkyDome: React.FC<{
  top: string;
  horizon: string;
  sun: string;
  sunDir: [number, number, number];
  sunGlow: number;
}> = ({ top, horizon, sun, sunDir, sunGlow }) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() },
          uSun: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uSunGlow: { value: 0 },
        },
      }),
    []
  );
  useEffect(() => () => material.dispose(), [material]);
  material.uniforms.uTop.value.set(top);
  material.uniforms.uHorizon.value.set(horizon);
  material.uniforms.uSun.value.set(sun);
  material.uniforms.uSunDir.value.set(...sunDir);
  material.uniforms.uSunGlow.value = sunGlow;
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[200, 32, 16]} />
    </mesh>
  );
};

export const LightingManager: React.FC<LightingManagerProps> = ({
  lighting,
  quality,
  paletteMix,
  shadowFocus,
}) => {
  const blended = typeof paletteMix === "number";
  const sunPosition = useMemo<[number, number, number]>(() => {
    const az = THREE.MathUtils.degToRad(lighting.sunAzimuth);
    const el = THREE.MathUtils.degToRad(Math.max(4, lighting.sunElevation));
    const r = 42;
    return [
      r * Math.cos(el) * Math.sin(az),
      r * Math.sin(el),
      r * Math.cos(el) * Math.cos(az),
    ];
  }, [lighting.sunAzimuth, lighting.sunElevation]);

  // During a day-to-night blend the sky's sun sinks to the horizon after sunset,
  // while the light itself turns into moonlight.
  const skySunPosition = useMemo<[number, number, number]>(() => {
    if (!blended || (paletteMix ?? 0) <= 0.7) return sunPosition;
    const az = THREE.MathUtils.degToRad(lighting.sunAzimuth);
    const el = THREE.MathUtils.degToRad(4);
    const r = 42;
    return [r * Math.cos(el) * Math.sin(az), r * Math.sin(el), r * Math.cos(el) * Math.cos(az)];
  }, [blended, paletteMix, lighting.sunAzimuth, sunPosition]);

  const shadowMapSize =
    quality === "ultra"
      ? 4096
      : quality === "high"
      ? 2048
      : quality === "medium"
      ? 1024
      : 512;

  // Fit the sun's shadow camera around the plot instead of a fixed ±26 m box.
  const fit = useMemo(() => {
    const center = shadowFocus?.center ?? [0, 0, 0];
    const radius = THREE.MathUtils.clamp(shadowFocus?.radius ?? 26, 8, 60);
    const len = Math.hypot(...sunPosition) || 1;
    const dir = sunPosition.map((v) => v / len) as [number, number, number];
    const dist = radius + 12;
    return {
      center: center as [number, number, number],
      radius,
      position: [
        center[0] + dir[0] * dist,
        center[1] + dir[1] * dist,
        center[2] + dir[2] * dist,
      ] as [number, number, number],
      far: dist + radius + 4,
    };
  }, [shadowFocus, sunPosition]);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);

  const presetNight = lighting.preset === "night";
  const presetSunset = lighting.preset === "sunset";
  const presetEvening = lighting.preset === "evening";
  const mix = paletteMix ?? 0;
  // 0..1 "how much night" — drives intensities during a blend.
  const nightness = blended ? THREE.MathUtils.clamp((mix - 0.7) / 0.3, 0, 1) : presetNight ? 1 : 0;
  const isNight = blended ? mix >= 0.85 : presetNight;
  const isSunset = blended ? mix > 0.55 && mix < 0.85 : presetSunset;
  const isEvening = blended ? mix > 0.25 && mix <= 0.55 : presetEvening;

  const pick = (stops: string[], dayC: string, eveC: string, sunsetC: string, nightC: string) =>
    blended ? mixColor(stops, mix) : presetNight ? nightC : presetSunset ? sunsetC : presetEvening ? eveC : dayC;

  const sunColor = pick(PALETTE.sun, "#fff5e4", "#ffbe78", "#ff7e3b", "#7b93c4");
  const bgColor = pick(PALETTE.bg, "#9ec8eb", "#597aa1", "#c26c48", "#0b1120");
  const fogColor = pick(PALETTE.fog, "#c7dff2", "#7e95ad", "#d98d68", "#0f172a");
  const hemiSky = pick(PALETTE.hemiSky, "#cfe8ff", "#cfe8ff", "#ffb07c", "#33476b");
  const hemiGround = pick(PALETTE.hemiGround, "#516143", "#516143", "#516143", "#151a24");
  const zenithColor = pick(PALETTE.zenith, "#cce5ff", "#cce5ff", "#ff9e66", "#4f6d9e");
  const horizonColor = pick(PALETTE.horizon, "#fff0d8", "#fff0d8", "#ff8c4c", "#1e293b");
  const skyTop = pick(PALETTE.skyTop, "#4f8fd0", "#3d5f8f", "#5b5486", "#03060d");
  const useDome = blended || presetNight;
  const sunDirForDome = useMemo<[number, number, number]>(() => {
    const len = Math.hypot(...skySunPosition) || 1;
    return [skySunPosition[0] / len, skySunPosition[1] / len, skySunPosition[2] / len];
  }, [skySunPosition]);
  // Sun glow on the dome peaks around sunset and is gone by full night.
  const sunGlow = blended
    ? THREE.MathUtils.clamp(1 - Math.abs(mix - 0.6) / 0.3, 0, 1)
    : 0;
  const turbidity = blended ? mixNumber(PALETTE.turbidity, mix) : isSunset ? 4.5 : isEvening ? 3.8 : 2.2;
  const rayleigh = blended ? mixNumber(PALETTE.rayleigh, mix) : isSunset ? 2.4 : isEvening ? 1.4 : 0.7;
  const lerpN = (dayV: number, nightV: number) => dayV + (nightV - dayV) * nightness;

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, 48, 145]} />

      {/* Realistic Procedural Sky or Night Starfield.
          During a day-to-night blend the sky is a smoothly changing colour instead
          (the procedural sky can't fade, so it would jump to night in one frame). */}
      {useDome && (
        <GradientSkyDome
          top={skyTop}
          horizon={fogColor}
          sun={sunColor}
          sunDir={sunDirForDome}
          sunGlow={sunGlow}
        />
      )}
      {isNight ? (
        <Stars radius={90} depth={45} count={1800} factor={3.2} fade speed={0.4} />
      ) : useDome ? null : (
        <Sky
          distance={450000}
          sunPosition={skySunPosition}
          inclination={0}
          azimuth={0.25}
          turbidity={turbidity}
          rayleigh={rayleigh}
          mieCoefficient={isSunset ? 0.0025 : 0.003}
          mieDirectionalG={isSunset ? 0.72 : 0.8}
        />
      )}

      {/* Procedural Offline HDRI Reflections via Multi-Tone Lightformers */}
      <Environment resolution={256} frames={1}>
        {/* Zenith soft blue sky dome */}
        <Lightformer
          form="ring"
          intensity={lerpN(1.9, 0.35)}
          position={[0, 16, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={28}
          color={zenithColor}
        />
        {/* Bright solar specular disc */}
        <Lightformer
          form="circle"
          intensity={lerpN(4.2, 0.4)}
          position={sunPosition}
          scale={6}
          color={sunColor}
        />
        {/* Warm horizon glow band */}
        <Lightformer
          form="rect"
          intensity={lerpN(1.35, 0.25)}
          position={[0, 3, -24]}
          rotation={[0, 0, 0]}
          scale={[44, 7, 1]}
          color={horizonColor}
        />
        <Lightformer
          form="rect"
          intensity={lerpN(1.25, 0.25)}
          position={[18, 6, 16]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[18, 8, 1]}
          color={sunColor}
        />
        {/* Natural ground bounce */}
        <Lightformer
          form="rect"
          intensity={0.5}
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[45, 45, 1]}
          color="#4b5e40"
        />
      </Environment>

      {/* Hemisphere Bounce + Ambient */}
      <hemisphereLight
        args={[
          hemiSky,
          hemiGround,
          lighting.ambientIntensity * 1.15,
        ]}
      />
      <ambientLight intensity={lighting.ambientIntensity * 0.4} />

      {/* Cool Sky Fill Light (lifts harsh dark shadows cleanly) */}
      <directionalLight
        position={[-sunPosition[0] * 0.75, Math.max(12, sunPosition[1] * 0.8), -sunPosition[2] * 0.75]}
        intensity={lerpN(0.42, 0.22)}
        color={nightness > 0.5 ? "#5a72a3" : "#bfdfff"}
      />

      {/* Primary Directional Sun / Moon Shadow Light */}
      <primitive object={sunTarget} position={fit.center} />
      <directionalLight
        position={fit.position}
        target={sunTarget}
        intensity={lighting.sunIntensity}
        color={sunColor}
        castShadow={quality !== "low"}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-fit.radius}
        shadow-camera-right={fit.radius}
        shadow-camera-top={fit.radius}
        shadow-camera-bottom={-fit.radius}
        shadow-camera-near={0.5}
        shadow-camera-far={fit.far}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-radius={3}
      />

      {/* Soft Architectural Contact Shadows on High / Ultra */}
      {(quality === "high" || quality === "ultra") && (
        <ContactShadows
          position={[0, -0.004, 0]}
          opacity={isNight ? 0.25 : 0.42}
          scale={42}
          blur={1.8}
          far={12}
          resolution={quality === "ultra" ? 512 : 256}
        />
      )}
    </>
  );
};
