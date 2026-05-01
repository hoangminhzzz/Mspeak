"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

type Folder = {
  id: string;
  name: string;
  description: string | null;
  wordCount?: number;
  addedAt?: string;
};

type VocabItem = {
  id: string;
  word: string;
  ipa: string | null;
  meaning: string | null;
  exampleSentence: string | null;
  locale: string;
};

type ScoreResult = {
  attemptId: string;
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
};

type SessionWordResult = {
  vocabId: string;
  word: string;
  ipa: string | null;
  meaning: string | null;
  exampleSentence: string | null;
  attempts: ScoreResult[];
};

type HistoryWordDetail = {
  vocabId: string;
  word: string;
  ipa: string | null;
  meaning: string | null;
  exampleSentence: string | null;
  score: number | null;
  accuracy: number | null;
  fluency: number | null;
  completeness: number | null;
  prosody: number | null;
  attempts: Array<number | null>;
};

type FolderSummaryHistoryItem = {
  id: string;
  folderId: string;
  overall: number | null;
  accuracy: number | null;
  fluency: number | null;
  completeness: number | null;
  prosody: number | null;
  wordsFinished: number;
  totalWords: number;
  createdAt: string;
  details: HistoryWordDetail[];
};

const MAX_ATTEMPTS_PER_WORD = 3;
const MIN_RECORDING_MS = 700;

function average(values: Array<number | null | undefined>) {
  const nums = values.filter((value): value is number => typeof value === "number" && !Number.isNaN(value));
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((sum, value) => sum + value, 0) / nums.length);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function scoreClass(score: number) {
  if (score >= 85) return "excellent";
  if (score >= 70) return "good";
  if (score >= 55) return "fair";
  return "weak";
}

function scoreLabel(score: number) {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 55) return "Fair";
  return "Needs work";
}

function bestAttemptForWord(item: SessionWordResult) {
  if (item.attempts.length === 0) return null;
  return [...item.attempts].sort((a, b) => b.score - a.score)[0];
}

function pickSupportedMimeType() {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4"
  ];

  for (const type of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }

  return "";
}

function filenameForMimeType(type: string) {
  if (type.includes("ogg")) return "attempt.ogg";
  if (type.includes("mp4")) return "attempt.mp4";
  return "attempt.webm";
}

function Metric({
  label,
  value,
  notAvailableLabel = "N/A"
}: {
  label: string;
  value: number | null;
  notAvailableLabel?: string;
}) {
  return (
    <div className="metric-card">
      <span className="muted small">{label}</span>
      <strong>{typeof value === "number" ? `${value}%` : notAvailableLabel}</strong>
    </div>
  );
}

function AttemptPill({ index, score }: { index: number; score?: number | null }) {
  return (
    <div className={`score-pill ${typeof score === "number" ? scoreClass(score) : ""}`}>
      {typeof score === "number" ? `Try ${index + 1}: ${score}` : `Try ${index + 1}`}
    </div>
  );
}

