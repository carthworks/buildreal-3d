"use client";

import React, { useEffect, useState } from "react";
import { Car, FlipHorizontal2, ImageIcon, RotateCw, Trash2, X } from "lucide-react";
import {
  ColumnElement,
  DoorVariant,
  FloorData,
  OpeningElement,
  RoomElement,
  RoomType,
  StaircaseElement,
  StaircaseStyle,
  VehicleItem,
  VehicleType,
  WallElement,
  WindowVariant,
} from "@/types/building";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  clampOpenings,
  dist,
  makeVehicleForParking,
  moveJoint,
  moveWall,
  r2,
  rotateStaircase,
  rotateVehicle,
  setRoomBounds,
  staircaseMetrics,
  wallLength,
} from "./geometry";
import { ROOM_COLORS } from "./renderPlan";
import { DisplayUnit, INCH, fmtArea, fmtLen, parseLengthInput } from "./units";

export type Tool =
  | "select"
  | "pan"
  | "wall"
  | "room"
  | "door"
  | "window"
  | "column"
  | "staircase"
  | "measure"
  | "eraser";

export interface ToolOptions {
  wallExternal: boolean;
  roomType: RoomType;
  roomWalls: boolean;
  doorWidth: number;
  doorVariant: DoorVariant;
  windowWidth: number;
  windowVariant: WindowVariant;
  columnWidth: number;
  columnDepth: number;
  columnShape: "square" | "round";
  stairStyle: StaircaseStyle;
  stairWidth: number;
  stairRunLength: number;
  stairSteps: number;
}

export const DEFAULT_TOOL_OPTIONS: ToolOptions = {
  wallExternal: true,
  roomType: "bedroom",
  roomWalls: true,
  doorWidth: 0.9144, // 3'0"
  doorVariant: "single",
  windowWidth: 1.524, // 5'0"
  windowVariant: "casement",
  columnWidth: 0.23,
  columnDepth: 0.3,
  columnShape: "square",
  stairStyle: "l_shaped",
  stairWidth: 1.05,
  stairRunLength: 3.0,
  stairSteps: 17,
};

export const ROOM_LABELS: Record<RoomType, string> = {
  living: "Living",
  bedroom: "Bedroom",
  kitchen: "Kitchen",
  bathroom: "Bathroom",
  dining: "Dining",
  balcony: "Balcony",
  utility: "Utility",
  parking: "Parking",
  hallway: "Hallway",
  porch: "Porch",
  terrace: "Terrace",
};

const DOOR_VARIANTS: { v: DoorVariant; label: string }[] = [
  { v: "single", label: "Single" },
  { v: "double", label: "Double" },
  { v: "sliding", label: "Sliding" },
  { v: "main_entry", label: "Main entry" },
  { v: "archway", label: "Archway" },
];
const WINDOW_VARIANTS: { v: WindowVariant; label: string }[] = [
  { v: "casement", label: "Casement" },
  { v: "sliding", label: "Sliding" },
  { v: "picture", label: "Picture" },
  { v: "bay", label: "Bay" },
  { v: "ventilator", label: "Ventilator" },
];

const FTM = 0.3048;
/** Standard sizes per unit system: feet sizes for ft-in users, round metric sizes otherwise. */
const DOOR_WIDTHS: Record<DisplayUnit, number[]> = {
  ft: [2.5, 3, 3.5, 4, 5].map((f) => Number((f * FTM).toFixed(4))),
  m: [0.75, 0.9, 1.0, 1.2, 1.5],
};
const WINDOW_WIDTHS: Record<DisplayUnit, number[]> = {
  ft: [2, 3, 4, 5, 6, 8].map((f) => Number((f * FTM).toFixed(4))),
  m: [0.6, 0.9, 1.2, 1.5, 1.8, 2.4],
};

