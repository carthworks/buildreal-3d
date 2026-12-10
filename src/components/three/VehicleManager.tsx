"use client";

import React from "react";
import * as THREE from "three";
import { VehicleItem, VehicleType } from "@/types/building";

interface VehicleMeshProps {
  vehicle: VehicleItem;
  isSelected: boolean;
  lightsOn: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}

const VEHICLE_SPECS: Record<
  VehicleType,
  {
    length: number;
    width: number;
    bodyH: number;
    cabinH: number;
    cabinLen: number;
    cabinZ: number;
    groundClearance: number;
    wheelRadius: number;
  }
> = {
  hatchback: {
    length: 3.85,
    width: 1.72,
    bodyH: 0.56,
    cabinH: 0.54,
    cabinLen: 2.15,
    cabinZ: -0.35,
    groundClearance: 0.24,
    wheelRadius: 0.31,
  },
  sedan: {
    length: 4.55,
    width: 1.82,
    bodyH: 0.54,
    cabinH: 0.5,
    cabinLen: 2.15,
    cabinZ: -0.1,
    groundClearance: 0.22,
    wheelRadius: 0.33,
  },
  suv: {
    length: 4.65,
    width: 1.92,
    bodyH: 0.68,
    cabinH: 0.62,
    cabinLen: 2.65,
    cabinZ: -0.25,
    groundClearance: 0.32,
    wheelRadius: 0.38,
  },
  luxury: {
    length: 4.82,
    width: 1.94,
    bodyH: 0.48,
    cabinH: 0.44,
    cabinLen: 2.05,
    cabinZ: -0.18,
    groundClearance: 0.18,
    wheelRadius: 0.34,
  },
};

export const VehicleMesh: React.FC<VehicleMeshProps> = ({
  vehicle,
  isSelected,
  lightsOn,
  onSelect,
  clippingPlanes = [],
}) => {
  const spec = VEHICLE_SPECS[vehicle.type];
  const paintColor = isSelected ? "#f59e0b" : vehicle.color;
  const wheelOffsetX = spec.width / 2 - 0.08;
  const wheelOffsetZ = spec.length * 0.31;
  const bodyCenterY = spec.groundClearance + spec.bodyH / 2;
  const cabinCenterY = spec.groundClearance + spec.bodyH + spec.cabinH / 2 - 0.04;

  return (
    <group
      position={vehicle.position}
      rotation={[0, vehicle.rotation, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Lower Sculpted Chassis */}
      <mesh position={[0, bodyCenterY, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.width, spec.bodyH, spec.length]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.5}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.08}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Dark lower bumper skirt */}
      <mesh position={[0, spec.groundClearance + 0.06, 0]} castShadow>
        <boxGeometry args={[spec.width + 0.02, 0.14, spec.length + 0.04]} />
        <meshStandardMaterial color="#1d2026" roughness={0.65} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Upper Greenhouse Cabin */}
      <mesh position={[0, cabinCenterY, spec.cabinZ]} castShadow receiveShadow>
        <boxGeometry args={[spec.width * 0.84, spec.cabinH, spec.cabinLen]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.45}
          roughness={0.18}
          clearcoat={1}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Tinted Windshield, Rear & Side Windows */}
      <mesh position={[0, cabinCenterY + 0.02, spec.cabinZ]} castShadow>
        <boxGeometry args={[spec.width * 0.855, spec.cabinH * 0.72, spec.cabinLen * 0.88]} />
        <meshPhysicalMaterial
          color="#16212e"
          roughness={0.06}
          metalness={0.35}
          clearcoat={1}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh position={[0, cabinCenterY + 0.01, spec.cabinZ + spec.cabinLen / 2 + 0.02]} rotation={[-0.45, 0, 0]}>
        <boxGeometry args={[spec.width * 0.8, spec.cabinH * 0.85, 0.06]} />
        <meshPhysicalMaterial
          color="#182534"
          roughness={0.06}
          metalness={0.35}
          clearcoat={1}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Front Radiator Grille */}
      <mesh position={[0, bodyCenterY - 0.06, spec.length / 2 + 0.015]}>
        <boxGeometry args={[spec.width * 0.56, spec.bodyH * 0.42, 0.04]} />
        <meshStandardMaterial color="#181a1e" metalness={0.7} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Front LED Headlights */}
      {[-1, 1].map((side) => (
        <mesh
          key={`hl_${side}`}
          position={[side * (spec.width * 0.36), bodyCenterY + 0.08, spec.length / 2 + 0.012]}
        >
          <boxGeometry args={[0.32, 0.11, 0.04]} />
          <meshStandardMaterial
            color="#f8fbff"
            emissive="#fff6dc"
            emissiveIntensity={lightsOn ? 2.8 : 0.35}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Rear Full-Width LED Tail Light Bar */}
      <mesh position={[0, bodyCenterY + 0.1, -spec.length / 2 - 0.012]}>
        <boxGeometry args={[spec.width * 0.86, 0.1, 0.035]} />
        <meshStandardMaterial
          color="#b91c1c"
          emissive="#ef4444"
          emissiveIntensity={lightsOn ? 2.2 : 0.4}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Side Mirrors */}
      {[-1, 1].map((side) => (
        <mesh
          key={`mir_${side}`}
          position={[side * (spec.width / 2 + 0.08), bodyCenterY + spec.bodyH / 2 + 0.06, spec.cabinZ + spec.cabinLen * 0.34]}
          castShadow
        >
          <boxGeometry args={[0.16, 0.09, 0.11]} />
          <meshStandardMaterial color={paintColor} roughness={0.22} metalness={0.4} clippingPlanes={clippingPlanes} />
        </mesh>
      ))}

      {/* 4 Wheels with Rubber Tires & Metallic Alloy Rims */}
      {[
        [-wheelOffsetX, wheelOffsetZ],
        [wheelOffsetX, wheelOffsetZ],
        [-wheelOffsetX, -wheelOffsetZ],
        [wheelOffsetX, -wheelOffsetZ],
      ].map(([wx, wz], idx) => (
        <group key={idx} position={[wx, spec.wheelRadius, wz]} rotation={[0, 0, Math.PI / 2]}>
          {/* Rubber Tire */}
          <mesh castShadow>
            <cylinderGeometry args={[spec.wheelRadius, spec.wheelRadius, 0.24, 24]} />
            <meshStandardMaterial color="#18191d" roughness={0.86} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Alloy Rim */}
          <mesh>
            <cylinderGeometry args={[spec.wheelRadius * 0.62, spec.wheelRadius * 0.62, 0.255, 16]} />
            <meshStandardMaterial color="#cfd5dd" metalness={0.88} roughness={0.22} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Center Hub */}
          <mesh>
            <cylinderGeometry args={[spec.wheelRadius * 0.2, spec.wheelRadius * 0.2, 0.27, 12]} />
            <meshStandardMaterial color="#272b33" metalness={0.8} roughness={0.3} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}

      {isSelected && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[spec.length * 0.56, spec.length * 0.6, 36]} />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
};
