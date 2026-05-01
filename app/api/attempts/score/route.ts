import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";
import { cleanupFiles, convertToWav, guessExtensionFromMimeType, writeFileToTemp } from "@/lib/audio";
import { scorePronunciationFromWav } from "@/lib/speech-score";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let originalPath = "";
  let wavPath = "";

  try {
    const user = await requireUser();
    const formData = await request.formData();
    const vocabItemId = String(formData.get("vocabItemId") || "");
    const file = formData.get("audio");

    if (!vocabItemId) {
      return Response.json({ error: "Missing vocabItemId." }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return Response.json({ error: "Missing audio file." }, { status: 400 });
    }

    const vocab = await prisma.vocabItem.findUnique({
      where: { id: vocabItemId }
    });

    if (!vocab) {
      return Response.json({ error: "Vocabulary item not found." }, { status: 404 });
    }

    if (user.role !== "ADMIN") {
      const linked = await prisma.userFolder.findUnique({
        where: {
          userId_folderId: {
            userId: user.id,
            folderId: vocab.folderId
          }
        }
      });

      if (!linked) {
        return Response.json({ error: "Folder is not in your account." }, { status: 403 });
      }
    }

    const extension = guessExtensionFromMimeType(file.type);
    const buffer = Buffer.from(await file.arrayBuffer());
    originalPath = await writeFileToTemp(buffer, extension);
    wavPath = extension === ".wav" ? originalPath : await convertToWav(originalPath);

    const result = await scorePronunciationFromWav({
      wavPath,
      referenceText: vocab.word,
      locale: vocab.locale || "en-GB"
    });

    const attempt = await prisma.attempt.create({
      data: {
        userId: user.id,
        vocabItemId: vocab.id,
        recognizedText: result.recognizedText,
        score: result.score,
        accuracy: result.accuracy,
        fluency: result.fluency,
        completeness: result.completeness,
        prosody: result.prosody,
        errorSummary: result.errorSummary,
        rawResponseJson: result.rawJson
      }
    });

    return Response.json({
      attemptId: attempt.id,
      ...result
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to score pronunciation.";
    if (message === "UNAUTHORIZED") {
      return Response.json({ error: "Please sign in." }, { status: 401 });
    }
    return Response.json({ error: message }, { status: 500 });
  } finally {
    await cleanupFiles([wavPath === originalPath ? "" : wavPath, originalPath]);
  }
}