const TOOL_HELP: Record<Tool, { title: string; lines: [string, string][] }> = {
  select: {
    title: "Select",
    lines: [
      ["Click", "select a wall, door, window, room or car"],
      ["Drag", "move it; drag handles to resize or rotate"],
      ["Drag empty space", "pan the drawing"],
      ["Del", "delete selection"],
      ["Arrows", "nudge by one snap step"],
    ],
  },
  pan: { title: "Pan", lines: [["Drag", "move around"], ["Wheel", "zoom at the cursor"], ["Space", "hold to pan from any tool"]] },
  wall: {
    title: "Draw walls",
    lines: [
      ["Click", "start, then click each corner"],
      ["Type 12'6 ↵", "exact length in the current direction"],
      ["Shift", "lock to horizontal / vertical"],
      ["Click first point", "close the shape"],
      ["Esc / double-click", "finish"],
    ],
  },
  room: {
    title: "Draw a room",
    lines: [
      ["Drag", "draw the room rectangle"],
      ["Then", "rename it on the right"],
    ],
  },
  door: { title: "Place doors", lines: [["Hover a wall", "preview position"], ["Click", "place the door"]] },
  window: { title: "Place windows", lines: [["Hover a wall", "preview position"], ["Click", "place the window"]] },
  column: {
    title: "Place RCC columns",
    lines: [
      ["Click", "drop column (snaps to corners/ghost)"],
      ["Drag", "reposition column in Select mode"],
    ],
  },
  staircase: {
    title: "Place staircase",
    lines: [
      ["Click", "place staircase bottom-center"],
      ["Drag handle", "rotate direction in Select mode"],
    ],
  },
  measure: {
    title: "Measure & set scale",
    lines: [
      ["Drag", "across something of known length"],
      ["Enter real length", "to rescale the whole drawing"],
    ],
  },
  eraser: { title: "Erase", lines: [["Click", "delete a door, window, wall or room"], ["Ctrl+Z", "brings it back"]] },
};

interface Props {
  floor: FloorData;
  selection: { kind: string; id: string } | null;
  tool: Tool;
  unit: DisplayUnit;
  options: ToolOptions;
  onOptions: (o: Partial<ToolOptions>) => void;
  /** a discrete, undoable edit */
  onCommit: (next: FloorData) => void;
  onDelete: () => void;
  onClearSelection: () => void;
  measure: { length: number } | null;
  onApplyScale: (realLength: number) => void;
  underlay: { visible: boolean; opacity: number } | null;
  onUnderlay: (u: { visible?: boolean; opacity?: number }) => void;
  /** North direction, degrees clockwise from plan-up (project-wide) */
  north?: number;
  onNorth?: (deg: number) => void;
  /** Optional mobile drawer state (< 1024px) */
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Inspector(p: Props) {
  const wall = p.selection?.kind === "wall" ? p.floor.walls.find((w) => w.id === p.selection!.id) : undefined;
  const opening = p.selection?.kind === "opening" ? p.floor.openings.find((o) => o.id === p.selection!.id) : undefined;
  const room = p.selection?.kind === "room" ? p.floor.rooms.find((r) => r.id === p.selection!.id) : undefined;
  const vehicle = p.selection?.kind === "vehicle" ? p.floor.vehicles.find((v) => v.id === p.selection!.id) : undefined;
  const column = p.selection?.kind === "column" ? p.floor.columns.find((c) => c.id === p.selection!.id) : undefined;
  const staircase = p.selection?.kind === "staircase" ? p.floor.staircases.find((s) => s.id === p.selection!.id) : undefined;

  return (
    <aside
      className={cn(
        "h-full w-[272px] max-w-[88vw] shrink-0 flex-col border-l border-[#282b31] bg-[#0f1012] lg:max-w-none",
        p.mobileOpen
          ? "flex absolute inset-y-0 right-0 z-30 shadow-2xl lg:static lg:z-auto lg:shadow-none"
          : "hidden lg:flex"
      )}
    >
      <div className="flex items-center justify-between border-b border-[#282b31] px-4 py-2 lg:hidden">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#f4f2ec]">
          Properties
        </span>
        <button
          type="button"
          onClick={p.onClose}
          aria-label="Close inspector"
          className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {wall && <WallPanel {...p} wall={wall} />}
        {opening && <OpeningPanel {...p} opening={opening} />}
        {room && <RoomPanel {...p} room={room} />}
        {vehicle && <VehiclePanel {...p} vehicle={vehicle} />}
        {column && <ColumnPanel {...p} column={column} />}
        {staircase && <StaircasePanel {...p} stair={staircase} />}
        {!wall && !opening && !room && !vehicle && !column && !staircase && <ToolPanel {...p} />}
      </div>
      <FloorPanel {...p} />
    </aside>
  );
}

// ---------------------------------------------------------------------------

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="border-b border-zinc-800/80 px-4 py-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid grid-cols-[88px_1fr] items-center gap-2 text-[12px]">
      <span className="text-zinc-400">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  "h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-[12px] text-zinc-100 outline-none transition focus:border-amber-500/70 focus:ring-2 focus:ring-amber-500/15";

/** A length input that shows ft-in or m, accepts either, and commits on Enter/blur. */
export function LengthInput({
  value,
  unit,
  onCommit,
  min = 0.1,
}: {
  value: number;
  unit: DisplayUnit;
  onCommit: (m: number) => void;
  min?: number;
}) {
  const [text, setText] = useState(fmtLen(value, unit));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(fmtLen(value, unit));
    setBad(false);
  }, [value, unit]);
  const commit = () => {
    const m = parseLengthInput(text, unit);
    if (m === null || m < min) {
      setBad(true);
      setText(fmtLen(value, unit));
      return;
    }
    setBad(false);
    if (Math.abs(m - value) > 0.001) onCommit(r2(m));
    else setText(fmtLen(value, unit));
  };
  return (
    <input
      className={cn(inputCls, "font-mono", bad && "border-red-500/70")}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setText(fmtLen(value, unit));
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

function TextInput({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <input
      className={inputCls}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text.trim() && text !== value && onCommit(text.trim().slice(0, 60))}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

function Segmented<T extends string | boolean | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn(
            "flex-1 rounded-md px-2 py-1.5 text-[11.5px] font-medium transition",
            o.v === value ? "bg-zinc-700 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Chips<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { v: T; label: string; color?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition",
            o.v === value
              ? "border-amber-500/70 bg-amber-500/15 text-amber-100"
              : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
          )}
        >
          {o.color && <span className="h-2 w-2 rounded-full" style={{ background: o.color }} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function DeleteButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button variant="ghost" size="sm" className="w-full justify-center text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={onClick}>
      <Trash2 className="h-3.5 w-3.5" /> {label}
      <kbd className="ml-auto rounded border border-zinc-700 px-1 text-[10px] text-zinc-500">Del</kbd>
    </Button>
  );
}

