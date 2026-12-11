import { FloorData } from "@/types/building";
import { createCompactBungalowProject, createVillaFirstFloor, createVillaGroundFloor } from "@/data/sampleProjects";

export function sampleProjects(): [string, FloorData][] {
  return [
    ["villa-ground", createVillaGroundFloor()],
    ["villa-first", createVillaFirstFloor()],
    ["bungalow", createCompactBungalowProject().floors[0]],
  ];
}
