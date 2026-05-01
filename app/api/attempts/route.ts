import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId");
    const limit = Math.min(Number(searchParams.get("limit") || "12"), 50);

    const attempts = await prisma.attempt.findMany({
      where: {
        userId: user.id,
        ...(folderId ? { vocabItem: { folderId } } : {})
      },
      take: Number.isNaN(limit) ? 12 : limit,
      orderBy: { createdAt: "desc" },
      include: {
        vocabItem: {
          select: {
            word: true,
            folder: { select: { name: true } }
          }
        }
      }
    });

    return Response.json(attempts);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load attempts.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to load attempts." }, { status: 500 });
  }
}