// ---------------------------------------------------------------------------

function WallPanel(p: Props & { wall: WallElement }) {
  const { wall, floor } = p;
  const len = wallLength(wall);
  const setLength = (m: number) => {
    const ux = (wall.end[0] - wall.start[0]) / (len || 1);
    const uz = (wall.end[1] - wall.start[1]) / (len || 1);
    const to: [number, number] = [wall.start[0] + ux * m, wall.start[1] + uz * m];
    // If exactly one wall meets this end at a right angle, slide that wall along
    // (it stays straight) instead of pulling its corner into a diagonal.
    const joined = floor.walls.filter(
      (x) => x.id !== wall.id && (dist(x.start, wall.end) < 0.02 || dist(x.end, wall.end) < 0.02)
    );
    const perpendicular = (x: WallElement) => {
      const lx = wallLength(x) || 1;
      const dot = ((x.end[0] - x.start[0]) / lx) * ux + ((x.end[1] - x.start[1]) / lx) * uz;
      return Math.abs(dot) < 0.05;
    };
    if (joined.length === 1 && perpendicular(joined[0])) {
      p.onCommit(moveWall(floor, joined[0].id, [to[0] - wall.end[0], to[1] - wall.end[1]]));
    } else {
      p.onCommit(moveJoint(floor, wall.end, to));
    }
  };
  const update = (patch: Partial<WallElement>) =>
    p.onCommit(clampOpenings({ ...floor, walls: floor.walls.map((w) => (w.id === wall.id ? { ...w, ...patch } : w)) }));
  const openings = floor.openings.filter((o) => o.wallId === wall.id);

  return (
    <Section title="Wall" right={<span className="text-[11px] text-zinc-500">{openings.length} opening(s)</span>}>
      <Segmented
        value={wall.isExternal}
        options={[
          { v: true, label: `External ${Math.round(floor.externalWallThickness / INCH)}"` },
          { v: false, label: `Internal ${(floor.internalWallThickness / INCH).toFixed(1).replace(/\.0$/, "")}"` },
        ]}
        onChange={(ext) =>
          update({ isExternal: ext, thickness: ext ? floor.externalWallThickness : floor.internalWallThickness })
        }
      />
      <Field label="Length">
        <LengthInput value={len} unit={p.unit} onCommit={setLength} min={0.2} />
      </Field>
      <Field label="Thickness">
        <LengthInput value={wall.thickness} unit={p.unit} onCommit={(m) => update({ thickness: Math.min(0.6, m) })} min={0.05} />
      </Field>
      <Field label="Height">
        <LengthInput value={wall.height} unit={p.unit} onCommit={(m) => update({ height: Math.min(8, m) })} min={1} />
      </Field>
      <DeleteButton onClick={p.onDelete} label="Delete wall" />
    </Section>
  );
}

