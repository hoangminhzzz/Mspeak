import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/auth-guard";

const folderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required."),
  description: z.string().trim().optional().or(z.literal(""))
});

export async function GET() {
  try {
    await requireUser();

    const folders = await prisma.folder.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: {
          select: { vocabItems: true }
        }
      }
    });

    return Response.json(folders);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load folders.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to load folders." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const json = await request.json();
    const data = folderSchema.parse(json);

    const folder = await prisma.folder.create({
      data: {
        name: data.name,
        description: data.description || null
      }
    });

    return Response.json(folder, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: error.issues[0]?.message || "Invalid folder." }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Unable to create folder.";

    if (message === "FORBIDDEN") {
      return Response.json({ error: "Admin access required." }, { status: 403 });
    }

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to create folder." }, { status: 500 });
  }
}
