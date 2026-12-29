export type RoomType =
  | "living"
  | "bedroom"
  | "kitchen"
  | "bathroom"
  | "dining"
  | "balcony"
  | "utility"
  | "parking"
  | "hallway"
  | "porch"
  | "terrace";

export type ExteriorMaterialType =
  | "plaster"
  | "paint"
  | "brick"
  | "stone"
  | "wood"
  | "concrete";

export type InteriorFloorMaterialType =
  | "marble"
  | "wood_plank"
  | "ceramic_tile"
  | "bathroom_tile"
  | "concrete_paver"
  | "granite"
  | "carpet";

export type RoofStyle = "flat_parapet" | "pitched_tile" | "modern_overhang";

export type OpeningType = "door" | "window";

export type DoorVariant =
  | "single"
  | "double"
  | "sliding"
  | "main_entry"
  | "archway";

export type WindowVariant =
  | "casement"
  | "sliding"
  | "picture"
  | "bay"
  | "ventilator";

export type StaircaseStyle = "straight" | "l_shaped" | "u_shaped";

export type FurnitureType =
  | "sofa"
  | "coffee_table"
  | "tv_unit"
  | "curtain"
  | "ceiling_light"
  | "wall_panel"
  | "indoor_plant"
  | "bed"
  | "wardrobe"
  | "side_table"
  | "dressing_table"
  | "ceiling_fan"
  | "kitchen_counter"
  | "kitchen_island"
  | "refrigerator"
  | "stove_chimney"
  | "toilet"
  | "wash_basin"
  | "shower_enclosure"
  | "bathtub"
  | "dining_table"
  | "storage_cabinet"
  | "pendant_light"
  | "outdoor_seating";

export type VehicleType = "hatchback" | "sedan" | "suv" | "luxury";

export type LightingPreset = "day" | "evening" | "sunset" | "night";

export type RenderQuality = "low" | "medium" | "high" | "ultra";

/** Colour look applied by the effects pipeline (Medium quality and above). */
export type ColorGrade = "neutral" | "warm" | "brochure" | "cool";

export type CameraPreset =
  | "exterior"
  | "interior"
  | "top"
  | "front"
  | "side"
  | "isometric";

export type FloorVisibilityMode = "all" | "isolated" | "exploded";

export interface Point2D {
  x: number;
  z: number;
}

export interface Bounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WallElement {
  id: string;
  floorId: string;
  start: [number, number]; // [x, z] in meters
  end: [number, number];
  thickness: number; // meters
  height: number; // meters
  isExternal: boolean;
  material?: ExteriorMaterialType;
  color?: string;
  interiorColor?: string;
}

export interface OpeningElement {
  id: string;
  floorId: string;
  wallId: string;
  type: OpeningType;
  variant: DoorVariant | WindowVariant;
  /** Distance along wall from wall.start in meters (center of opening) */
  offset: number;
  width: number; // meters
  height: number; // meters
  sillHeight: number; // meters (0 for doors)
  frameColor: string;
  panelColor: string;
  openAngle?: number; // radians for doors
}

export interface RoomElement {
  id: string;
  floorId: string;
  name: string;
  type: RoomType;
  polygon: [number, number][];
  bounds: Bounds2D;
  floorMaterial: InteriorFloorMaterialType;
  floorColor: string;
  wallAccentColor?: string;
  hasFalseCeiling: boolean;
  hasCeilingLight: boolean;
}

export interface ColumnElement {
  id: string;
  floorId: string;
  position: [number, number];
  width: number;
  depth: number;
  height: number;
  shape: "square" | "round";
  color: string;
}

export interface BeamElement {
  id: string;
  floorId: string;
  start: [number, number];
  end: [number, number];
  width: number;
  depth: number;
  color: string;
}

export interface StaircaseElement {
  id: string;
  floorId: string;
  position: [number, number]; // bottom-center or corner in meters
  rotation: number; // radians around Y
  width: number;
  runLength: number;
  style: StaircaseStyle;
  steps: number;
  railing: boolean;
  materialColor: string;
}

export interface BalconyElement {
  id: string;
  floorId: string;
  bounds: Bounds2D;
  railingStyle: "glass" | "metal" | "wood_metal";
  floorMaterial: InteriorFloorMaterialType;
  openSides: ("north" | "south" | "east" | "west")[];
}