function OpeningPanel(p: Props & { opening: OpeningElement }) {
  const { opening: op, floor } = p;
  const wall = floor.walls.find((w) => w.id === op.wallId);
  const wl = wall ? wallLength(wall) : 0;
  const update = (patch: Partial<OpeningElement>) =>
    p.onCommit(clampOpenings({ ...floor, openings: floor.openings.map((o) => (o.id === op.id ? { ...o, ...patch } : o)) }));
  const isDoor = op.type === "door";
  return (
    <Section title={isDoor ? "Door" : "Window"}>
      <Segmented
        value={op.type}
        options={[
          { v: "door", label: "Door" },
          { v: "window", label: "Window" },
        ]}
        onChange={(t) =>
          update(
            t === "door"
              ? { type: "door", variant: "single", sillHeight: 0, height: 2.15, frameColor: "#4f3726", panelColor: "#8a6244" }
              : { type: "window", variant: "casement", sillHeight: 0.85, height: 1.4, frameColor: "#24272d", panelColor: "#8ec5e8" }
          )
        }
      />
      <Field label="Style">
        <select
          className={inputCls}
          value={op.variant}
          onChange={(e) => update({ variant: e.target.value as OpeningElement["variant"] })}
        >
          {(isDoor ? DOOR_VARIANTS : WINDOW_VARIANTS).map((v) => (
            <option key={v.v} value={v.v}>
              {v.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Width">
        <LengthInput value={op.width} unit={p.unit} onCommit={(m) => update({ width: Math.min(m, Math.max(0.4, wl - 0.2)) })} min={0.3} />
      </Field>
      <Field label="Height">
        <LengthInput value={op.height} unit={p.unit} onCommit={(m) => update({ height: Math.min(3, m) })} min={0.3} />
      </Field>
      {!isDoor && (
        <Field label="Sill height">
          <LengthInput value={op.sillHeight} unit={p.unit} onCommit={(m) => update({ sillHeight: Math.min(2, m) })} min={0} />
        </Field>
      )}
      {wall && (
        <Field label="From wall start">
          <LengthInput
            value={Math.max(0, op.offset - op.width / 2)}
            unit={p.unit}
            onCommit={(m) => update({ offset: m + op.width / 2 })}
            min={0}
          />
        </Field>
      )}
      {isDoor && wall && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() =>
            // Flip hinge side by reversing the wall direction of the opening's offset.
            update({ offset: r2(wl - op.offset) })
          }
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" /> Mirror position on wall
        </Button>
      )}
      <DeleteButton onClick={p.onDelete} label={`Delete ${isDoor ? "door" : "window"}`} />
    </Section>
  );
}

function RoomPanel(p: Props & { room: RoomElement }) {
  const { room, floor } = p;
  const w = room.bounds.maxX - room.bounds.minX;
  const d = room.bounds.maxZ - room.bounds.minZ;
  const update = (next: RoomElement) => p.onCommit({ ...floor, rooms: floor.rooms.map((r) => (r.id === room.id ? next : r)) });
  return (
    <Section title="Room" right={<span className="text-[11px] font-mono text-zinc-400">{fmtArea(w * d, p.unit)}</span>}>
      <Field label="Name">
        <TextInput value={room.name} onCommit={(name) => update({ ...room, name })} />
      </Field>
      <div className="space-y-1.5">
        <span className="text-[12px] text-zinc-400">Type</span>
        <Chips
          value={room.type}
          options={(Object.keys(ROOM_LABELS) as RoomType[]).map((t) => ({ v: t, label: ROOM_LABELS[t], color: ROOM_COLORS[t] }))}
          onChange={(type) => {
            const wasDefault = Object.values(ROOM_LABELS).some((l) => room.name.startsWith(l));
            const updatedRoom = { ...room, type, name: wasDefault ? ROOM_LABELS[type] : room.name };
            const hasCar = floor.vehicles.some((v) => v.roomId === room.id);
            const vehicles =
              type === "parking" && !hasCar
                ? [...floor.vehicles, makeVehicleForParking(floor.id, updatedRoom)]
                : floor.vehicles;
            p.onCommit({
              ...floor,
              rooms: floor.rooms.map((r) => (r.id === room.id ? updatedRoom : r)),
              vehicles,
            });
          }}
        />
      </div>
      {room.type === "parking" && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => {
            const count = floor.vehicles.filter((v) => v.roomId === room.id).length;
            const horiz = w > d;
            const shift = count === 0 ? 0 : (count % 2 === 1 ? 1.15 : -1.15);
            const car = makeVehicleForParking(
              floor.id,
              room,
              count === 0 ? "suv" : "sedan",
              horiz ? [0, shift] : [shift, 0]
            );
            p.onCommit({ ...floor, vehicles: [...floor.vehicles, car] });
          }}
        >
          <Car className="h-3.5 w-3.5" /> Add Car to Parking
        </Button>
      )}
      <Field label="Width">
        <LengthInput
          value={w}
          unit={p.unit}
          onCommit={(m) => update(setRoomBounds(room, room.bounds.minX, room.bounds.minX + m, room.bounds.minZ, room.bounds.maxZ))}
          min={0.5}
        />
      </Field>
      <Field label="Depth">
        <LengthInput
          value={d}
          unit={p.unit}
          onCommit={(m) => update(setRoomBounds(room, room.bounds.minX, room.bounds.maxX, room.bounds.minZ, room.bounds.minZ + m))}
          min={0.5}
        />
      </Field>
      <DeleteButton onClick={p.onDelete} label="Delete room" />
    </Section>
  );
}

