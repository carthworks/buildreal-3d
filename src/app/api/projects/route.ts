import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { z } from "zod";
import { BuildingProject } from "@/types/building";
import {
  ensureDataDir,
  getDataPath,
  isFsReadOnlyError,
  isReadOnlyRuntime,
} from "@/lib/server/storage";

export const runtime = "nodejs";

const DATA_DIR = getDataPath("projects");

const projectPayloadSchema = z
  .object({
    id: z.string().min(1).max(120),
    name: z.string().min(1).max(200),
    floors: z.array(z.unknown()).max(30),
  })
  .passthrough();

export async function GET() {
  if (isReadOnlyRuntime()) {
    return NextResponse.json({ projects: [], storage: "client-only" });
  }
  try {
    const writable = await ensureDataDir(DATA_DIR);
    if (!writable) {
      return NextResponse.json({ projects: [], storage: "client-only" });
    }
    const files = await fs.readdir(DATA_DIR);
    const projects: BuildingProject[] = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const raw = await fs.readFile(path.join(DATA_DIR, file), "utf-8");
      try {
        projects.push(JSON.parse(raw));
      } catch {
        // skip corrupted file
      }
    }
    projects.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return NextResponse.json({ projects, storage: "filesystem" });
  } catch (err) {
    if (isFsReadOnlyError(err)) {
      return NextResponse.json({ projects: [], storage: "client-only" });
    }
    console.error("[api/projects] GET failed:", err);
    return NextResponse.json(
      { error: "Failed to load projects" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = projectPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid project payload" },
      { status: 400 }
    );
  }

  const project = rawBody as BuildingProject;
  const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, "");
  const payload: BuildingProject = {
    ...project,
    id: safeId || `proj_${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };

  if (isReadOnlyRuntime()) {
    return NextResponse.json({
      project: payload,
      saved: false,
      storage: "client-only",
    });
  }

  try {
    const writable = await ensureDataDir(DATA_DIR);
    if (!writable) {
      return NextResponse.json({
        project: payload,
        saved: false,
        storage: "client-only",
      });
    }
    await fs.writeFile(
      path.join(DATA_DIR, `${payload.id}.json`),
      JSON.stringify(payload, null, 2),
      "utf-8"
    );
    return NextResponse.json({
      project: payload,
      saved: true,
      storage: "filesystem",
    });
  } catch (err) {
    if (isFsReadOnlyError(err)) {
      return NextResponse.json({
        project: payload,
        saved: false,
        storage: "client-only",
      });
    }
    console.error("[api/projects] POST failed:", err);
    return NextResponse.json(
      { error: "Failed to save project" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id || id.length > 120) {
    return NextResponse.json({ error: "Missing or invalid project id" }, { status: 400 });
  }
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) {
    return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
  }

  if (isReadOnlyRuntime()) {
    return NextResponse.json({ deleted: true, storage: "client-only" });
  }

  try {
    const writable = await ensureDataDir(DATA_DIR);
    if (!writable) {
      return NextResponse.json({ deleted: true, storage: "client-only" });
    }
    const target = path.join(DATA_DIR, `${safeId}.json`);
    await fs.unlink(target).catch(() => null);
    return NextResponse.json({ deleted: true, storage: "filesystem" });
  } catch (err) {
    if (isFsReadOnlyError(err)) {
      return NextResponse.json({ deleted: true, storage: "client-only" });
    }
    console.error("[api/projects] DELETE failed:", err);
    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 }
    );
  }
}
