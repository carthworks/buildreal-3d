"use client";

import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { FurnitureItem } from "@/types/building";
import { FURNITURE_FOOTPRINTS } from "@/lib/furnitureCollision";

interface FurnitureMeshProps {
  item: FurnitureItem;
  isSelected: boolean;
  isColliding?: boolean;
  interiorLightsOn: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}

const CeilingFanModel: React.FC<{
  color: string;
  secondary: string;
  clippingPlanes: THREE.Plane[];
}> = ({ color, secondary, clippingPlanes }) => {
  const bladesRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (bladesRef.current) {
      bladesRef.current.rotation.y += delta * 2.2;
    }
  });

  return (
    <group>
      {/* Ceiling canopy & downrod */}
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 16]} />
        <meshStandardMaterial color={secondary} metalness={0.6} roughness={0.3} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.28, 12]} />
        <meshStandardMaterial color={secondary} metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} />
      </mesh>
      <group ref={bladesRef} position={[0, -0.32, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.07, 18]} />
          <meshStandardMaterial color={secondary} metalness={0.5} roughness={0.35} clippingPlanes={clippingPlanes} />
        </mesh>
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.34, 0, 0]} rotation={[0.14, 0, 0]} castShadow>
              <boxGeometry args={[0.56, 0.014, 0.12]} />
              <meshStandardMaterial color={color} roughness={0.45} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

