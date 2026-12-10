import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { BuildingProject } from "@/types/building";

const DATA_DIR = path.join(process.cwd(), ".data", "projects");

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function GET() {
  try {
    await ensureDir();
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
    return NextResponse.json({ projects });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load projects" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDir();
    const project = (await req.json()) as BuildingProject;
    if (!project?.id || !project?.name) {
      return NextResponse.json(
        { error: "Invalid project payload" },
        { status: 400 }
      );
    }
    const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, "");
    const payload: BuildingProject = {
      ...project,
      id: safeId || `proj_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    await fs.writeFile(
      path.join(DATA_DIR, `${payload.id}.json`),
      JSON.stringify(payload, null, 2),
      "utf-8"
    );
    return NextResponse.json({ project: payload, saved: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save project" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureDir();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing project id" }, { status: 400 });
    }
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
    const target = path.join(DATA_DIR, `${safeId}.json`);
    await fs.unlink(target).catch(() => null);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete project" },
      { status: 500 }
    );
  }
}
