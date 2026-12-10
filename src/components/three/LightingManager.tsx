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
      ? 2048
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
    ? "#ff8c42"
    : isEvening
    ? "#ffbe76"
    : "#fff9ed";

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
          turbidity={isSunset ? 9.5 : isEvening ? 5.5 : 2.6}
          rayleigh={isSunset ? 3.2 : isEvening ? 1.8 : 0.75}
          mieCoefficient={isSunset ? 0.01 : 0.004}
          mieDirectionalG={0.82}
        />
      )}

      {/* Procedural Offline HDRI Reflections via Lightformers */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={isNight ? 0.35 : 1.6}
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={24}
          color={isNight ? "#4f6d9e" : isSunset ? "#ffaa6e" : "#e3f1ff"}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.25 : 1.1}
          position={[18, 8, 14]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[14, 8, 1]}
          color={sunColor}
        />
        <Lightformer
          form="rect"
          intensity={0.45}
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[40, 40, 1]}
          color="#5f7350"
        />
      </Environment>

      {/* Hemisphere Bounce + Ambient */}
      <hemisphereLight
        args={[
          isNight ? "#33476b" : isSunset ? "#ffb07c" : "#cfe8ff",
          isNight ? "#151a24" : "#5e6b4d",
          lighting.ambientIntensity * 1.15,
        ]}
      />
      <ambientLight intensity={lighting.ambientIntensity * 0.45} />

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