const VEHICLE_TYPE_LABELS: { v: VehicleType; label: string }[] = [
  { v: "hatchback", label: "Hatchback" },
  { v: "sedan", label: "Sedan" },
  { v: "suv", label: "SUV" },
  { v: "luxury", label: "Luxury" },
];

const VEHICLE_SWATCHES = ["#2b3d54", "#d9dee4", "#1b1f26", "#c83b3b", "#2d5a47", "#3b6ba5", "#b48a4e"];

function VehiclePanel(p: Props & { vehicle: VehicleItem }) {
  const { vehicle, floor } = p;
  const update = (patch: Partial<VehicleItem>) =>
    p.onCommit({
      ...floor,
      vehicles: floor.vehicles.map((v) => (v.id === vehicle.id ? { ...v, ...patch } : v)),
    });
  const rotDeg = Math.round((((vehicle.rotation * 180) / Math.PI) % 360 + 360) % 360);

  return (
    <Section title="Car" right={<span className="text-[11px] font-mono text-zinc-400">{rotDeg}°</span>}>
      <div className="space-y-1.5">
        <span className="text-[12px] text-zinc-400">Body type</span>
        <Chips
          value={vehicle.type}
          options={VEHICLE_TYPE_LABELS}
          onChange={(type) => update({ type })}
        />
      </div>
      <div className="space-y-1.5">
        <span className="text-[12px] text-zinc-400">Color</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {VEHICLE_SWATCHES.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => update({ color: col })}
              style={{ backgroundColor: col }}
              className={cn(
                "h-6 w-6 rounded-full border-2 cursor-pointer",
                vehicle.color.toLowerCase() === col ? "border-amber-400" : "border-zinc-700"
              )}
            />
          ))}
          <input
            type="color"
            value={vehicle.color}
            onChange={(e) => update({ color: e.target.value })}
            className="h-6 w-6 rounded bg-transparent cursor-pointer"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-zinc-400">Rotation</span>
          <span className="font-mono text-amber-400">{rotDeg}°</span>
        </div>
        <input
          type="range"
          min={0}
          max={360}
          step={15}
          value={rotDeg}
          onChange={(e) => {
            const deg = Number(e.target.value);
            p.onCommit(rotateVehicle(floor, vehicle.id, (deg * Math.PI) / 180));
          }}
          className="w-full accent-amber-500"
        />
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => p.onCommit(rotateVehicle(floor, vehicle.id, vehicle.rotation + Math.PI / 2))}
        >
          <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
        </Button>
      </div>
      <Field label="Pos X">
        <LengthInput
          value={vehicle.position[0]}
          unit={p.unit}
          min={-50}
          onCommit={(m) => update({ position: [m, vehicle.position[1], vehicle.position[2]] })}
        />
      </Field>
      <Field label="Pos Z">
        <LengthInput
          value={vehicle.position[2]}
          unit={p.unit}
          min={-50}
          onCommit={(m) => update({ position: [vehicle.position[0], vehicle.position[1], m] })}
        />
      </Field>
      <DeleteButton onClick={p.onDelete} label="Delete car" />
    </Section>
  );
}

const COLUMN_PRESETS: { label: string; w: number; d: number }[] = [
  { label: '9"×9"', w: 0.23, d: 0.23 },
  { label: '9"×12"', w: 0.23, d: 0.3 },
  { label: '9"×15"', w: 0.23, d: 0.38 },
  { label: '12"×12"', w: 0.3, d: 0.3 },
];

const STAIR_STYLES: { v: StaircaseStyle; label: string }[] = [
  { v: "straight", label: "Straight" },
  { v: "l_shaped", label: "L-Shaped" },
  { v: "u_shaped", label: "U-Shaped" },
];

