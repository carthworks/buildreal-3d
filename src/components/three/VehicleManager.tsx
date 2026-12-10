"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VehicleItem, VehicleType } from "@/types/building";

interface VehicleMeshProps {
  vehicle: VehicleItem;
  isSelected: boolean;
  lightsOn: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}

interface VehicleSpec {
  length: number;
  width: number;
  groundClearance: number;
  wheelRadius: number;
  beltY: number;
  roofY: number;
  profile: [number, number][];
  glassProfile: [number, number][];
  hasRoofRails?: boolean;
}

const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  hatchback: {
    length: 3.9,
    width: 1.74,
    groundClearance: 0.22,
    wheelRadius: 0.31,
    beltY: 0.82,
    roofY: 1.44,
    profile: [
      [-1.92, 0.26],
      [-1.95, 0.72],
      [-1.72, 1.32],
      [-0.85, 1.44],
      [0.35, 1.42],
      [1.08, 0.94],
      [1.82, 0.78],
      [1.95, 0.48],
      [1.88, 0.24],
    ],
    glassProfile: [
      [-1.58, 0.88],
      [-1.46, 1.28],
      [-0.78, 1.38],
      [0.28, 1.36],
      [0.92, 0.92],
    ],
  },
  sedan: {
    length: 4.6,
    width: 1.82,
    groundClearance: 0.2,
    wheelRadius: 0.33,
    beltY: 0.82,
    roofY: 1.38,
    profile: [
      [-2.24, 0.24],
      [-2.28, 0.78],
      [-1.68, 0.88],
      [-1.12, 1.36],
      [0.24, 1.38],
      [1.08, 0.9],
      [2.12, 0.74],
      [2.28, 0.44],
      [2.2, 0.22],
    ],
    glassProfile: [
      [-1.44, 0.88],
      [-1.02, 1.3],
      [0.2, 1.32],
      [0.92, 0.88],
    ],
  },
  suv: {
    length: 4.72,
    width: 1.92,
    groundClearance: 0.3,
    wheelRadius: 0.38,
    beltY: 0.96,
    roofY: 1.62,
    hasRoofRails: true,
    profile: [
      [-2.32, 0.34],
      [-2.35, 0.78],
      [-2.24, 1.04],
      [-2.02, 1.52],
      [-1.72, 1.61],
      [-0.85, 1.63],
      [0.45, 1.61],
      [1.18, 1.04],
      [2.12, 0.92],
      [2.32, 0.74],
      [2.34, 0.44],
      [2.22, 0.32],
    ],
    glassProfile: [
      [-1.9, 1.05],
      [-1.74, 1.48],
      [-0.82, 1.54],
      [0.38, 1.53],
      [1.04, 1.05],
    ],
  },
  luxury: {
    length: 4.86,
    width: 1.94,
    groundClearance: 0.16,
    wheelRadius: 0.34,
    beltY: 0.76,
    roofY: 1.28,
    profile: [
      [-2.38, 0.2],
      [-2.42, 0.72],
      [-1.78, 0.84],
      [-1.08, 1.26],
      [0.14, 1.28],
      [1.02, 0.82],
      [2.26, 0.64],
      [2.42, 0.36],
      [2.32, 0.18],
    ],
    glassProfile: [
      [-1.5, 0.82],
      [-0.98, 1.2],
      [0.12, 1.22],
      [0.88, 0.82],
    ],
  },
};

