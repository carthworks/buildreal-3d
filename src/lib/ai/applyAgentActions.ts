"use client";

import { AgentAction, describeAgentAction } from "@/lib/ai/agentContract";
import { synthesizeFloorFromRects } from "@/lib/planSynthesis";
import { useBuildingStore } from "@/store/useBuildingStore";

export function applyAgentActions(actions: AgentAction[]): {
  applied: string[];
  warnings: string[];
} {
  const applied: string[] = [];
  const warnings: string[] = [];

  for (const action of actions) {
    const store = useBuildingStore.getState();

    switch (action.type) {
      case "update_exterior": {
        const { type: _type, ...patch } = action;
        void _type;
        if (Object.keys(patch).length > 0) {
          store.updateExterior(patch);
          applied.push(describeAgentAction(action));
        }
        break;
      }

      case "set_lighting": {
        store.setLightingPreset(action.preset);
        applied.push(describeAgentAction(action));
        break;
      }

      case "update_site": {
        store.updateSite({ northAngleDeg: action.northAngleDeg });
        applied.push(describeAgentAction(action));
        break;
      }

      case "update_landscaping": {
        const { type: _type, ...patch } = action;
        void _type;
        if (Object.keys(patch).length > 0) {
          store.updateLandscaping(patch);
          applied.push(describeAgentAction(action));
        }
        break;
      }

      case "set_room_floor": {
        const activeFloor =
          store.project.floors[store.view.activeFloorIndex] ??
          store.project.floors[0];
        const targetFloors =
          action.roomType === "all"
            ? store.project.floors
            : activeFloor
            ? [activeFloor]
            : [];

        let updatedCount = 0;
        for (const floor of targetFloors) {
          for (const room of floor.rooms) {
            if (action.roomType === "all" || room.type === action.roomType) {
              store.updateRoom(floor.id, room.id, {
                floorMaterial: action.floorMaterial,
                ...(action.floorColor ? { floorColor: action.floorColor } : {}),
              });
              updatedCount++;
            }
          }
        }
        if (updatedCount > 0) {
          applied.push(describeAgentAction(action));
        } else {
          warnings.push(`No matching ${action.roomType} room found on target floor.`);
        }
        break;
      }

      case "add_upper_floor": {
        store.addNewUpperFloor(action.useTemplate);
        applied.push(describeAgentAction(action));
        break;
      }

      case "auto_furnish": {
        store.autoFurnishActiveFloor();
        applied.push(describeAgentAction(action));
        break;
      }

      case "set_camera": {
        store.triggerCameraPreset(action.preset);
        applied.push(describeAgentAction(action));
        break;
      }

      case "replace_floor_plan": {
        const stairHost = action.rooms.find(
          (r) =>
            r.type === "hallway" ||
            r.type === "dining" ||
            r.type === "living"
        );
        const stairPoints: [number, number][] | undefined =
          action.includeStairs && stairHost
            ? [
                [
                  (stairHost.minX + stairHost.maxX) / 2,
                  (stairHost.minZ + stairHost.maxZ) / 2,
                ],
              ]
            : undefined;

        const floor = synthesizeFloorFromRects({
          level: action.level,
          title: action.title,
          rects: action.rooms,
          stairPoints,
        });
        store.integrateFloorPlan(floor, action.level);
        applied.push(describeAgentAction(action));
        break;
      }
    }
  }

  if (applied.length > 0) {
    useBuildingStore
      .getState()
      .setStatusMessage(`Agent applied: ${applied.join(" · ")}`);
  }

  return { applied, warnings };
}