export interface FurnitureItem {
  id: string;
  floorId: string;
  roomId: string;
  type: FurnitureType;
  name: string;
  position: [number, number, number]; // [x, localY, z]
  rotation: [number, number, number]; // Euler radians
  scale: [number, number, number];
  color: string;
  secondaryColor?: string;
  material?: string;
}

export interface VehicleItem {
  id: string;
  floorId: string;
  roomId: string;
  type: VehicleType;
  name: string;
  position: [number, number, number];
  rotation: number; // Y radians
  color: string;
}

export interface FloorPlanCalibration {
  imageDataUrl?: string;
  fileName?: string;
  imageWidth?: number;
  imageHeight?: number;
  pixelsPerMeter: number;
  originOffsetX: number;
  originOffsetZ: number;
}

export interface FloorData {
  id: string;
  level: number; // 0 = Ground, 1 = First, 2 = Second...
  name: string;
  wallHeight: number; // default 3.048m (10 ft)
  slabThickness: number; // default 0.1524m (6 in)
  externalWallThickness: number; // default 0.2286m (9 in)
  internalWallThickness: number; // default 0.1143m (4.5 in)
  walls: WallElement[];
  openings: OpeningElement[];
  rooms: RoomElement[];
  columns: ColumnElement[];
  beams: BeamElement[];
  staircases: StaircaseElement[];
  balconies: BalconyElement[];
  furniture: FurnitureItem[];
  vehicles: VehicleItem[];
  calibration?: FloorPlanCalibration;
}

export interface ExteriorConfig {
  wallMaterial: ExteriorMaterialType;
  wallColor: string;
  accentMaterial: ExteriorMaterialType;
  accentColor: string;
  trimColor: string;
  roofStyle: RoofStyle;
  roofColor: string;
  railingStyle: "glass" | "metal" | "wood_metal";
  windowFrameColor: string;
}

export interface LandscapingConfig {
  showLawn: boolean;
  showTrees: boolean;
  showGarden: boolean;
  showBoundaryWall: boolean;
  showCompoundGate: boolean;
  showDriveway: boolean;
  showFootpath: boolean;
  showOutdoorLights: boolean;
  showNeighbors: boolean;
  boundaryWallColor: string;
  plotMargin: number; // meters around building
}

export interface SunStudyConfig {
  enabled: boolean;
  /** Day of year, 1..365 */
  dayOfYear: number;
  /** Local solar/clock time, 0..24 decimal hours */
  localHour: number;
}

export interface LightingConfig {
  preset: LightingPreset;
  sunAzimuth: number; // degrees 0-360
  sunElevation: number; // degrees 5-85
  sunIntensity: number;
  ambientIntensity: number;
  interiorLightsOn: boolean;
  exteriorLightsOn: boolean;
  /** Optional real Lat/Lng astronomical sun study state. */
  sunStudy?: SunStudyConfig;
}

export type SiteLocationSource =
  | "google_url"
  | "address"
  | "ip"
  | "gps"
  | "coords";

export interface SiteLocation {
  lat: number;
  lng: number;
  address: string;
  areaLabel?: string;
  source: SiteLocationSource;
  zoom: number; // 17..20 (default 19)
  plotOffsetX: number; // meters East (+) / West (-) on North-up satellite map
  plotOffsetZ: number; // meters South (+) / North (-) on North-up satellite map
  showSatelliteGround: boolean;
  showRealNeighbors: boolean;
}

/** Site orientation and context. Optional so older saved projects still load. */
export interface SiteConfig {
  /**
   * Where true North points, in degrees clockwise from "up" on the plan.
   * 0 = plan up is North (default), 90 = North is to the right.
   */
  northAngleDeg: number;
  location?: SiteLocation;
}

export interface BuildingProject {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  floors: FloorData[];
  exterior: ExteriorConfig;
  landscaping: LandscapingConfig;
  lighting: LightingConfig;
  site?: SiteConfig;
}

export type SelectedObjectRef =
  | { kind: "wall"; floorId: string; id: string }
  | { kind: "opening"; floorId: string; id: string }
  | { kind: "room"; floorId: string; id: string }
  | { kind: "furniture"; floorId: string; id: string }
  | { kind: "vehicle"; floorId: string; id: string }
  | { kind: "staircase"; floorId: string; id: string }
  | { kind: "column"; floorId: string; id: string }
  | null;

export interface MeasurementPoint {
  start: [number, number, number];
  end: [number, number, number];
}
