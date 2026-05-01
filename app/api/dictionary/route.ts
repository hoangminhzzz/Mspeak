import { NextRequest } from "next/server";

type DictionaryApiEntry = {
  word?: string;
  phonetic?: string;
  phonetics?: Array<{
    text?: string;
    audio?: string;
  }>;
  meanings?: Array<{
    partOfSpeech?: string;
    definitions?: Array<{
      definition?: string;
      example?: string;
    }>;
  }>;
};

function chooseIpa(entry: DictionaryApiEntry) {
  const phonetics = entry.phonetics ?? [];

  const withUkAudio = phonetics.find((item) => {
    const audio = item.audio?.toLowerCase() ?? "";
    return Boolean(item.text?.trim()) && (audio.includes("-uk") || audio.includes("/uk") || audio.includes("_uk"));
  });

  const withText = phonetics.find((item) => Boolean(item.text?.trim()));

  return withUkAudio?.text?.trim() || withText?.text?.trim() || entry.phonetic?.trim() || "";
}

function chooseMeaning(entry: DictionaryApiEntry) {
  for (const meaning of entry.meanings ?? []) {
    for (const definition of meaning.definitions ?? []) {
      if (definition.definition?.trim()) {
        return definition.definition.trim();
      }
    }
  }

  return "";
}

function chooseExample(entry: DictionaryApiEntry) {
  for (const meaning of entry.meanings ?? []) {
    for (const definition of meaning.definitions ?? []) {
      if (definition.example?.trim()) {
        return definition.example.trim();
      }
    }
  }

  return "";
}

export async function GET(request: NextRequest) {
  const word = request.nextUrl.searchParams.get("word")?.trim();

  if (!word) {
    return Response.json({ error: "Word is required." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      headers: {
        Accept: "application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      return Response.json({ error: "No dictionary entry found for this word." }, { status: 404 });
    }

    const payload = (await response.json()) as DictionaryApiEntry[];
    const entry = payload[0];

    if (!entry) {
      return Response.json({ error: "No dictionary entry found for this word." }, { status: 404 });
    }

    return Response.json({
      word: entry.word ?? word,
      ipa: chooseIpa(entry),
      meaning: chooseMeaning(entry),
      exampleSentence: chooseExample(entry)
    });
  } catch {
    return Response.json({ error: "Unable to fetch dictionary data right now." }, { status: 500 });
  }
}