function ColumnPanel(p: Props & { column: ColumnElement }) {
  const { column, floor } = p;
  const update = (patch: Partial<ColumnElement>) =>
    p.onCommit({
      ...floor,
      columns: floor.columns.map((c) => (c.id === column.id ? { ...c, ...patch } : c)),
    });
  return (
    <Section title="Structural column">
      <Segmented
        value={column.shape}
        options={[
          { v: "square", label: "Rectangular" },
          { v: "round", label: "Round" },
        ]}
        onChange={(shape) => update({ shape })}
      />
      <div className="flex flex-wrap gap-1.5">
        {COLUMN_PRESETS.map((pr) => (
          <button
            key={pr.label}
            type="button"
            onClick={() => update({ width: pr.w, depth: pr.d })}
            className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-amber-500/70"
          >
            {pr.label}
          </button>
        ))}
      </div>
      <Field label="Width">
        <LengthInput value={column.width} unit={p.unit} min={0.15} onCommit={(m) => update({ width: Math.min(1.5, m) })} />
      </Field>
      <Field label="Depth">
        <LengthInput value={column.depth} unit={p.unit} min={0.15} onCommit={(m) => update({ depth: Math.min(1.5, m) })} />
      </Field>
      <Field label="Height">
        <LengthInput value={column.height} unit={p.unit} min={1} onCommit={(m) => update({ height: Math.min(8, m) })} />
      </Field>
      <Field label="Color">
        <input
          type="color"
          value={column.color}
          onChange={(e) => update({ color: e.target.value })}
          className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 cursor-pointer"
        />
      </Field>
      <Field label="Pos X">
        <LengthInput value={column.position[0]} unit={p.unit} min={-50} onCommit={(m) => update({ position: [m, column.position[1]] })} />
      </Field>
      <Field label="Pos Z">
        <LengthInput value={column.position[1]} unit={p.unit} min={-50} onCommit={(m) => update({ position: [column.position[0], m] })} />
      </Field>
      <DeleteButton onClick={p.onDelete} label="Delete column" />
    </Section>
  );
}

function StaircasePanel(p: Props & { stair: StaircaseElement }) {
  const { stair, floor } = p;
  const update = (patch: Partial<StaircaseElement>) =>
    p.onCommit({
      ...floor,
      staircases: floor.staircases.map((s) => (s.id === stair.id ? { ...s, ...patch } : s)),
    });
  const rotDeg = Math.round((((stair.rotation * 180) / Math.PI) % 360 + 360) % 360);
  const metrics = staircaseMetrics(stair, floor.wallHeight);
  return (
    <Section title="Staircase" right={<span className="font-mono text-[11px] text-zinc-400">{rotDeg}°</span>}>
      <Segmented value={stair.style} options={STAIR_STYLES} onChange={(style) => update({ style })} />
      <Field label="Width">
        <LengthInput value={stair.width} unit={p.unit} min={0.6} onCommit={(m) => update({ width: Math.min(2.5, m) })} />
      </Field>
      <Field label="Run length">
        <LengthInput value={stair.runLength} unit={p.unit} min={1.2} onCommit={(m) => update({ runLength: Math.min(8, m) })} />
      </Field>
      <Field label="Steps">
        <input
          type="number"
          min={6}
          max={30}
          value={stair.steps}
          onChange={(e) => update({ steps: Math.max(6, Math.min(30, Number(e.target.value) || 16)) })}
          className={cn(inputCls, "font-mono")}
        />
      </Field>
      <label className="flex items-center justify-between text-[12px] text-zinc-300">
        Handrail
        <Switch checked={stair.railing} onCheckedChange={(railing) => update({ railing })} />
      </label>
      <div
        className={cn(
          "rounded-md border p-2.5 text-[11px] space-y-1",
          metrics.ok
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
            : "border-amber-500/40 bg-amber-500/10 text-amber-200"
        )}
      >
        <div className="flex justify-between font-mono font-semibold">
          <span>R {metrics.riserMm} mm</span>
          <span>T {metrics.treadMm} mm</span>
          <span>2R+T {metrics.blondelMm}</span>
        </div>
        <div className="leading-snug opacity-90">{metrics.note}</div>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-zinc-400">Rotation</span>
          <span className="font-mono text-amber-400">{rotDeg}°</span>
        </div>
        <input
          type="range"
          min={0}
          max={360}
          step={15}
          value={rotDeg}
          onChange={(e) => p.onCommit(rotateStaircase(floor, stair.id, (Number(e.target.value) * Math.PI) / 180))}
          className="w-full accent-amber-500"
        />
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => p.onCommit(rotateStaircase(floor, stair.id, stair.rotation + Math.PI / 2))}
        >
          <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
        </Button>
      </div>
      <Field label="Pos X">
        <LengthInput value={stair.position[0]} unit={p.unit} min={-50} onCommit={(m) => update({ position: [m, stair.position[1]] })} />
      </Field>
      <Field label="Pos Z">
        <LengthInput value={stair.position[1]} unit={p.unit} min={-50} onCommit={(m) => update({ position: [stair.position[0], m] })} />
      </Field>
      <DeleteButton onClick={p.onDelete} label="Delete staircase" />
    </Section>
  );
}

