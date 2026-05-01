import fs from "node:fs";
import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";

export type PronunciationScoreResult = {
  recognizedText: string;
  score: number;
  accuracy: number;
  fluency: number | null;
  completeness: number | null;
  prosody: number | null;
  errorSummary: string;
  evaluationMode: "word" | "phrase";
  scoringNote: string;
  words: Array<{
    word: string;
    accuracyScore: number | null;
    errorType: string | null;
  }>;
  rawJson: string;
};

function scoreLabel(score: number) {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Strong";
  if (score >= 60) return "Fair";
  return "Needs more practice";
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function pickNumber(...values: Array<unknown>) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

function normaliseText(value: string) {
  return value
    .toLowerCase()
    .replace(/[.?!,;:]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function countWords(value: string) {
  return normaliseText(value).split(" ").filter(Boolean).length;
}

function exactWordMatch(referenceText: string, recognizedText: string) {
  return normaliseText(referenceText) === normaliseText(recognizedText);
}

function applyCompletenessOverride(accuracy: number, completeness: number | null) {
  if (accuracy < 40) return 50;
  if (accuracy < 50) return 70;
  if (accuracy < 60) return 80;
  return completeness;
}

function estimateCompleteness(params: {
  referenceText: string;
  recognizedText: string;
  words: PronunciationScoreResult["words"];
}) {
  const referenceWords = normaliseText(params.referenceText).split(" ").filter(Boolean);
  if (referenceWords.length === 0) return 0;

  const spokenWordCount = params.words.filter((word) => word.word.trim().length > 0).length;
  if (spokenWordCount > 0) {
    return clampScore((spokenWordCount / referenceWords.length) * 100);
  }

  if (normaliseText(params.referenceText) === normaliseText(params.recognizedText)) {
    return 100;
  }

  return 0;
}

function averageDefinedScores(values: Array<number | null | undefined>) {
  const usable = values.filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value)
  );

  if (usable.length === 0) return 0;

  const total = usable.reduce((sum, value) => sum + value, 0);
  return clampScore(total / usable.length);
}

function buildErrorSummary(result: PronunciationScoreResult) {
  const weakWords = result.words.filter((word) => (word.accuracyScore ?? 100) < 70);

  if (result.evaluationMode === "word") {
    const targetWord = result.words[0]?.word || "this word";
    if (weakWords.length === 0) {
      return `${scoreLabel(result.score)} for this word. The overall score is the average of the available word-level metrics.`;
    }
    return `${scoreLabel(result.score)} for this word. Focus on ${targetWord} and repeat it in short, clear attempts. The overall score averages only the metrics that are available.`;
  }

  if (weakWords.length === 0) {
    return `${scoreLabel(result.score)} overall. Your pronunciation is close to the target. Keep practising for smoother fluency.`;
  }

  const weakList = weakWords.map((word) => word.word).join(", ");
  return `${scoreLabel(result.score)} overall. Focus on these words: ${weakList}. Slow down slightly and repeat them in short bursts.`;
}

export async function scorePronunciationFromWav(params: {
  wavPath: string;
  referenceText: string;
  locale?: string;
}) {
  const speechKey = process.env.AZURE_SPEECH_KEY;
  const speechRegion = process.env.AZURE_SPEECH_REGION;
  const locale = params.locale || process.env.APP_LOCALE || "en-GB";
  const localeLower = locale.toLowerCase();
  const isSingleWord = countWords(params.referenceText) === 1;
  const prosodySupported = localeLower === "en-us";

  if (!speechKey || !speechRegion) {
    throw new Error("Missing Azure Speech credentials. Please set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in .env.");
  }

  const speechConfig = SpeechSDK.SpeechConfig.fromSubscription(speechKey, speechRegion);
  speechConfig.speechRecognitionLanguage = locale;

  const pushStream = SpeechSDK.AudioInputStream.createPushStream();
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(params.wavPath)
      .on("data", (chunk) => {
        pushStream.write(chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength));
      })
      .on("end", () => {
        pushStream.close();
        resolve();
      })
      .on("error", reject);
  });

  const audioConfig = SpeechSDK.AudioConfig.fromStreamInput(pushStream);
  const recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);

  const pronunciationConfig = new SpeechSDK.PronunciationAssessmentConfig(
    params.referenceText,
    SpeechSDK.PronunciationAssessmentGradingSystem.HundredMark,
    SpeechSDK.PronunciationAssessmentGranularity.Word,
    true
  );

  pronunciationConfig.enableProsodyAssessment = prosodySupported;
  pronunciationConfig.applyTo(recognizer);

  const recognitionResult = await new Promise<SpeechSDK.SpeechRecognitionResult>((resolve, reject) => {
    recognizer.recognizeOnceAsync(
      (result) => resolve(result),
      (error) => reject(error)
    );
  }).finally(() => {
    recognizer.close();
  });

  if (recognitionResult.reason !== SpeechSDK.ResultReason.RecognizedSpeech) {
    throw new Error(`Speech was not recognized. Azure returned reason code ${recognitionResult.reason}.`);
  }

  const assessment = SpeechSDK.PronunciationAssessmentResult.fromResult(recognitionResult);
  const rawJson = recognitionResult.properties.getProperty(SpeechSDK.PropertyId.SpeechServiceResponse_JsonResult) || "{}";
  const raw = JSON.parse(rawJson);
  const nbest = raw?.NBest?.[0];
  const topAssessment = nbest?.PronunciationAssessment ?? {};

  const words = Array.isArray(nbest?.Words)
    ? nbest.Words.map((item: any) => ({
        word: String(item.Word ?? ""),
        accuracyScore:
          typeof item?.PronunciationAssessment?.AccuracyScore === "number"
            ? item.PronunciationAssessment.AccuracyScore
            : null,
        errorType:
          typeof item?.PronunciationAssessment?.ErrorType === "string"
            ? item.PronunciationAssessment.ErrorType
            : null
      }))
    : [];

  const recognizedText = recognitionResult.text?.replace(/[.?!]$/g, "") ?? nbest?.Lexical ?? "";
  const accuracy = clampScore(
    pickNumber(
      topAssessment.AccuracyScore,
      assessment.accuracyScore,
      words[0]?.accuracyScore,
      0
    ) ?? 0
  );

  const completenessFallback = estimateCompleteness({
    referenceText: params.referenceText,
    recognizedText,
    words
  });

  let fluency: number | null = null;
  let completeness: number | null = null;
  let prosody: number | null = null;
  const evaluationMode: PronunciationScoreResult["evaluationMode"] = isSingleWord ? "word" : "phrase";

  if (isSingleWord) {
    completeness = exactWordMatch(params.referenceText, recognizedText) ? 100 : 0;
    completeness = applyCompletenessOverride(accuracy, completeness);
  } else {
    const fluencyRaw = pickNumber(topAssessment.FluencyScore, assessment.fluencyScore);
    fluency = typeof fluencyRaw === "number" ? clampScore(fluencyRaw) : null;

    const completenessRaw = pickNumber(
      topAssessment.CompletenessScore,
      assessment.completenessScore,
      completenessFallback
    );
    completeness = typeof completenessRaw === "number" ? clampScore(completenessRaw) : null;
    completeness = applyCompletenessOverride(accuracy, completeness);

    if (prosodySupported) {
      const prosodyRaw = pickNumber(topAssessment.ProsodyScore, assessment.prosodyScore);
      prosody = typeof prosodyRaw === "number" ? clampScore(prosodyRaw) : null;
    }
  }

  const score = averageDefinedScores([accuracy, fluency, completeness, prosody]);

  const scoringNote = isSingleWord
    ? "Single-word mode averages the available metrics. Completeness is overridden by Accuracy bands: <40 => 50, <50 => 70, <60 => 80."
    : prosodySupported
      ? "Phrase mode averages every metric that has a numeric value. Completeness is overridden by Accuracy bands: <40 => 50, <50 => 70, <60 => 80, before averaging."
      : "Phrase mode averages every metric that has a numeric value. Prosody is omitted for this locale when Azure does not support it. Completeness is overridden by Accuracy bands: <40 => 50, <50 => 70, <60 => 80, before averaging.";

  const result: PronunciationScoreResult = {
    recognizedText,
    score,
    accuracy,
    fluency,
    completeness,
    prosody,
    errorSummary: "",
    evaluationMode,
    scoringNote,
    words,
    rawJson
  };

  result.errorSummary = buildErrorSummary(result);
  return result;
}
