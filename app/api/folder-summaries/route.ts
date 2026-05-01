import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";

function parseDetailsJson(value: string | null) {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId");
    const limit = Math.min(Number(searchParams.get("limit") || "10"), 30);

    if (!folderId) {
      return Response.json({ error: "folderId is required." }, { status: 400 });
    }

    const items = await prisma.folderSummaryHistory.findMany({
      where: {
        folderId,
        userId: user.id
      },
      orderBy: { createdAt: "desc" },
      take: Number.isNaN(limit) ? 10 : limit
    });

    return Response.json(
      items.map((item) => ({
        ...item,
        details: parseDetailsJson(item.detailsJson)
      }))
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load folder summaries.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to load folder summaries." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();

    if (!body?.folderId) {
      return Response.json({ error: "folderId is required." }, { status: 400 });
    }

    const created = await prisma.folderSummaryHistory.create({
      data: {
        userId: user.id,
        folderId: body.folderId,
        overall: typeof body.overall === "number" ? body.overall : null,
        accuracy: typeof body.accuracy === "number" ? body.accuracy : null,
        fluency: typeof body.fluency === "number" ? body.fluency : null,
        completeness: typeof body.completeness === "number" ? body.completeness : null,
        prosody: typeof body.prosody === "number" ? body.prosody : null,
        wordsFinished: typeof body.wordsFinished === "number" ? body.wordsFinished : 0,
        totalWords: typeof body.totalWords === "number" ? body.totalWords : 0,
        detailsJson: JSON.stringify(Array.isArray(body.details) ? body.details : [])
      }
    });

    return Response.json({
      ...created,
      details: parseDetailsJson(created.detailsJson)
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save folder summary.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to save folder summary." }, { status: 500 });
  }
}