function buildExtrudedShape(
  pts: [number, number][],
  depth: number,
  bevelThickness = 0.06,
  bevelSize = 0.05
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  // Center extrusion along local Z so rotating Y by -PI/2 centers vehicle on X
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export const VehicleMesh: React.FC<VehicleMeshProps> = ({
  vehicle,
  isSelected,
  lightsOn,
  onSelect,
  clippingPlanes = [],
}) => {
  const spec = VEHICLE_SPECS[vehicle.type];
  const paintColor = isSelected ? "#f59e0b" : vehicle.color;

  const { bodyGeo, glassGeo } = useMemo(() => {
    const bGeo = buildExtrudedShape(spec.profile, spec.width - 0.14, 0.07, 0.055);
    const gGeo = buildExtrudedShape(
      spec.glassProfile,
      spec.width - 0.09,
      0.015,
      0.015
    );
    return { bodyGeo: bGeo, glassGeo: gGeo };
  }, [spec]);

  const wheelOffsetX = spec.width / 2 - 0.06;
  const wheelOffsetZ = spec.length * 0.31;

  return (
    <group
      position={vehicle.position}
      rotation={[0, vehicle.rotation, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Smooth Aerodynamic Sculpted Chassis & Cabin */}
      <mesh
        geometry={bodyGeo}
        rotation={[0, -Math.PI / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.55}
          roughness={0.16}
          clearcoat={1}
          clearcoatRoughness={0.06}
          envMapIntensity={1.65}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Dark Tinted Wraparound Glass Greenhouse */}
      <mesh geometry={glassGeo} rotation={[0, -Math.PI / 2, 0]}>
        <meshPhysicalMaterial
          color="#131f2b"
          roughness={0.04}
          metalness={0.35}
          clearcoat={1}
          envMapIntensity={2.0}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* Matte Black Lower Rocker Sill & Diffuser Skirt */}
      <mesh position={[0, spec.groundClearance + 0.04, 0]} castShadow>
        <boxGeometry args={[spec.width - 0.04, 0.11, spec.length * 0.94]} />
        <meshStandardMaterial color="#181a1f" roughness={0.65} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Optional Sleek SUV Roof Rails */}
      {spec.hasRoofRails &&
        [-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * (spec.width * 0.32), spec.roofY + 0.07, -0.35]}
            castShadow
          >
            <boxGeometry args={[0.045, 0.045, 2.1]} />
            <meshStandardMaterial color="#cfd5dd" metalness={0.85} roughness={0.24} clippingPlanes={clippingPlanes} />
          </mesh>
        ))}

      {/* Metallic Multi-Slat Front Radiator Grille */}
      <mesh position={[0, spec.groundClearance + 0.26, spec.length / 2 + 0.025]}>
        <boxGeometry args={[spec.width * 0.56, 0.24, 0.04]} />
        <meshStandardMaterial color="#17191e" metalness={0.75} roughness={0.32} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[0, spec.groundClearance + 0.3, spec.length / 2 + 0.042]}>
        <boxGeometry args={[spec.width * 0.52, 0.025, 0.02]} />
        <meshStandardMaterial color="#d4d8df" metalness={0.92} roughness={0.18} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Sleek LED DRL Headlights */}
      {[-1, 1].map((side) => (
        <mesh
          key={`hl_${side}`}
          position={[side * (spec.width * 0.36), spec.beltY - 0.16, spec.length / 2 - 0.04]}
          rotation={[0, side * 0.12, 0]}
        >
          <boxGeometry args={[0.34, 0.09, 0.08]} />
          <meshStandardMaterial
            color="#f8fbff"
            emissive="#fff6dc"
            emissiveIntensity={lightsOn ? 3.2 : 0.45}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Rear Full-Width LED Tail Light Bar & Twin Chrome Exhausts */}
      <mesh position={[0, spec.beltY - 0.06, -spec.length / 2 + 0.02]}>
        <boxGeometry args={[spec.width * 0.84, 0.08, 0.05]} />
        <meshStandardMaterial
          color="#991b1b"
          emissive="#ef4444"
          emissiveIntensity={lightsOn ? 2.4 : 0.45}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      {[-0.45, 0.45].map((ex, i) => (
        <mesh
          key={`ex_${i}`}
          position={[ex, spec.groundClearance + 0.05, -spec.length / 2 + 0.02]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.04, 0.04, 0.08, 12]} />
          <meshStandardMaterial color="#d4d8df" metalness={0.92} roughness={0.18} clippingPlanes={clippingPlanes} />
        </mesh>
      ))}

      {/* Aerodynamic Wing Mirrors */}
      {[-1, 1].map((side) => (
        <mesh
          key={`mir_${side}`}
          position={[side * (spec.width / 2 + 0.05), spec.beltY + 0.05, 0.56]}
          castShadow
        >
          <boxGeometry args={[0.16, 0.085, 0.12]} />
          <meshPhysicalMaterial
            color={paintColor}
            roughness={0.18}
            metalness={0.45}
            clearcoat={1}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* 4 Detailed 5-Spoke Alloy Wheels with Brake Discs & Rubber Tires */}
      {[
        [-wheelOffsetX, wheelOffsetZ],
        [wheelOffsetX, wheelOffsetZ],
        [-wheelOffsetX, -wheelOffsetZ],
        [wheelOffsetX, -wheelOffsetZ],
      ].map(([wx, wz], idx) => (
        <group key={idx} position={[wx, spec.wheelRadius, wz]} rotation={[0, 0, Math.PI / 2]}>
          {/* Rubber Tire */}
          <mesh castShadow>
            <cylinderGeometry args={[spec.wheelRadius, spec.wheelRadius, 0.25, 28]} />
            <meshStandardMaterial color="#18191d" roughness={0.88} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Dark Brake Rotor Backing */}
          <mesh>
            <cylinderGeometry args={[spec.wheelRadius * 0.64, spec.wheelRadius * 0.64, 0.255, 20]} />
            <meshStandardMaterial color="#2c3038" metalness={0.75} roughness={0.35} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Metallic Outer Rim Barrel */}
          <mesh>
            <torusGeometry args={[spec.wheelRadius * 0.62, 0.024, 8, 24]} />
            <meshStandardMaterial color="#dbe0e8" metalness={0.92} roughness={0.18} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* 5 Alloy Spokes */}
          {[0, 1, 2, 3, 4].map((sp) => {
            const ang = (sp * Math.PI * 2) / 5;
            return (
              <mesh
                key={sp}
                position={[
                  Math.cos(ang) * spec.wheelRadius * 0.3,
                  0,
                  Math.sin(ang) * spec.wheelRadius * 0.3,
                ]}
                rotation={[0, -ang, 0]}
              >
                <boxGeometry args={[spec.wheelRadius * 0.56, 0.265, 0.038]} />
                <meshStandardMaterial color="#cfd5dd" metalness={0.9} roughness={0.2} clippingPlanes={clippingPlanes} />
              </mesh>
            );
          })}
          {/* Center Cap */}
          <mesh>
            <cylinderGeometry args={[spec.wheelRadius * 0.16, spec.wheelRadius * 0.16, 0.275, 14]} />
            <meshStandardMaterial color="#1f232a" metalness={0.8} roughness={0.28} clippingPlanes={clippingPlanes} />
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
