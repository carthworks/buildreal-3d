"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { ContactShadows, Environment, Lightformer, Sky, Stars } from "@react-three/drei";
import { LightingConfig, RenderQuality } from "@/types/building";

interface LightingManagerProps {
  lighting: LightingConfig;
  quality: RenderQuality;
}

export const LightingManager: React.FC<LightingManagerProps> = ({
  lighting,
  quality,
}) => {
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

  const shadowMapSize =
    quality === "ultra"
      ? 4096
      : quality === "high"
      ? 2048
      : quality === "medium"
      ? 1024
      : 512;

  const isNight = lighting.preset === "night";
  const isSunset = lighting.preset === "sunset";
  const isEvening = lighting.preset === "evening";

  const sunColor = isNight
    ? "#7b93c4"
    : isSunset
    ? "#ff7e3b"
    : isEvening
    ? "#ffbe78"
    : "#fff5e4";

  const bgColor = isNight
    ? "#0b1120"
    : isSunset
    ? "#c26c48"
    : isEvening
    ? "#597aa1"
    : "#9ec8eb";

  const fogColor = isNight
    ? "#0f172a"
    : isSunset
    ? "#d98d68"
    : isEvening
    ? "#7e95ad"
    : "#c7dff2";

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, 48, 145]} />

      {/* Realistic Procedural Sky or Night Starfield */}
      {isNight ? (
        <Stars radius={90} depth={45} count={1800} factor={3.2} fade speed={0.4} />
      ) : (
        <Sky
          distance={450000}
          sunPosition={sunPosition}
          inclination={0}
          azimuth={0.25}
          turbidity={isSunset ? 4.5 : isEvening ? 3.8 : 2.2}
          rayleigh={isSunset ? 2.4 : isEvening ? 1.4 : 0.7}
          mieCoefficient={isSunset ? 0.0025 : 0.003}
          mieDirectionalG={isSunset ? 0.72 : 0.8}
        />
      )}

      {/* Procedural Offline HDRI Reflections via Multi-Tone Lightformers */}
      <Environment resolution={256} frames={1}>
        {/* Zenith soft blue sky dome */}
        <Lightformer
          form="ring"
          intensity={isNight ? 0.35 : 1.9}
          position={[0, 16, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={28}
          color={isNight ? "#4f6d9e" : isSunset ? "#ff9e66" : "#cce5ff"}
        />
        {/* Bright solar specular disc */}
        <Lightformer
          form="circle"
          intensity={isNight ? 0.4 : 4.2}
          position={sunPosition}
          scale={6}
          color={sunColor}
        />
        {/* Warm horizon glow band */}
        <Lightformer
          form="rect"
          intensity={isNight ? 0.25 : 1.35}
          position={[0, 3, -24]}
          rotation={[0, 0, 0]}
          scale={[44, 7, 1]}
          color={isNight ? "#1e293b" : isSunset ? "#ff8c4c" : "#fff0d8"}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.25 : 1.25}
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
          isNight ? "#33476b" : isSunset ? "#ffb07c" : "#cfe8ff",
          isNight ? "#151a24" : "#516143",
          lighting.ambientIntensity * 1.15,
        ]}
      />
      <ambientLight intensity={lighting.ambientIntensity * 0.4} />

      {/* Cool Sky Fill Light (lifts harsh dark shadows cleanly) */}
      <directionalLight
        position={[-sunPosition[0] * 0.75, Math.max(12, sunPosition[1] * 0.8), -sunPosition[2] * 0.75]}
        intensity={isNight ? 0.22 : 0.42}
        color={isNight ? "#5a72a3" : "#bfdfff"}
      />

      {/* Primary Directional Sun / Moon Shadow Light */}
      <directionalLight
        position={sunPosition}
        intensity={lighting.sunIntensity}
        color={sunColor}
        castShadow={quality !== "low"}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={105}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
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
