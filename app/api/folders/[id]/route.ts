import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

const folderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required."),
  description: z.string().trim().optional().or(z.literal(""))
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const json = await request.json();
    const data = folderSchema.parse(json);

    const folder = await prisma.folder.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description || null
      }
    });

    return Response.json(folder);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: error.issues[0]?.message || "Invalid folder." }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Unable to update folder.";

    if (message === "FORBIDDEN") {
      return Response.json({ error: "Admin access required." }, { status: 403 });
    }

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to update folder." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    await prisma.folder.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete folder.";

    if (message === "FORBIDDEN") {
      return Response.json({ error: "Admin access required." }, { status: 403 });
    }

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to delete folder." }, { status: 500 });
  }
}
