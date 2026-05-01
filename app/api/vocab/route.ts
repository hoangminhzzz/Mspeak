import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/auth-guard";

const vocabSchema = z.object({
  folderId: z.string().min(1, "Folder is required."),
  word: z.string().trim().min(1, "Word is required."),
  ipa: z.string().trim().optional().or(z.literal("")),
  meaning: z.string().trim().optional().or(z.literal("")),
  exampleSentence: z.string().trim().optional().or(z.literal("")),
  locale: z.string().trim().default("en-GB")
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId") || undefined;

    if (!folderId) {
      const vocab = await prisma.vocabItem.findMany({
        orderBy: [{ createdAt: "asc" }],
        include: {
          folder: {
            select: { id: true, name: true }
          },
          _count: {
            select: { attempts: true }
          }
        }
      });
      return Response.json(vocab);
    }

    if (user.role !== "ADMIN") {
      const linked = await prisma.userFolder.findUnique({
        where: {
          userId_folderId: {
            userId: user.id,
            folderId
          }
        }
      });

      if (!linked) {
        return Response.json({ error: "Folder is not in your account." }, { status: 403 });
      }
    }

    const vocab = await prisma.vocabItem.findMany({
      where: { folderId },
      orderBy: [{ createdAt: "asc" }],
      include: {
        folder: {
          select: { id: true, name: true }
        },
        _count: {
          select: { attempts: true }
        }
      }
    });

    return Response.json(vocab);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load vocabulary.";

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to load vocabulary." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const json = await request.json();
    const data = vocabSchema.parse(json);

    const vocab = await prisma.vocabItem.create({
      data: {
        folderId: data.folderId,
        word: data.word,
        ipa: data.ipa || null,
        meaning: data.meaning || null,
        exampleSentence: data.exampleSentence || null,
        locale: data.locale || "en-GB"
      }
    });

    return Response.json(vocab, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: error.issues[0]?.message || "Invalid vocabulary item." }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Unable to create vocabulary item.";

    if (message === "FORBIDDEN") {
      return Response.json({ error: "Admin access required." }, { status: 403 });
    }

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to create vocabulary item." }, { status: 500 });
  }
}
