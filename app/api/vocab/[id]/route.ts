import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

const vocabSchema = z.object({
  folderId: z.string().min(1, "Folder is required."),
  word: z.string().trim().min(1, "Word is required."),
  ipa: z.string().trim().optional().or(z.literal("")),
  meaning: z.string().trim().optional().or(z.literal("")),
  exampleSentence: z.string().trim().optional().or(z.literal("")),
  locale: z.string().trim().default("en-GB")
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const json = await request.json();
    const data = vocabSchema.parse(json);

    const vocab = await prisma.vocabItem.update({
      where: { id },
      data: {
        folderId: data.folderId,
        word: data.word,
        ipa: data.ipa || null,
        meaning: data.meaning || null,
        exampleSentence: data.exampleSentence || null,
        locale: data.locale || "en-GB"
      }
    });

    return Response.json(vocab);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: error.issues[0]?.message || "Invalid vocabulary item." }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Unable to update vocabulary item.";

    if (message === "FORBIDDEN") {
      return Response.json({ error: "Admin access required." }, { status: 403 });
    }

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to update vocabulary item." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    await prisma.vocabItem.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete vocabulary item.";

    if (message === "FORBIDDEN") {
      return Response.json({ error: "Admin access required." }, { status: 403 });
    }

    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }

    return Response.json({ error: "Unable to delete vocabulary item." }, { status: 500 });
  }
}