function HistoryCard({
  item,
  selected,
  onSelect
}: {
  item: FolderSummaryHistoryItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const score = Math.round(item.overall ?? 0);

  return (
    <button
      className={`card subtle stack-sm history-card ${selected ? "history-card-selected" : ""}`}
      onClick={onSelect}
      type="button"
    >
      <div className="list-row top">
        <div>
          <strong>{formatDate(item.createdAt)}</strong>
          <p className="muted small">
            {item.wordsFinished} / {item.totalWords} words completed
          </p>
        </div>
        <div className={`score-pill ${scoreClass(score)}`}>{score}%</div>
      </div>
      <div className="metrics-grid">
        <Metric label="Accuracy" value={item.accuracy} />
        <Metric label="Fluency" value={item.fluency} />
        <Metric label="Completeness" value={item.completeness} />
        <Metric label="Prosody" value={item.prosody} />
      </div>
    </button>
  );
}

function HistoryDetails({ item }: { item: FolderSummaryHistoryItem }) {
  return (
    <section className="card stack-md">
      <div className="list-row top">
        <div>
          <p className="eyebrow">Saved folder summary</p>
          <h3>{formatDate(item.createdAt)}</h3>
          <p className="muted small">
            {item.wordsFinished} / {item.totalWords} words completed
          </p>
        </div>
        <div className={`score-circle ${scoreClass(Math.round(item.overall ?? 0))}`}>{Math.round(item.overall ?? 0)}%</div>
      </div>

      <div className="metrics-grid">
        <Metric label="Accuracy" value={item.accuracy} />
        <Metric label="Fluency" value={item.fluency} />
        <Metric label="Completeness" value={item.completeness} />
        <Metric label="Prosody" value={item.prosody} />
      </div>

      <div className="stack-sm">
        <h4>Best result by word</h4>
        {item.details.length === 0 ? <p className="muted">No saved word details.</p> : null}
        {item.details.map((detail) => (
          <div className="card subtle stack-sm" key={detail.vocabId}>
            <div className="list-row top">
              <div>
                <strong>{detail.word}</strong>
                {detail.ipa ? <p className="muted small">{detail.ipa}</p> : null}
                <p className="muted small">{detail.meaning || "-"}</p>
              </div>
              <div className={`score-pill ${scoreClass(Math.round(detail.score ?? 0))}`}>
                {typeof detail.score === "number" ? `${detail.score}%` : "Skipped"}
              </div>
            </div>

            <div className="inline-actions wrap">
              {Array.from({ length: MAX_ATTEMPTS_PER_WORD }).map((_, index) => (
                <AttemptPill key={index} index={index} score={detail.attempts[index]} />
              ))}
            </div>

            <p className="muted small">Example: {detail.exampleSentence || "-"}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function PracticeStudio() {
  const searchParams = useSearchParams();
  const requestedFolderId = searchParams.get("folderId") || "";

  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [vocabItems, setVocabItems] = useState<VocabItem[]>([]);

  const [stage, setStage] = useState<"setup" | "practice" | "summary">("setup");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionResults, setSessionResults] = useState<Record<string, SessionWordResult>>({});
  const [latestResult, setLatestResult] = useState<ScoreResult | null>(null);

  const [summaryHistory, setSummaryHistory] = useState<FolderSummaryHistoryItem[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [summarySaved, setSummarySaved] = useState(false);

  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Choose one of your folders and start your lesson.");
  const [requestedFolderCandidate, setRequestedFolderCandidate] = useState<Folder | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef<number>(0);

  const currentWord = useMemo(() => {
    if (stage !== "practice") return null;
    return vocabItems[currentIndex] ?? null;
  }, [currentIndex, stage, vocabItems]);

  const currentWordResult = currentWord ? sessionResults[currentWord.id] : null;
  const currentAttemptCount = currentWordResult?.attempts.length ?? 0;

  const sessionWordList = useMemo(
    () =>
      vocabItems
        .map((item) => sessionResults[item.id])
        .filter((value): value is SessionWordResult => Boolean(value)),
    [sessionResults, vocabItems]
  );

  const summary = useMemo(() => {
    const bestAttempts = sessionWordList
      .map(bestAttemptForWord)
      .filter((value): value is ScoreResult => Boolean(value));

    return {
      wordsFinished: sessionWordList.length,
      overall: average(bestAttempts.map((item) => item.score)),
      accuracy: average(bestAttempts.map((item) => item.accuracy)),
      fluency: average(bestAttempts.map((item) => item.fluency)),
      completeness: average(bestAttempts.map((item) => item.completeness)),
      prosody: average(bestAttempts.map((item) => item.prosody))
    };
  }, [sessionWordList]);

  const summaryDetails = useMemo<HistoryWordDetail[]>(() => {
    return vocabItems.map((item) => {
      const sessionItem = sessionResults[item.id];
      const bestAttempt = sessionItem ? bestAttemptForWord(sessionItem) : null;

      return {
        vocabId: item.id,
        word: item.word,
        ipa: item.ipa,
        meaning: item.meaning,
        exampleSentence: item.exampleSentence,
        score: bestAttempt?.score ?? null,
        accuracy: bestAttempt?.accuracy ?? null,
        fluency: bestAttempt?.fluency ?? null,
        completeness: bestAttempt?.completeness ?? null,
        prosody: bestAttempt?.prosody ?? null,
        attempts: Array.from({ length: MAX_ATTEMPTS_PER_WORD }).map((_, index) => sessionItem?.attempts[index]?.score ?? null)
      };
    });
  }, [sessionResults, vocabItems]);

  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId) ?? null;
  const selectedHistoryItem =
    summaryHistory.find((item) => item.id === selectedHistoryId) ?? summaryHistory[0] ?? null;
  const totalWords = vocabItems.length;
  const progressPercent =
    totalWords === 0 ? 0 : Math.round(((currentIndex + (stage === "summary" ? 1 : 0)) / totalWords) * 100);

  async function loadFolders() {
  const [myFoldersRes, catalogRes] = await Promise.all([
    fetch("/api/my-folders", { cache: "no-store" }),
    fetch("/api/folders", { cache: "no-store" })
  ]);

  const [myFoldersData, catalogData] = await Promise.all([
    myFoldersRes.json(),
    catalogRes.json()
  ]);

  if (!myFoldersRes.ok) {
    throw new Error(myFoldersData.error || "Unable to load your folders.");
  }

  if (!catalogRes.ok) {
    throw new Error(catalogData.error || "Unable to load folder catalog.");
  }

  setFolders(myFoldersData);

  const requestedInMine =
    requestedFolderId &&
    myFoldersData.some((folder: Folder) => folder.id === requestedFolderId);

  if (requestedInMine) {
    setRequestedFolderCandidate(null);
    setSelectedFolderId(requestedFolderId);
    return;
  }

  if (requestedFolderId) {
    const foundInCatalog =
      catalogData.find((folder: Folder) => folder.id === requestedFolderId) ?? null;

    setRequestedFolderCandidate(foundInCatalog);

    if (!selectedFolderId) {
      setSelectedFolderId(myFoldersData[0]?.id || "");
    }
    return;
  }

  setRequestedFolderCandidate(null);

  if (!selectedFolderId) {
    setSelectedFolderId(myFoldersData[0]?.id || "");
  }
}

async function addRequestedFolderToMyAccount() {
  if (!requestedFolderCandidate) return;

  setError("");
  setStatus("Adding folder to your account...");

  try {
    const response = await fetch("/api/my-folders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ folderId: requestedFolderCandidate.id })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to add folder.");
    }

    setFolders((current) => {
      if (current.some((folder) => folder.id === data.id)) return current;
      return [...current, data];
    });

    setSelectedFolderId(data.id);
    setRequestedFolderCandidate(null);
    setStatus("Folder added. You can start practice now.");
  } catch (err) {
    setError(err instanceof Error ? err.message : "Unable to add folder.");
    setStatus("Unable to add folder.");
  }
}

  async function loadVocab(folderId: string) {
    const response = await fetch(`/api/vocab?folderId=${folderId}`, { cache: "no-store" });
    const data = await response.json();
    setVocabItems(data);
  }

  async function loadSummaryHistory(folderId: string) {
    const response = await fetch(`/api/folder-summaries?folderId=${folderId}&limit=12`, { cache: "no-store" });
    const data = await response.json();
    setSummaryHistory(data);
    setSelectedHistoryId((current) => current || data[0]?.id || "");
    setHistoryLoaded(true);
  }

  useEffect(() => {
    loadFolders().catch((err) => {
      setError(err instanceof Error ? err.message : "Unable to load your folders.");
    });

    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, []);

  useEffect(() => {
    if (!selectedFolderId) return;

    setError("");
    setLatestResult(null);
    setStage("setup");
    setCurrentIndex(0);
    setSessionResults({});
    setSummarySaved(false);
    setStatus("Choose one of your folders and start your lesson.");
    setHistoryLoaded(false);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl("");
    }

    Promise.all([loadVocab(selectedFolderId), loadSummaryHistory(selectedFolderId)]).catch(() => {
      setError("Unable to load folder data.");
    });
  }, [selectedFolderId]);

  useEffect(() => {
    async function saveHistorySnapshot() {
      if (!selectedFolderId || summarySaved || stage !== "summary" || sessionWordList.length === 0) return;

      try {
        const response = await fetch("/api/folder-summaries", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            folderId: selectedFolderId,
            overall: summary.overall,
            accuracy: summary.accuracy,
            fluency: summary.fluency,
            completeness: summary.completeness,
            prosody: summary.prosody,
            wordsFinished: summary.wordsFinished,
            totalWords,
            details: summaryDetails
          })
        });

        const saved = await response.json();
        if (!response.ok) {
          throw new Error(saved.error || "Unable to save folder summary.");
        }

        setSummaryHistory((current) => [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 12));
        setSelectedHistoryId(saved.id);
        setSummarySaved(true);
      } catch {}
    }

    saveHistorySnapshot();
  }, [selectedFolderId, stage, summary, summaryDetails, summarySaved, sessionWordList.length, totalWords]);

  function speakCurrentWord() {
    if (!currentWord || !("speechSynthesis" in window)) return;

    const utterance = new SpeechSynthesisUtterance(currentWord.word);
    utterance.lang = currentWord.locale || "en-GB";

    const voices = window.speechSynthesis.getVoices();
    const britishVoice =
      voices.find((voice) => voice.lang.toLowerCase() === "en-gb") ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith("en-gb"));

    if (britishVoice) {
      utterance.voice = britishVoice;
    }

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  function startLesson() {
    if (vocabItems.length === 0) {
      setError("This folder has no words yet.");
      return;
    }

    setError("");
    setStage("practice");
    setCurrentIndex(0);
    setLatestResult(null);
    setSessionResults({});
    setSummarySaved(false);
    setStatus("Tap the speaker icon to hear the word, then record your voice.");
  }

  function goToSummary() {
    setStage("summary");
    setStatus("Lesson complete.");
    setRecording(false);
  }

  function moveToNextWord() {
    if (currentIndex >= vocabItems.length - 1) {
      goToSummary();
      return;
    }

    setCurrentIndex((value) => value + 1);
    setLatestResult(null);
    setStatus("Next word ready. Tap the speaker icon to hear it, then record.");
  }

  function skipCurrentWord() {
    if (recording || submitting || !currentWord) return;

    setError("");
    setLatestResult(null);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl("");
    }

    if (currentIndex >= vocabItems.length - 1) {
      setStatus(`Skipped ${currentWord.word}. Preparing folder summary...`);
      window.setTimeout(goToSummary, 300);
    } else {
      setStatus(`Skipped ${currentWord.word}. Moving to the next word...`);
      window.setTimeout(moveToNextWord, 300);
    }
  }

  function storeAttemptResult(word: VocabItem, result: ScoreResult) {
    const nextAttemptCount = (sessionResults[word.id]?.attempts.length ?? 0) + 1;

    setSessionResults((current) => {
      const existing = current[word.id] ?? {
        vocabId: word.id,
        word: word.word,
        ipa: word.ipa,
        meaning: word.meaning,
        exampleSentence: word.exampleSentence,
        attempts: []
      };

      return {
        ...current,
        [word.id]: {
          ...existing,
          attempts: [...existing.attempts, result]
        }
      };
    });

    return nextAttemptCount;
  }

  async function submitAttempt(blob: Blob) {
    if (!currentWord) {
      setError("No active word to score.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setStatus(`Scoring attempt ${currentAttemptCount + 1}/${MAX_ATTEMPTS_PER_WORD}...`);

      const formData = new FormData();
      formData.append("vocabItemId", currentWord.id);
      formData.append("audio", blob, filenameForMimeType(blob.type));

      const response = await fetch("/api/attempts/score", {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to score attempt.");
      }

      if (!data.recognizedText && Number(data.accuracy ?? 0) === 0 && (!data.words || data.words.length === 0)) {
        throw new Error("No speech was detected. Please record again and speak right after you press Start.");
      }

      setLatestResult(data);

      const nextAttemptCount = storeAttemptResult(currentWord, data);

      if (nextAttemptCount >= MAX_ATTEMPTS_PER_WORD) {
        if (currentIndex >= vocabItems.length - 1) {
          setStatus("Final word completed. Preparing your folder summary...");
          window.setTimeout(goToSummary, 700);
        } else {
          setStatus(`3/3 attempts finished for ${currentWord.word}. Moving to the next word...`);
          window.setTimeout(moveToNextWord, 700);
        }
      } else {
        const remaining = MAX_ATTEMPTS_PER_WORD - nextAttemptCount;
        setStatus(
          `Attempt ${nextAttemptCount}/${MAX_ATTEMPTS_PER_WORD} saved. You have ${remaining} more ${
            remaining === 1 ? "try" : "tries"
          } for this word.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to score attempt.");
      setStatus("Scoring failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function startRecording() {
    if (!currentWord || recording || submitting) return;

    setError("");
    setLatestResult(null);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl("");
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    setStatus("Requesting microphone access...");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      streamRef.current = stream;
      chunksRef.current = [];
      recordingStartedAtRef.current = Date.now();

      const mimeType = pickSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.onerror = () => {
        setRecording(false);
        setError("Recording failed. Please try again.");
        setStatus("Recording failed.");
      };

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        setRecording(false);

        const recordedMs = Date.now() - recordingStartedAtRef.current;
        const totalChunkBytes = chunksRef.current.reduce((sum, chunk) => sum + chunk.size, 0);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" });

        stream.getTracks().forEach((track) => track.stop());

        if (recordedMs < MIN_RECORDING_MS) {
          setError("Recording was too short. Hold the button a bit longer, then stop after you speak.");
          setStatus("Recording too short.");
          chunksRef.current = [];
          return;
        }

        if (blob.size === 0 || totalChunkBytes === 0) {
          setError("No audio was captured. Check mic permission, speak louder, and wait 1 second before pressing stop.");
          setStatus("No audio captured.");
          chunksRef.current = [];
          return;
        }

        const nextUrl = URL.createObjectURL(blob);
        setAudioUrl(nextUrl);
        chunksRef.current = [];

        setStatus("Recording captured. Sending for scoring...");
        await submitAttempt(blob);
      };

      recorder.start(250);
      setRecording(true);
      setStatus(`Recording ${currentWord.word}... speak now, then press stop.`);
    } catch (err) {
      setRecording(false);
      setError(err instanceof Error ? err.message : "Microphone access failed.");
      setStatus("Microphone access failed.");
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;

    setStatus("Stopping recorder...");

    try {
      recorder.requestData();
    } catch {}

    window.setTimeout(() => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
    }, 120);
  }

  return (
    <div className="stack-lg">
      {stage === "setup" ? (

        
        <>
        {requestedFolderCandidate ? (
          <section className="card stack-md">
            <p className="eyebrow">Folder link</p>
            <h3>{requestedFolderCandidate.name}</h3>
            <p className="muted">
              This folder is not in your account yet. Add it first to practise and save history.
            </p>
            {requestedFolderCandidate.description ? (
              <p className="muted small">{requestedFolderCandidate.description}</p>
            ) : null}

            <div className="inline-actions wrap">
              <button
                className="button primary"
                type="button"
                onClick={addRequestedFolderToMyAccount}
              >
                Add to my folders
              </button>

              <a className="button secondary" href="/">
                Back to Home
              </a>
            </div>
          </section>
        ) : null}
          <section className="card stack-md">
            <p className="eyebrow">Practice lesson</p>
            <h2>Choose one of your folders and start.</h2>
            <p className="muted">
              Only folders that you added on the home page appear here. Use the folder links on Home for faster access.
            </p>

            <label className="field">
              <span>My folders</span>
              <select value={selectedFolderId} onChange={(event) => setSelectedFolderId(event.target.value)}>
                {folders.length === 0 ? <option value="">No folders added yet</option> : null}
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="card subtle stack-sm">
              <div className="list-row">
                <div>
                  <strong>{selectedFolder?.name || "No folder selected"}</strong>
                  <p className="muted small">{selectedFolder?.description || "No description"}</p>
                  <p className="muted small">{vocabItems.length} words ready in this folder</p>
                </div>
                <div className={`score-pill ${vocabItems.length > 0 ? "good" : "weak"}`}>{vocabItems.length}</div>
              </div>
            </div>

            {error ? <p className="notice error">{error}</p> : null}

            <div className="inline-actions wrap">
              <button className="button primary" type="button" onClick={startLesson} disabled={vocabItems.length === 0}>
                Start practice
              </button>
              <a className="button secondary" href="/">
                Go to Home
              </a>
            </div>
          </section>

          <section className="card stack-md">
            <div className="list-row top">
              <div>
                <p className="eyebrow">Folder summary history</p>
                <h3>{selectedFolder?.name || "Select a folder"}</h3>
              </div>
              <div className={`score-pill ${historyLoaded && summaryHistory.length > 0 ? "good" : "weak"}`}>
                {summaryHistory.length}
              </div>
            </div>

            {!historyLoaded ? <p className="muted">Loading summary history...</p> : null}
            {historyLoaded && summaryHistory.length === 0 ? (
              <p className="muted">No saved summaries yet. Finish a lesson to create the first history entry.</p>
            ) : null}

            {summaryHistory.length > 0 ? (
              <div className="stack-sm">
                {summaryHistory.map((item) => (
                  <HistoryCard
                    key={item.id}
                    item={item}
                    selected={item.id === selectedHistoryItem?.id}
                    onSelect={() => setSelectedHistoryId(item.id)}
                  />
                ))}
              </div>
            ) : null}
          </section>

          {selectedHistoryItem ? <HistoryDetails item={selectedHistoryItem} /> : null}
        </>
      ) : null}

      {stage === "practice" && currentWord ? (
        <div className="stack-lg">
          <section className="card stack-md">
            <div className="list-row top">
              <div>
                <p className="eyebrow">Now practising</p>
                <h2>{selectedFolder?.name || "Lesson"}</h2>
                <p className="muted small">
                  Word {currentIndex + 1} / {totalWords} • Attempt {Math.min(currentAttemptCount + 1, MAX_ATTEMPTS_PER_WORD)} / {MAX_ATTEMPTS_PER_WORD}
                </p>
              </div>
              <div className={`score-pill ${scoreClass(summary.overall)}`}>{progressPercent}%</div>
            </div>

            <div className="card subtle stack-sm">
              <button className="button ghost practice-word-button" type="button" onClick={speakCurrentWord}>
              <div className="practice-word-head">
                <div className="practice-word-copy">
                  <span className="practice-word-text">{currentWord.word}</span>
                  {currentWord.ipa ? <span className="practice-word-ipa">{currentWord.ipa}</span> : null}
                </div>

                <span
                  aria-label="Play pronunciation"
                  title="Play pronunciation"
                  className="score-pill practice-speaker"
                >
                  🔊
                </span>
              </div>
            </button>
            </div>

            <div className="stack-sm">
              <p className="muted">{status}</p>
              {error ? <p className="notice error">{error}</p> : null}

              <div className="inline-actions wrap">
                {!recording ? (
                  <>
                    <button className="button primary" type="button" onClick={startRecording} disabled={submitting}>
                      {submitting ? "Scoring..." : "Start recording"}
                    </button>
                    <button className="button secondary" type="button" onClick={skipCurrentWord} disabled={submitting}>
                      Skip word
                    </button>
                  </>
                ) : (
                  <button className="button danger" type="button" onClick={stopRecording} disabled={submitting}>
                    Stop & score
                  </button>
                )}
              </div>

              <div className="inline-actions wrap">
                {Array.from({ length: MAX_ATTEMPTS_PER_WORD }).map((_, index) => (
                  <AttemptPill key={index} index={index} score={currentWordResult?.attempts[index]?.score} />
                ))}
              </div>

              {audioUrl ? (
                <div className="stack-sm">
                  <audio controls src={audioUrl} />
                  <p className="muted small">Keep each recording short and stop immediately after speaking.</p>
                </div>
              ) : null}
            </div>
          </section>

          <section className="card stack-md">
            <h3>Latest result</h3>
            {!latestResult ? <p className="muted">Finish one recording to see the score for this word.</p> : null}

            {latestResult ? (
              <div className="stack-md">
                <div className="list-row score-summary">
                  <div>
                    <p className="muted small">Recognized text</p>
                    <strong>{latestResult.recognizedText || "(empty)"}</strong>
                    <p className="muted small">{scoreLabel(latestResult.score)}</p>
                  </div>
                  <div className={`score-circle ${scoreClass(latestResult.score)}`}>{latestResult.score}%</div>
                </div>

                <div className="card subtle stack-sm">
                  <div className="card subtle">
                    <p className="muted tiny">Meaning</p>
                    <p>{currentWord.meaning || "-"}</p>
                  </div>
                  <div className="card subtle">
                    <p className="muted tiny">Example sentence</p>
                    <p>{currentWord.exampleSentence || "-"}</p>
                  </div>
                </div>

                <div className="metrics-grid">
                  <Metric label="Accuracy" value={latestResult.accuracy} />
                  <Metric label="Fluency" value={latestResult.fluency} />
                  <Metric label="Completeness" value={latestResult.completeness} />
                  <Metric label="Prosody" value={latestResult.prosody} />
                </div>

                <div className="card subtle">
                  <h4>Feedback</h4>
                  <p className="muted">{latestResult.errorSummary || latestResult.scoringNote}</p>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {stage === "summary" ? (
        <div className="stack-lg">
          <section className="card stack-md">
            <p className="eyebrow">Folder summary</p>
            <h2>{selectedFolder?.name || "Completed lesson"}</h2>

            <div className="list-row score-summary">
              <div>
                <p className="muted small">Words completed</p>
                <strong>{summary.wordsFinished} / {totalWords}</strong>
                <p className="muted small">Best attempt from each word is used in the final summary.</p>
              </div>
              <div className={`score-circle ${scoreClass(summary.overall)}`}>{summary.overall}%</div>
            </div>

            <div className="metrics-grid">
              <Metric label="Accuracy" value={summary.accuracy} />
              <Metric label="Fluency" value={summary.fluency || null} />
              <Metric label="Completeness" value={summary.completeness} />
              <Metric label="Prosody" value={summary.prosody || null} />
            </div>

            <div className="inline-actions wrap">
              <button className="button primary" type="button" onClick={startLesson}>
                Practice this folder again
              </button>
              <a className="button secondary" href="/">
                Back to Home
              </a>
              <button className="button secondary" type="button" onClick={() => setStage("setup")}>
                View history
              </button>
            </div>
          </section>

          <section className="card stack-md">
            <div className="list-row top">
              <div>
                <p className="eyebrow">Saved history</p>
                <h3>{selectedFolder?.name || "Folder"}</h3>
              </div>
              <div className={`score-pill ${summaryHistory.length > 0 ? "good" : "weak"}`}>{summaryHistory.length}</div>
            </div>

            {summaryHistory.length === 0 ? <p className="muted">This summary will appear in history after it is saved.</p> : null}

            {summaryHistory.length > 0 ? (
              <div className="stack-sm">
                {summaryHistory.map((item) => (
                  <HistoryCard
                    key={item.id}
                    item={item}
                    selected={item.id === selectedHistoryItem?.id}
                    onSelect={() => setSelectedHistoryId(item.id)}
                  />
                ))}
              </div>
            ) : null}
          </section>

          {selectedHistoryItem ? <HistoryDetails item={selectedHistoryItem} /> : null}
        </div>
      ) : null}
    </div>
  );
}
