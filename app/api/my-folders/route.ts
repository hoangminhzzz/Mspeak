import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";

export async function GET() {
  try {
    const user = await requireUser();

    const items = await prisma.userFolder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
      include: {
        folder: {
          select: {
            id: true,
            name: true,
            description: true,
            _count: {
              select: { vocabItems: true }
            }
          }
        }
      }
    });

    return Response.json(
      items.map((item) => ({
        id: item.folder.id,
        name: item.folder.name,
        description: item.folder.description,
        wordCount: item.folder._count.vocabItems,
        addedAt: item.createdAt
      }))
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load your folders.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to load your folders." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const folderId = typeof body?.folderId === "string" ? body.folderId : "";

    if (!folderId) {
      return Response.json({ error: "folderId is required." }, { status: 400 });
    }

    const folder = await prisma.folder.findUnique({
      where: { id: folderId }
    });

    if (!folder) {
      return Response.json({ error: "Folder not found." }, { status: 404 });
    }

    const userFolder = await prisma.userFolder.upsert({
      where: {
        userId_folderId: {
          userId: user.id,
          folderId
        }
      },
      update: {},
      create: {
        userId: user.id,
        folderId
      },
      include: {
        folder: {
          select: {
            id: true,
            name: true,
            description: true,
            _count: {
              select: { vocabItems: true }
            }
          }
        }
      }
    });

    return Response.json({
      id: userFolder.folder.id,
      name: userFolder.folder.name,
      description: userFolder.folder.description,
      wordCount: userFolder.folder._count.vocabItems,
      addedAt: userFolder.createdAt
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add folder.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to add folder." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId");

    if (!folderId) {
      return Response.json({ error: "folderId is required." }, { status: 400 });
    }

    await prisma.userFolder.deleteMany({
      where: {
        userId: user.id,
        folderId
      }
    });

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove folder.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to remove folder." }, { status: 500 });
  }
}
