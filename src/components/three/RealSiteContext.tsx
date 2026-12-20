"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Bounds2D, SiteLocation } from "@/types/building";
import { satelliteGroundSpanMeters } from "@/lib/geo/siteGeo";

interface NeighborBuilding {
  id: string;
  polygon: [number, number][]; // [eastMeters, southMeters]
  height: number;
}

interface RealSiteContextProps {
  location: SiteLocation;
  northAngleDeg: number;
  buildingBounds: Bounds2D;
}

function polygonOverlapsRect(
  poly: [number, number][],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  let pMinX = Infinity;
  let pMaxX = -Infinity;
  let pMinZ = Infinity;
  let pMaxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < pMinX) pMinX = x;
    if (x > pMaxX) pMaxX = x;
    if (z < pMinZ) pMinZ = z;
    if (z > pMaxZ) pMaxZ = z;
  }
  return !(pMaxX < minX || pMinX > maxX || pMaxZ < minZ || pMinZ > maxZ);
}

const OsmBuildingMesh: React.FC<{ building: NeighborBuilding }> = ({ building }) => {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    building.polygon.forEach(([x, z], idx) => {
      // shape(x, -z) rotated by [-PI/2, 0, 0] maps cleanly to world (x, +Y, z)
      if (idx === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: building.height,
      bevelEnabled: false,
    });
  }, [building.polygon, building.height]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh
      geometry={geometry}
      position={[0, -0.14, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color="#d9d6cf" roughness={0.86} metalness={0.04} />
    </mesh>
  );
};

export const RealSiteContext: React.FC<RealSiteContextProps> = ({
  location,
  northAngleDeg,
  buildingBounds,
}) => {
  const [satelliteTex, setSatelliteTex] = useState<THREE.Texture | null>(null);
  const [buildings, setBuildings] = useState<NeighborBuilding[]>([]);

  const groundSpan = useMemo(
    () => satelliteGroundSpanMeters(location.lat, location.zoom, 512),
    [location.lat, location.zoom]
  );

  const satUrl = useMemo(
    () =>
      `/api/location/satellite?lat=${location.lat.toFixed(6)}&lng=${location.lng.toFixed(6)}&zoom=${location.zoom}`,
    [location.lat, location.lng, location.zoom]
  );

  useEffect(() => {
    let active = true;
    let loaded: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      satUrl,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        loaded = tex;
        setSatelliteTex((prev) => {
          if (prev && prev !== tex) prev.dispose();
          return tex;
        });
      },
      undefined,
      () => {
        if (active) {
          setSatelliteTex((prev) => {
            if (prev) prev.dispose();
            return null;
          });
        }
      }
    );
    return () => {
      active = false;
      if (loaded) loaded.dispose();
    };
  }, [satUrl]);

  useEffect(() => {
    if (!location.showRealNeighbors) {
      setBuildings([]);
      return;
    }
    const ctrl = new AbortController();
    fetch(
      `/api/location/context?lat=${location.lat.toFixed(6)}&lng=${location.lng.toFixed(6)}&radius=75`,
      { signal: ctrl.signal }
    )
      .then((res) => (res.ok ? res.json() : { buildings: [] }))
      .then((data: { buildings?: NeighborBuilding[] }) => {
        setBuildings(Array.isArray(data.buildings) ? data.buildings : []);
      })
      .catch(() => {
        // Silently degrade if Overpass is unreachable or aborted
      });
    return () => ctrl.abort();
  }, [location.lat, location.lng, location.showRealNeighbors]);

  const buildingCx = (buildingBounds.minX + buildingBounds.maxX) / 2;
  const buildingCz = (buildingBounds.minZ + buildingBounds.maxZ) / 2;

  // Transform building AABB into the North-up satellite coordinate frame to clear demolished footprint
  const filteredBuildings = useMemo(() => {
    if (!location.showRealNeighbors || buildings.length === 0) return [];
    const halfW = (buildingBounds.maxX - buildingBounds.minX) / 2 + 2.5;
    const halfD = (buildingBounds.maxZ - buildingBounds.minZ) / 2 + 2.5;
    const rad = (northAngleDeg * Math.PI) / 180;
    const c = Math.abs(Math.cos(rad));
    const s = Math.abs(Math.sin(rad));
    const rotHalfW = halfW * c + halfD * s;
    const rotHalfD = halfW * s + halfD * c;
    const minX = location.plotOffsetX - rotHalfW;
    const maxX = location.plotOffsetX + rotHalfW;
    const minZ = location.plotOffsetZ - rotHalfD;
    const maxZ = location.plotOffsetZ + rotHalfD;
    return buildings.filter(
      (b) => !polygonOverlapsRect(b.polygon, minX, maxX, minZ, maxZ)
    );
  }, [
    buildings,
    location.showRealNeighbors,
    location.plotOffsetX,
    location.plotOffsetZ,
    buildingBounds,
    northAngleDeg,
  ]);

  const mapRotationY = -(northAngleDeg * Math.PI) / 180;

  return (
    <group
      name="real_site_context"
      position={[buildingCx, 0, buildingCz]}
      rotation={[0, mapRotationY, 0]}
    >
      <group position={[-location.plotOffsetX, 0, -location.plotOffsetZ]}>
        {/* Outer fade ground skirt */}
        <mesh position={[0, -0.17, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[groundSpan * 2.4, groundSpan * 2.4]} />
          <meshStandardMaterial color="#8c8a82" roughness={0.96} />
        </mesh>

        {/* 1:1 Real Satellite Ground Plane */}
        <mesh position={[0, -0.145, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[groundSpan, groundSpan]} />
          <meshStandardMaterial
            key={satelliteTex ? satelliteTex.uuid : "sat_pending"}
            map={satelliteTex ?? undefined}
            color={satelliteTex ? "#ffffff" : "#9c9d95"}
            roughness={0.94}
            metalness={0}
          />
        </mesh>

        {/* Extruded OpenStreetMap Surrounding Buildings */}
        {location.showRealNeighbors &&
          filteredBuildings.map((b) => <OsmBuildingMesh key={b.id} building={b} />)}
      </group>
    </group>
  );
};
