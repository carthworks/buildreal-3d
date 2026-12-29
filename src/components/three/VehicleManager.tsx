"use client";

import React, { Component, Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { VehicleItem, VehicleType } from "@/types/building";

interface VehicleMeshProps {
  vehicle: VehicleItem;
  isSelected: boolean;
  lightsOn: boolean;
  onSelect: () => void;
  clippingPlanes?: THREE.Plane[];
}

interface VehicleGlbConfig {
  url: string;
  targetLength: number;
  targetWidth: number;
  /** Y-axis rotation in radians so the vehicle's front headlights face +Z. */
  yawOffset: number;
  /** Matches exterior body paint material names inside the GLB. */
  paintPattern: RegExp;
  /** If true, strips a palette map before applying custom vehicle.color. */
  clearPaintMap?: boolean;
  headlightPattern?: RegExp;
  taillightPattern?: RegExp;
}

const VEHICLE_GLB_CONFIG: Record<VehicleType, VehicleGlbConfig> = {
  hatchback: {
    url: "/models/vehicles/hatchback.glb",
    targetLength: 3.9,
    targetWidth: 1.74,
    yawOffset: 0,
    paintPattern: /^BMW_E30_M3_PAINT$/i,
    taillightPattern: /TAILLIGHT_REFLECTOR/i,
  },
  sedan: {
    url: "/models/vehicles/sedan.glb",
    targetLength: 4.6,
    targetWidth: 1.82,
    yawOffset: Math.PI,
    paintPattern: /^(PaletteMaterial002|primary\.001|primary\.002)$/i,
    clearPaintMap: true,
    headlightPattern: /light_pantulan/i,
    taillightPattern: /right_rear_light|breaklight_l|pantulans/i,
  },
  suv: {
    url: "/models/vehicles/suv.glb",
    targetLength: 4.72,
    targetWidth: 1.92,
    yawOffset: 0,
    paintPattern: /^Paint_SatinGraphite$/i,
    headlightPattern: /^Light_White$/i,
    taillightPattern: /^Light_Red$/i,
  },
  luxury: {
    url: "/models/vehicles/luxury.glb",
    targetLength: 4.86,
    targetWidth: 1.94,
    yawOffset: Math.PI,
    paintPattern: /^Body_Color$/i,
    headlightPattern: /^Projector_Glass$/i,
    taillightPattern: /^Taillight_Glass$/i,
  },
};

function isColorableMaterial(
  mat: THREE.Material
): mat is THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
  return (
    mat instanceof THREE.MeshStandardMaterial ||
    mat instanceof THREE.MeshPhysicalMaterial
  );
}

/**
 * Ground selection outline matching VEHICLE_DIMS without tinting realistic paint.
 */
const VehicleSelectionFrame: React.FC<{
  width: number;
  length: number;
  clippingPlanes: THREE.Plane[];
}> = ({ width, length, clippingPlanes }) => {
  const hw = width / 2 + 0.14;
  const hl = length / 2 + 0.16;
  const bar = 0.055;
  return (
    <group position={[0, 0.024, 0]}>
      {/* Soft glow pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[hw * 2, hl * 2]} />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={0.14}
          depthWrite={false}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      {/* Crisp perimeter border bars */}
      {[
        { pos: [0, 0.004, hl] as [number, number, number], size: [hw * 2 + bar, 0.012, bar] as [number, number, number] },
        { pos: [0, 0.004, -hl] as [number, number, number], size: [hw * 2 + bar, 0.012, bar] as [number, number, number] },
        { pos: [hw, 0.004, 0] as [number, number, number], size: [bar, 0.012, hl * 2] as [number, number, number] },
        { pos: [-hw, 0.004, 0] as [number, number, number], size: [bar, 0.012, hl * 2] as [number, number, number] },
      ].map((edge, i) => (
        <mesh key={i} position={edge.pos}>
          <boxGeometry args={edge.size} />
          <meshBasicMaterial color="#fbbf24" clippingPlanes={clippingPlanes} />
        </mesh>
      ))}
    </group>
  );
};