function ToolPanel(p: Props) {
  const help = TOOL_HELP[p.tool];
  const ftLabel = (m: number) => (p.unit === "m" ? `${m.toFixed(2)} m` : fmtLen(m, "ft"));
  return (
    <>
      <Section title={help.title}>
        {p.tool === "wall" && (
          <Segmented
            value={p.options.wallExternal}
            options={[
              { v: true, label: `External ${Math.round(p.floor.externalWallThickness / INCH)}"` },
              { v: false, label: `Internal ${(p.floor.internalWallThickness / INCH).toFixed(1).replace(/\.0$/, "")}"` },
            ]}
            onChange={(v) => p.onOptions({ wallExternal: v })}
          />
        )}
        {p.tool === "room" && (
          <>
            <Chips
              value={p.options.roomType}
              options={(Object.keys(ROOM_LABELS) as RoomType[]).map((t) => ({ v: t, label: ROOM_LABELS[t], color: ROOM_COLORS[t] }))}
              onChange={(v) => p.onOptions({ roomType: v })}
            />
            <label className="flex items-center justify-between text-[12px] text-zinc-300">
              Draw walls around it
              <Switch checked={p.options.roomWalls} onCheckedChange={(v) => p.onOptions({ roomWalls: v })} />
            </label>
          </>
        )}
        {p.tool === "door" && (
          <>
            <Chips
              value={p.options.doorWidth}
              options={DOOR_WIDTHS[p.unit].map((m) => ({ v: m, label: ftLabel(m) }))}
              onChange={(v) => p.onOptions({ doorWidth: v })}
            />
            <select
              className={inputCls}
              value={p.options.doorVariant}
              onChange={(e) => p.onOptions({ doorVariant: e.target.value as DoorVariant })}
            >
              {DOOR_VARIANTS.map((v) => (
                <option key={v.v} value={v.v}>
                  {v.label}
                </option>
              ))}
            </select>
          </>
        )}
        {p.tool === "window" && (
          <>
            <Chips
              value={p.options.windowWidth}
              options={WINDOW_WIDTHS[p.unit].map((m) => ({ v: m, label: ftLabel(m) }))}
              onChange={(v) => p.onOptions({ windowWidth: v })}
            />
            <select
              className={inputCls}
              value={p.options.windowVariant}
              onChange={(e) => p.onOptions({ windowVariant: e.target.value as WindowVariant })}
            >
              {WINDOW_VARIANTS.map((v) => (
                <option key={v.v} value={v.v}>
                  {v.label}
                </option>
              ))}
            </select>
          </>
        )}
        {p.tool === "column" && (
          <>
            <Segmented
              value={p.options.columnShape}
              options={[
                { v: "square", label: "Rectangular" },
                { v: "round", label: "Round" },
              ]}
              onChange={(columnShape) => p.onOptions({ columnShape })}
            />
            <div className="flex flex-wrap gap-1.5">
              {COLUMN_PRESETS.map((pr) => {
                const active =
                  Math.abs(p.options.columnWidth - pr.w) < 0.01 &&
                  Math.abs(p.options.columnDepth - pr.d) < 0.01;
                return (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => p.onOptions({ columnWidth: pr.w, columnDepth: pr.d })}
                    className={cn(
                      "rounded-full border px-2.5 py-1 font-mono text-[11px]",
                      active
                        ? "border-amber-500/70 bg-amber-500/15 text-amber-100"
                        : "border-zinc-800 bg-zinc-900 text-zinc-300"
                    )}
                  >
                    {pr.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
        {p.tool === "staircase" && (() => {
          const previewMetrics = staircaseMetrics(
            {
              id: "",
              floorId: "",
              position: [0, 0],
              rotation: 0,
              width: p.options.stairWidth,
              runLength: p.options.stairRunLength,
              style: p.options.stairStyle,
              steps: p.options.stairSteps,
              railing: true,
              materialColor: "#8f6544",
            },
            p.floor.wallHeight
          );
          return (
            <>
              <Segmented
                value={p.options.stairStyle}
                options={STAIR_STYLES}
                onChange={(stairStyle) => p.onOptions({ stairStyle })}
              />
              <Field label="Width">
                <LengthInput
                  value={p.options.stairWidth}
                  unit={p.unit}
                  min={0.6}
                  onCommit={(stairWidth) => p.onOptions({ stairWidth: Math.min(2.5, stairWidth) })}
                />
              </Field>
              <Field label="Run length">
                <LengthInput
                  value={p.options.stairRunLength}
                  unit={p.unit}
                  min={1.2}
                  onCommit={(stairRunLength) => p.onOptions({ stairRunLength: Math.min(8, stairRunLength) })}
                />
              </Field>
              <Field label="Steps">
                <input
                  type="number"
                  min={6}
                  max={30}
                  value={p.options.stairSteps}
                  onChange={(e) =>
                    p.onOptions({ stairSteps: Math.max(6, Math.min(30, Number(e.target.value) || 17)) })
                  }
                  className={cn(inputCls, "font-mono")}
                />
              </Field>
              <div
                className={cn(
                  "rounded-md border px-2 py-1.5 font-mono text-[10.5px]",
                  previewMetrics.ok
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-200"
                )}
              >
                R {previewMetrics.riserMm} mm · T {previewMetrics.treadMm} mm · 2R+T {previewMetrics.blondelMm}
              </div>
            </>
          );
        })()}
        {p.tool === "measure" && p.measure && <ScaleForm {...p} measured={p.measure.length} />}
        <ul className="space-y-1.5">
          {help.lines.map(([k, v]) => (
            <li key={k} className="flex items-baseline gap-2 text-[11.5px] leading-snug">
              <span className="shrink-0 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300">
                {k}
              </span>
              <span className="text-zinc-400">{v}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function ScaleForm(p: Props & { measured: number }) {
  const [text, setText] = useState("");
  const real = parseLengthInput(text, p.unit);
  return (
    <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
      <div className="text-[12px] text-emerald-200">
        Measured <span className="font-mono">{fmtLen(p.measured, p.unit)}</span>. What is the real length?
      </div>
      <div className="flex gap-2">
        <input
          autoFocus
          className={cn(inputCls, "font-mono")}
          placeholder={p.unit === "m" ? "e.g. 3.6" : "e.g. 12'6\""}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && real && p.onApplyScale(real)}
        />
        <Button size="sm" className="h-8" disabled={!real} onClick={() => real && p.onApplyScale(real)}>
          Apply
        </Button>
      </div>
      {real && (
        <div className="text-[11px] text-emerald-300/80">
          Scales everything by ×{(real / p.measured).toFixed(3)}
        </div>
      )}
    </div>
  );
}

function FloorPanel(p: Props) {
  const area = p.floor.rooms.reduce((s, r) => s + (r.bounds.maxX - r.bounds.minX) * (r.bounds.maxZ - r.bounds.minZ), 0);
  const doors = p.floor.openings.filter((o) => o.type === "door").length;
  const windows = p.floor.openings.length - doors;
  return (
    <div className="border-t border-zinc-800 bg-zinc-900/40 px-4 py-3 space-y-3">
      <div className="grid grid-cols-3 gap-1 text-center">
        {[
          ["Walls", p.floor.walls.length],
          ["Rooms", p.floor.rooms.length],
          ["Doors", doors],
          ["Windows", windows],
          ["Columns", p.floor.columns.length],
          ["Stairs", p.floor.staircases.length],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-md bg-zinc-900 py-1.5">
            <div className="text-[13px] font-semibold text-zinc-100">{v}</div>
            <div className="text-[10px] text-zinc-500">{k}</div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-zinc-400">Room area</span>
        <span className="font-mono text-zinc-200">{fmtArea(area, p.unit)}</span>
      </div>
      <Field label="Wall height">
        <LengthInput
          value={p.floor.wallHeight}
          unit={p.unit}
          min={2}
          onCommit={(m) =>
            p.onCommit({
              ...p.floor,
              wallHeight: Math.min(8, m),
              walls: p.floor.walls.map((w) => ({ ...w, height: Math.min(8, m) })),
            })
          }
        />
      </Field>
      {p.onNorth && (
        <Field label="North">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => p.onNorth!((p.north ?? 0) - 15)}
              className="h-8 w-8 shrink-0 rounded-md border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
              aria-label="Rotate north anticlockwise"
            >
              ↺
            </button>
            <input
              type="number"
              value={p.north ?? 0}
              onChange={(e) => p.onNorth!(Number(e.target.value) || 0)}
              className={cn(inputCls, "text-right font-mono")}
              aria-label="North, degrees clockwise from plan up"
            />
            <button
              type="button"
              onClick={() => p.onNorth!((p.north ?? 0) + 15)}
              className="h-8 w-8 shrink-0 rounded-md border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
              aria-label="Rotate north clockwise"
            >
              ↻
            </button>
          </div>
        </Field>
      )}
      {p.underlay && (
        <div className="space-y-2 rounded-lg border border-zinc-800 p-2.5">
          <div className="flex items-center justify-between text-[11.5px] text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5 text-zinc-500" /> Reference image
            </span>
            <Switch checked={p.underlay.visible} onCheckedChange={(v) => p.onUnderlay({ visible: v })} />
          </div>
          {p.underlay.visible && (
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={p.underlay.opacity}
              onChange={(e) => p.onUnderlay({ opacity: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
              aria-label="Reference image opacity"
            />
          )}
        </div>
      )}
    </div>
  );
}