export const FurnitureMesh: React.FC<FurnitureMeshProps> = ({
  item,
  isSelected,
  isColliding = false,
  interiorLightsOn,
  onSelect,
  clippingPlanes = [],
}) => {
  const primary = isSelected ? "#f59e0b" : item.color;
  const secondary = item.secondaryColor ?? "#4a3b2c";
  const fp = FURNITURE_FOOTPRINTS[item.type] ?? {
    width: 0.8,
    depth: 0.8,
    height: 0.8,
    priority: 50,
  };

  const renderAsset = () => {
    switch (item.type) {
      case "sofa":
        return (
          <group>
            {/* Base walnut plinth & legs */}
            <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.35, 0.14, 0.92]} />
              <meshStandardMaterial color={secondary} roughness={0.55} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Chaise extension on right */}
            <mesh position={[0.78, 0.14, 0.68]} castShadow receiveShadow>
              <boxGeometry args={[0.79, 0.14, 0.84]} />
              <meshStandardMaterial color={secondary} roughness={0.55} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 3 Plush seat cushions */}
            {[-0.72, 0, 0.72].map((x, idx) => (
              <mesh key={idx} position={[x, 0.32, 0.05]} castShadow receiveShadow>
                <boxGeometry args={[0.7, 0.22, 0.8]} />
                <meshStandardMaterial color={primary} roughness={0.9} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* Chaise cushion */}
            <mesh position={[0.78, 0.32, 0.74]} castShadow receiveShadow>
              <boxGeometry args={[0.74, 0.22, 0.72]} />
              <meshStandardMaterial color={primary} roughness={0.9} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Backrest frame & cushions */}
            <mesh position={[0, 0.56, -0.36]} castShadow receiveShadow>
              <boxGeometry args={[2.35, 0.54, 0.2]} />
              <meshStandardMaterial color={primary} roughness={0.9} clippingPlanes={clippingPlanes} />
            </mesh>
            {[-0.7, 0, 0.7].map((x, idx) => (
              <mesh key={`b_${idx}`} position={[x, 0.58, -0.22]} rotation={[-0.14, 0, 0]} castShadow>
                <boxGeometry args={[0.66, 0.38, 0.14]} />
                <meshStandardMaterial color={primary} roughness={0.92} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* Armrests */}
            {[-1.12, 1.12].map((x) => (
              <mesh key={x} position={[x, 0.44, 0.02]} castShadow>
                <boxGeometry args={[0.16, 0.42, 0.92]} />
                <meshStandardMaterial color={primary} roughness={0.9} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* Accent throw pillows */}
            <mesh position={[-0.92, 0.56, -0.1]} rotation={[0, 0.3, -0.2]} castShadow>
              <boxGeometry args={[0.28, 0.28, 0.1]} />
              <meshStandardMaterial color="#b46b48" roughness={0.92} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0.92, 0.56, -0.1]} rotation={[0, -0.35, 0.18]} castShadow>
              <boxGeometry args={[0.28, 0.28, 0.1]} />
              <meshStandardMaterial color="#516878" roughness={0.92} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "coffee_table":
        return (
          <group>
            {/* Tabletop */}
            <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.15, 0.055, 0.68]} />
              <meshStandardMaterial color={primary} roughness={0.35} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Lower magazine shelf */}
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <boxGeometry args={[0.98, 0.03, 0.54]} />
              <meshStandardMaterial color={primary} roughness={0.42} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 4 Slim black steel legs */}
            {[
              [-0.5, -0.28],
              [0.5, -0.28],
              [-0.5, 0.28],
              [0.5, 0.28],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.19, lz]} castShadow>
                <cylinderGeometry args={[0.018, 0.015, 0.38, 10]} />
                <meshStandardMaterial color={secondary} metalness={0.75} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* Decor book & ceramic vase */}
            <mesh position={[-0.22, 0.425, 0.05]} rotation={[0, 0.18, 0]}>
              <boxGeometry args={[0.24, 0.035, 0.18]} />
              <meshStandardMaterial color="#e6dfd4" roughness={0.7} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0.26, 0.48, -0.05]} castShadow>
              <cylinderGeometry args={[0.05, 0.075, 0.15, 16]} />
              <meshStandardMaterial color="#d9c8b4" roughness={0.3} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "tv_unit":
        return (
          <group>
            {/* Low floating credenza */}
            <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.1, 0.42, 0.42]} />
              <meshStandardMaterial color={primary} roughness={0.48} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Fluted cabinet divider lines */}
            {[-0.65, 0, 0.65].map((x, i) => (
              <mesh key={i} position={[x, 0.32, 0.215]}>
                <boxGeometry args={[0.018, 0.36, 0.01]} />
                <meshStandardMaterial color="#241c16" roughness={0.7} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* 65-inch OLED TV */}
            <mesh position={[0, 1.15, -0.08]} castShadow>
              <boxGeometry args={[1.48, 0.86, 0.04]} />
              <meshStandardMaterial color="#181a1f" metalness={0.5} roughness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 1.15, -0.056]}>
              <boxGeometry args={[1.42, 0.8, 0.01]} />
              <meshStandardMaterial
                color="#0d131c"
                roughness={0.08}
                metalness={0.45}
                emissive="#1a2c44"
                emissiveIntensity={interiorLightsOn ? 0.35 : 0.05}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* Soundbar */}
            <mesh position={[0, 0.56, 0.06]} castShadow>
              <boxGeometry args={[0.92, 0.055, 0.08]} />
              <meshStandardMaterial color="#25282e" roughness={0.4} metalness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "wall_panel":
        return (
          <group position={[0, 1.45, 0]}>
            <mesh>
              <boxGeometry args={[2.2, 2.6, 0.025]} />
              <meshStandardMaterial color="#222428" roughness={0.9} clippingPlanes={clippingPlanes} />
            </mesh>
            {Array.from({ length: 15 }).map((_, i) => (
              <mesh key={i} position={[-1.02 + i * 0.145, 0, 0.025]} castShadow>
                <boxGeometry args={[0.07, 2.55, 0.032]} />
                <meshStandardMaterial color={primary} roughness={0.52} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
          </group>
        );

      case "indoor_plant":
        return (
          <group>
            {/* Ceramic pot */}
            <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.2, 0.15, 0.42, 18]} />
              <meshStandardMaterial color={secondary} roughness={0.55} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Soil */}
            <mesh position={[0, 0.41, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.02, 16]} />
              <meshStandardMaterial color="#3c2b1e" roughness={0.95} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Trunk & foliage clusters */}
            <mesh position={[0, 0.72, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.032, 0.65, 8]} />
              <meshStandardMaterial color="#5a412d" roughness={0.88} clippingPlanes={clippingPlanes} />
            </mesh>
            {[
              [0, 1.12, 0, 0.28],
              [0.16, 0.96, 0.12, 0.2],
              [-0.17, 1.0, 0.08, 0.21],
              [0.08, 0.92, -0.16, 0.2],
              [-0.12, 1.18, -0.1, 0.19],
            ].map(([x, y, z, r], i) => (
              <mesh key={i} position={[x, y, z]} castShadow>
                <dodecahedronGeometry args={[r, 1]} />
                <meshStandardMaterial color={primary} roughness={0.78} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
          </group>
        );

      case "bed":
        return (
          <group>
            {/* Platform oak bed frame */}
            <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.95, 0.24, 2.18]} />
              <meshStandardMaterial color="#6e4e35" roughness={0.55} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Tufted upholstered headboard */}
            <mesh position={[0, 0.74, -1.04]} castShadow receiveShadow>
              <boxGeometry args={[2.06, 1.12, 0.14]} />
              <meshStandardMaterial color={secondary} roughness={0.88} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Plush Mattress */}
            <mesh position={[0, 0.42, 0.02]} castShadow receiveShadow>
              <boxGeometry args={[1.82, 0.26, 2.02]} />
              <meshStandardMaterial color="#f5f3ee" roughness={0.92} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Folded Duvet Cover */}
            <mesh position={[0, 0.45, 0.3]} castShadow receiveShadow>
              <boxGeometry args={[1.86, 0.25, 1.42]} />
              <meshStandardMaterial color={primary} roughness={0.9} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Accent Bed Runner */}
            <mesh position={[0, 0.58, 0.75]} castShadow>
              <boxGeometry args={[1.88, 0.03, 0.46]} />
              <meshStandardMaterial color={secondary} roughness={0.85} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 4 Layered Pillows */}
            {[-0.44, 0.44].map((px, i) => (
              <group key={i}>
                <mesh position={[px, 0.62, -0.78]} rotation={[0.25, 0, 0]} castShadow>
                  <boxGeometry args={[0.68, 0.16, 0.42]} />
                  <meshStandardMaterial color="#fbfaf7" roughness={0.94} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[px, 0.62, -0.52]} rotation={[0.45, 0, 0]} castShadow>
                  <boxGeometry args={[0.52, 0.14, 0.34]} />
                  <meshStandardMaterial color={secondary} roughness={0.9} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            ))}
          </group>
        );

      case "side_table":
        return (
          <group>
            <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.48, 0.42, 0.42]} />
              <meshStandardMaterial color={primary} roughness={0.5} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Bedside Table Lamp */}
            <mesh position={[0, 0.57, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.07, 0.16, 14]} />
              <meshStandardMaterial color="#c9a86a" metalness={0.75} roughness={0.28} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.73, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.13, 0.18, 16]} />
              <meshStandardMaterial
                color={secondary}
                emissive="#ffd28a"
                emissiveIntensity={interiorLightsOn ? 1.15 : 0.05}
                roughness={0.8}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          </group>
        );

      case "wardrobe":
        return (
          <group>
            <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.9, 2.36, 0.6]} />
              <meshStandardMaterial color={primary} roughness={0.45} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 3 Cabinet door gaps & brass vertical handles */}
            {[-0.62, 0, 0.62].map((x, i) => (
              <group key={i} position={[x, 1.18, 0.305]}>
                <mesh position={[0.26, 0, 0.015]}>
                  <boxGeometry args={[0.02, 0.52, 0.02]} />
                  <meshStandardMaterial color={secondary} metalness={0.75} roughness={0.3} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            ))}
          </group>
        );

      case "dressing_table":
        return (
          <group>
            <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.15, 0.14, 0.48]} />
              <meshStandardMaterial color={primary} roughness={0.48} clippingPlanes={clippingPlanes} />
            </mesh>
            {[-0.5, 0.5].map((x) => (
              <mesh key={x} position={[x, 0.36, 0]} castShadow>
                <boxGeometry args={[0.05, 0.72, 0.42]} />
                <meshStandardMaterial color={primary} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* Round backlit mirror */}
            <mesh position={[0, 1.32, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.36, 0.36, 0.03, 28]} />
              <meshStandardMaterial
                color="#dcebf5"
                metalness={0.85}
                roughness={0.08}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* Ottoman stool */}
            <mesh position={[0, 0.24, 0.42]} castShadow>
              <cylinderGeometry args={[0.22, 0.2, 0.44, 18]} />
              <meshStandardMaterial color={secondary} roughness={0.88} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "kitchen_counter":
        return (
          <group>
            {/* Base Modular Cabinets */}
            <mesh position={[0, 0.43, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.75, 0.86, 0.65]} />
              <meshStandardMaterial color={primary} roughness={0.38} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Granite / Quartz Countertop */}
            <mesh position={[0, 0.88, 0.015]} castShadow receiveShadow>
              <boxGeometry args={[2.8, 0.045, 0.69]} />
              <meshStandardMaterial color={secondary} roughness={0.22} metalness={0.1} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Stainless Sink Basin & Gooseneck Faucet */}
            <mesh position={[0.45, 0.905, 0.02]}>
              <boxGeometry args={[0.62, 0.02, 0.44]} />
              <meshStandardMaterial color="#b4bcc4" metalness={0.85} roughness={0.22} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0.45, 1.06, -0.2]}>
              <cylinderGeometry args={[0.015, 0.015, 0.3, 10]} />
              <meshStandardMaterial color="#d4d8dd" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Upper Wall Cabinets */}
            <mesh position={[0, 1.98, -0.14]} castShadow receiveShadow>
              <boxGeometry args={[2.75, 0.72, 0.36]} />
              <meshStandardMaterial color={primary} roughness={0.38} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Under-cabinet LED Strip */}
            <mesh position={[0, 1.61, -0.14]}>
              <boxGeometry args={[2.5, 0.015, 0.04]} />
              <meshStandardMaterial
                color="#fff9eb"
                emissive="#ffe7b3"
                emissiveIntensity={interiorLightsOn ? 1.5 : 0.05}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          </group>
        );

      case "stove_chimney":
        return (
          <group>
            {/* Base Cabinet */}
            <mesh position={[0, 0.43, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.15, 0.86, 0.65]} />
              <meshStandardMaterial color="#e5e1d8" roughness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Countertop */}
            <mesh position={[0, 0.88, 0.01]} castShadow>
              <boxGeometry args={[1.18, 0.045, 0.68]} />
              <meshStandardMaterial color={primary} roughness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Glass 4-Burner Hob */}
            <mesh position={[0, 0.915, 0.02]}>
              <boxGeometry args={[0.74, 0.025, 0.52]} />
              <meshStandardMaterial color="#111318" roughness={0.12} metalness={0.3} clippingPlanes={clippingPlanes} />
            </mesh>
            {[
              [-0.18, -0.11],
              [0.18, -0.11],
              [-0.18, 0.11],
              [0.18, 0.11],
            ].map(([bx, bz], i) => (
              <mesh key={i} position={[bx, 0.935, bz]}>
                <cylinderGeometry args={[0.075, 0.085, 0.02, 16]} />
                <meshStandardMaterial color="#30343a" metalness={0.7} roughness={0.4} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* Stainless Chimney Hood */}
            <mesh position={[0, 1.72, -0.02]} castShadow>
              <boxGeometry args={[0.88, 0.12, 0.52]} />
              <meshStandardMaterial color={secondary} metalness={0.82} roughness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 2.25, -0.12]} castShadow>
              <boxGeometry args={[0.32, 0.96, 0.28]} />
              <meshStandardMaterial color={secondary} metalness={0.82} roughness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "refrigerator":
        return (
          <group>
            <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.86, 1.88, 0.74]} />
              <meshStandardMaterial color={primary} metalness={0.72} roughness={0.28} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* French door seam & handles */}
            <mesh position={[0, 1.18, 0.375]}>
              <boxGeometry args={[0.012, 1.28, 0.01]} />
              <meshStandardMaterial color="#374151" clippingPlanes={clippingPlanes} />
            </mesh>
            {[-0.06, 0.06].map((hx, i) => (
              <mesh key={i} position={[hx, 1.16, 0.4]}>
                <boxGeometry args={[0.022, 0.58, 0.035]} />
                <meshStandardMaterial color="#e5e7eb" metalness={0.9} roughness={0.2} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
          </group>
        );

      case "kitchen_island":
        return (
          <group>
            <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.65, 0.88, 0.78]} />
              <meshStandardMaterial color={secondary} roughness={0.48} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.9, 0.08]} castShadow receiveShadow>
              <boxGeometry args={[1.76, 0.055, 0.98]} />
              <meshStandardMaterial color={primary} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 2 Barstools */}
            {[-0.45, 0.45].map((sx, i) => (
              <group key={i} position={[sx, 0, 0.52]}>
                <mesh position={[0, 0.62, 0]} castShadow>
                  <cylinderGeometry args={[0.17, 0.16, 0.06, 16]} />
                  <meshStandardMaterial color="#d9d1c5" roughness={0.8} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[0, 0.31, 0]}>
                  <cylinderGeometry args={[0.022, 0.022, 0.62, 10]} />
                  <meshStandardMaterial color="#272a30" metalness={0.75} roughness={0.3} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.16, 0.16, 0.02, 16]} />
                  <meshStandardMaterial color="#272a30" metalness={0.75} roughness={0.3} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            ))}
          </group>
        );

      case "dining_table":
        return (
          <group>
            {/* Dining Tabletop */}
            <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.85, 0.055, 0.98]} />
              <meshStandardMaterial color={primary} roughness={0.36} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 4 Table Legs */}
            {[
              [-0.8, -0.4],
              [0.8, -0.4],
              [-0.8, 0.4],
              [0.8, 0.4],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.37, lz]} castShadow>
                <boxGeometry args={[0.06, 0.74, 0.06]} />
                <meshStandardMaterial color={primary} roughness={0.45} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            {/* 6 Upholstered Dining Chairs */}
            {[-0.56, 0, 0.56].map((cx) =>
              [-0.64, 0.64].map((cz) => {
                const rot = cz > 0 ? Math.PI : 0;
                return (
                  <group key={`${cx}_${cz}`} position={[cx, 0, cz]} rotation={[0, rot, 0]}>
                    <mesh position={[0, 0.45, 0]} castShadow>
                      <boxGeometry args={[0.42, 0.055, 0.42]} />
                      <meshStandardMaterial color={secondary} roughness={0.85} clippingPlanes={clippingPlanes} />
                    </mesh>
                    <mesh position={[0, 0.72, -0.18]} castShadow>
                      <boxGeometry args={[0.42, 0.48, 0.05]} />
                      <meshStandardMaterial color={secondary} roughness={0.85} clippingPlanes={clippingPlanes} />
                    </mesh>
                    {[
                      [-0.17, -0.17],
                      [0.17, -0.17],
                      [-0.17, 0.17],
                      [0.17, 0.17],
                    ].map(([lx, lz], idx) => (
                      <mesh key={idx} position={[lx, 0.22, lz]}>
                        <cylinderGeometry args={[0.015, 0.012, 0.44, 8]} />
                        <meshStandardMaterial color="#3c2a1d" roughness={0.5} clippingPlanes={clippingPlanes} />
                      </mesh>
                    ))}
                  </group>
                );
              })
            )}
          </group>
        );

      case "storage_cabinet":
        return (
          <group>
            <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.55, 0.74, 0.44]} />
              <meshStandardMaterial color={primary} roughness={0.45} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.87, 0]} castShadow>
              <boxGeometry args={[1.58, 0.04, 0.46]} />
              <meshStandardMaterial color={secondary} roughness={0.28} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "toilet":
        return (
          <group>
            <mesh position={[0, 0.56, -0.22]} castShadow>
              <boxGeometry args={[0.4, 0.46, 0.2]} />
              <meshStandardMaterial color={primary} roughness={0.18} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.24, 0.06]} castShadow>
              <cylinderGeometry args={[0.19, 0.14, 0.4, 18]} />
              <meshStandardMaterial color={primary} roughness={0.18} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.45, 0.08]}>
              <cylinderGeometry args={[0.2, 0.2, 0.03, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.14} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "wash_basin":
        return (
          <group>
            <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.88, 0.46, 0.46]} />
              <meshStandardMaterial color={secondary} roughness={0.48} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.82, 0]} castShadow>
              <boxGeometry args={[0.92, 0.05, 0.5]} />
              <meshStandardMaterial color={primary} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Vessel sink */}
            <mesh position={[0, 0.9, 0.03]} castShadow>
              <cylinderGeometry args={[0.2, 0.16, 0.12, 20]} />
              <meshStandardMaterial color="#ffffff" roughness={0.15} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Illuminated mirror */}
            <mesh position={[0, 1.52, -0.21]}>
              <boxGeometry args={[0.78, 0.72, 0.025]} />
              <meshStandardMaterial
                color="#dcebf5"
                metalness={0.88}
                roughness={0.08}
                emissive="#fff6e0"
                emissiveIntensity={interiorLightsOn ? 0.15 : 0}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          </group>
        );

      case "shower_enclosure":
        return (
          <group>
            <mesh position={[0, 0.04, 0]} receiveShadow>
              <boxGeometry args={[1.05, 0.08, 1.05]} />
              <meshStandardMaterial color="#ecebe7" roughness={0.32} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Frameless glass partitions */}
            <mesh position={[0, 1.1, 0.51]}>
              <boxGeometry args={[1.05, 2.08, 0.018]} />
              <meshPhysicalMaterial
                color={primary}
                transparent
                opacity={0.32}
                roughness={0.05}
                clearcoat={1}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            <mesh position={[-0.51, 1.1, 0]}>
              <boxGeometry args={[0.018, 2.08, 1.05]} />
              <meshPhysicalMaterial
                color={primary}
                transparent
                opacity={0.32}
                roughness={0.05}
                clearcoat={1}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {/* Overhead Rain Showerhead */}
            <mesh position={[0, 2.12, -0.3]}>
              <boxGeometry args={[0.26, 0.025, 0.26]} />
              <meshStandardMaterial color="#d4d8de" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "bathtub":
        return (
          <group>
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.55, 0.56, 0.78]} />
              <meshStandardMaterial color={primary} roughness={0.16} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[1.38, 0.32, 0.62]} />
              <meshStandardMaterial color="#dce8ef" roughness={0.12} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );

      case "ceiling_light":
        return (
          <group>
            <mesh position={[0, -0.05, 0]}>
              <cylinderGeometry args={[0.32, 0.32, 0.05, 24]} />
              <meshStandardMaterial
                color={primary}
                emissive="#ffe7b0"
                emissiveIntensity={interiorLightsOn ? 1.8 : 0.1}
                roughness={0.3}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {interiorLightsOn && (
              <pointLight
                position={[0, -0.35, 0]}
                color="#ffeed1"
                intensity={1.6}
                distance={7}
                decay={2}
              />
            )}
          </group>
        );

      case "pendant_light":
        return (
          <group>
            {[-0.4, 0.4].map((x) => (
              <mesh key={x} position={[x, -0.42, 0]}>
                <cylinderGeometry args={[0.006, 0.006, 0.84, 8]} />
                <meshStandardMaterial color={secondary} metalness={0.7} clippingPlanes={clippingPlanes} />
              </mesh>
            ))}
            <mesh position={[0, -0.84, 0]}>
              <boxGeometry args={[1.15, 0.06, 0.12]} />
              <meshStandardMaterial
                color={secondary}
                emissive="#ffdf9b"
                emissiveIntensity={interiorLightsOn ? 1.5 : 0.05}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
            {interiorLightsOn && (
              <pointLight
                position={[0, -1.0, 0]}
                color="#ffe6b5"
                intensity={1.4}
                distance={6}
                decay={2}
              />
            )}
          </group>
        );

      case "ceiling_fan":
        return (
          <CeilingFanModel
            color={primary}
            secondary={secondary}
            clippingPlanes={clippingPlanes}
          />
        );

      case "outdoor_seating":
        return (
          <group>
            {/* Round patio table */}
            <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.38, 0.38, 0.04, 20]} />
              <meshStandardMaterial color={primary} roughness={0.5} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[0, 0.27, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.54, 10]} />
              <meshStandardMaterial color="#272a30" metalness={0.7} roughness={0.35} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* 2 Lounge Chairs */}
            {[-0.78, 0.78].map((x, i) => (
              <group key={i} position={[x, 0, 0]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                <mesh position={[0, 0.34, 0]} castShadow>
                  <boxGeometry args={[0.56, 0.12, 0.56]} />
                  <meshStandardMaterial color={secondary} roughness={0.88} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[0, 0.62, -0.24]} castShadow>
                  <boxGeometry args={[0.56, 0.48, 0.1]} />
                  <meshStandardMaterial color={secondary} roughness={0.88} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[0, 0.16, 0]}>
                  <boxGeometry args={[0.54, 0.26, 0.54]} />
                  <meshStandardMaterial color={primary} roughness={0.6} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            ))}
          </group>
        );

      default:
        return (
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.8, 0.8, 0.8]} />
            <meshStandardMaterial color={primary} roughness={0.6} clippingPlanes={clippingPlanes} />
          </mesh>
        );
    }
  };

  return (
    <group
      position={item.position}
      rotation={item.rotation}
      scale={item.scale}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {renderAsset()}
      {isSelected && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.65, 0.74, 28]} />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
        </mesh>
      )}
      {isColliding && (
        <group>
          <mesh
            position={[
              0,
              fp.isCeiling ? -fp.height / 2 : fp.height / 2,
              fp.offsetZ ?? 0,
            ]}
          >
            <boxGeometry args={[fp.width + 0.04, fp.height + 0.04, fp.depth + 0.04]} />
            <meshBasicMaterial
              color="#ef4444"
              wireframe
              transparent
              opacity={0.9}
              depthTest={false}
            />
          </mesh>
          {!fp.isCeiling && (
            <mesh
              position={[0, 0.025, fp.offsetZ ?? 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[fp.width + 0.06, fp.depth + 0.06]} />
              <meshBasicMaterial
                color="#ef4444"
                transparent
                opacity={0.28}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
};