const RealisticGlbVehicle: React.FC<VehicleMeshProps> = ({
  vehicle,
  isSelected,
  lightsOn,
  onSelect,
  clippingPlanes = [],
}) => {
  const cfg = VEHICLE_GLB_CONFIG[vehicle.type];
  // Offline Draco decoder (/draco/) + built-in Three.js Meshopt decoder.
  const gltf = useGLTF(cfg.url, "/draco/", true);

  const prepared = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const clonedMaterials: THREE.Material[] = [];
    const paintMats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[] = [];
    const headlightMats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[] = [];
    const taillightMats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[] = [];

    // Orient forward axis along +Z before measuring bounds.
    const yawGroup = new THREE.Group();
    yawGroup.rotation.y = cfg.yawOffset;
    yawGroup.add(clone);
    yawGroup.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(yawGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const safeLen = Math.max(size.z, 0.001);
    const safeWid = Math.max(size.x, 0.001);
    const scale = Math.min(cfg.targetLength / safeLen, (cfg.targetWidth * 1.06) / safeWid);

    const root = new THREE.Group();
    yawGroup.scale.setScalar(scale);
    yawGroup.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    root.add(yawGroup);

    const matMap = new Map<THREE.Material, THREE.Material>();

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;

      const remap = (orig: THREE.Material): THREE.Material => {
        const cached = matMap.get(orig);
        if (cached) return cached;

        const m = orig.clone();
        matMap.set(orig, m);
        clonedMaterials.push(m);

        const name = orig.name || "";
        if (isColorableMaterial(m)) {
          if (cfg.paintPattern.test(name)) {
            if (cfg.clearPaintMap && m.map) {
              m.map = null;
            }
            m.metalness = Math.max(m.metalness ?? 0, 0.48);
            m.roughness = Math.min(m.roughness ?? 1, 0.24);
            m.envMapIntensity = 1.5;
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.clearcoat = 1;
              m.clearcoatRoughness = 0.07;
            }
            m.needsUpdate = true;
            paintMats.push(m);
          } else if (cfg.headlightPattern?.test(name)) {
            headlightMats.push(m);
          } else if (cfg.taillightPattern?.test(name)) {
            taillightMats.push(m);
          }
        }
        return m;
      };

      if (Array.isArray(node.material)) {
        node.material = node.material.map(remap);
      } else if (node.material) {
        node.material = remap(node.material);
      }
    });

    return { root, clonedMaterials, paintMats, headlightMats, taillightMats };
  }, [gltf.scene, cfg]);

  // Dispose only our per-instance cloned materials; never dispose cached useGLTF geometries/textures.
  useEffect(() => {
    return () => {
      for (const m of prepared.clonedMaterials) {
        m.dispose();
      }
    };
  }, [prepared.clonedMaterials]);

  // Sync dynamic paint colour, light states, and section-cut clipping planes.
  useEffect(() => {
    for (const m of prepared.clonedMaterials) {
      m.clippingPlanes = clippingPlanes;
      m.needsUpdate = true;
    }
    for (const m of prepared.paintMats) {
      m.color.set(vehicle.color);
    }
    for (const m of prepared.headlightMats) {
      m.emissive.set(lightsOn ? "#fff5d6" : "#ffffff");
      m.emissiveIntensity = lightsOn ? 2.6 : 0.15;
    }
    for (const m of prepared.taillightMats) {
      m.emissive.set("#ef4444");
      m.emissiveIntensity = lightsOn ? 2.2 : 0.18;
    }
  }, [prepared, vehicle.color, lightsOn, clippingPlanes]);

  return (
    <group
      position={vehicle.position}
      rotation={[0, vehicle.rotation, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <primitive object={prepared.root} />
      {isSelected && (
        <VehicleSelectionFrame
          width={cfg.targetWidth}
          length={cfg.targetLength}
          clippingPlanes={clippingPlanes}
        />
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Error boundary + procedural fallback (shown while loading or if GLB fails)

class VehicleErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("[VehicleManager] Falling back to procedural vehicle:", error);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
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
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

const ProceduralVehicleFallback: React.FC<VehicleMeshProps> = ({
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
    const gGeo = buildExtrudedShape(spec.glassProfile, spec.width - 0.09, 0.015, 0.015);
    return { bodyGeo: bGeo, glassGeo: gGeo };
  }, [spec]);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      glassGeo.dispose();
    };
  }, [bodyGeo, glassGeo]);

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
      <mesh geometry={bodyGeo} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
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
      <mesh position={[0, spec.groundClearance + 0.04, 0]} castShadow>
        <boxGeometry args={[spec.width - 0.04, 0.11, spec.length * 0.94]} />
        <meshStandardMaterial color="#181a1f" roughness={0.65} clippingPlanes={clippingPlanes} />
      </mesh>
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
      <mesh position={[0, spec.beltY - 0.06, -spec.length / 2 + 0.02]}>
        <boxGeometry args={[spec.width * 0.84, 0.08, 0.05]} />
        <meshStandardMaterial
          color="#991b1b"
          emissive="#ef4444"
          emissiveIntensity={lightsOn ? 2.4 : 0.45}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      {[
        [-wheelOffsetX, wheelOffsetZ],
        [wheelOffsetX, wheelOffsetZ],
        [-wheelOffsetX, -wheelOffsetZ],
        [wheelOffsetX, -wheelOffsetZ],
      ].map(([wx, wz], idx) => (
        <group key={idx} position={[wx, spec.wheelRadius, wz]} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[spec.wheelRadius, spec.wheelRadius, 0.25, 24]} />
            <meshStandardMaterial color="#18191d" roughness={0.88} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const VehicleMesh: React.FC<VehicleMeshProps> = (props) => {
  const fallback = <ProceduralVehicleFallback {...props} />;
  return (
    <VehicleErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <RealisticGlbVehicle {...props} />
      </Suspense>
    </VehicleErrorBoundary>
  );
};
