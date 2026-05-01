"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Folder = {
  id: string;
  name: string;
  description: string | null;
  _count?: { vocabItems: number };
};

type VocabItem = {
  id: string;
  folderId: string;
  word: string;
  ipa: string | null;
  meaning: string | null;
  exampleSentence: string | null;
  locale: string;
  _count?: { attempts: number };
};

type DictionaryLookupResult = {
  word: string;
  ipa: string;
  meaning: string;
  exampleSentence: string;
};

const emptyVocab = {
  word: "",
  ipa: "",
  meaning: "",
  exampleSentence: "",
  locale: "en-GB"
};

export function AdminManager() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");
  const [vocabItems, setVocabItems] = useState<VocabItem[]>([]);
  const [folderName, setFolderName] = useState("");
  const [folderDescription, setFolderDescription] = useState("");
  const [vocabForm, setVocabForm] = useState(emptyVocab);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingVocabId, setEditingVocabId] = useState<string | null>(null);
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [lookupMessage, setLookupMessage] = useState<string>("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const lastLookupWordRef = useRef<string>("");

  const selectedFolder = useMemo(
    () => folders.find((folder) => folder.id === selectedFolderId) ?? null,
    [folders, selectedFolderId]
  );

  async function loadFolders() {
    const response = await fetch("/api/folders", { cache: "no-store" });
    const data = await response.json();
    setFolders(data);

    if (data.length > 0 && !selectedFolderId) {
      setSelectedFolderId(data[0].id);
    }
  }

  async function loadVocab(folderId: string) {
    const response = await fetch(`/api/vocab?folderId=${folderId}`, { cache: "no-store" });
    const data = await response.json();
    setVocabItems(data);
  }

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await loadFolders();
      } catch {
        setError("Unable to load folders.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedFolderId) {
      setVocabItems([]);
      return;
    }

    loadVocab(selectedFolderId).catch(() => setError("Unable to load vocabulary."));
  }, [selectedFolderId]);

  async function fetchDictionaryDetails(word: string) {
    const cleanedWord = word.trim().toLowerCase();

    if (!cleanedWord) {
      return null;
    }

    if (lastLookupWordRef.current === cleanedWord && (vocabForm.ipa || vocabForm.meaning || vocabForm.exampleSentence)) {
      return null;
    }

    setLookupLoading(true);
    setLookupMessage("");

    try {
      const response = await fetch(`/api/dictionary?word=${encodeURIComponent(cleanedWord)}`, {
        cache: "no-store"
      });
      const data = (await response.json()) as DictionaryLookupResult | { error?: string };

      if (!response.ok) {
        setLookupMessage((data as { error?: string }).error || "Could not auto-fill this word.");
        return null;
      }

      const result = data as DictionaryLookupResult;
      setVocabForm((prev) => ({
        ...prev,
        ipa: result.ipa || prev.ipa,
        meaning: result.meaning || prev.meaning,
        exampleSentence: result.exampleSentence || prev.exampleSentence,
        locale: "en-GB"
      }));
      lastLookupWordRef.current = cleanedWord;
      setLookupMessage("Filled from dictionary API. You can still edit the fields before saving.");
      return result;
    } catch {
      setLookupMessage("Could not auto-fill this word right now.");
      return null;
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleFolderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const response = await fetch(editingFolderId ? `/api/folders/${editingFolderId}` : "/api/folders", {
      method: editingFolderId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: folderName, description: folderDescription })
    });

    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Unable to save folder.");
      return;
    }

    setMessage(editingFolderId ? "Folder updated." : "Folder created.");
    setFolderName("");
    setFolderDescription("");
    setEditingFolderId(null);
    await loadFolders();
    setSelectedFolderId(data.id);
  }

  async function handleFolderDelete(id: string) {
    setError("");
    setMessage("");

    const response = await fetch(`/api/folders/${id}`, { method: "DELETE" });
    const data = await response.json();

    if (!response.ok) {
      setError(data.error || "Unable to delete folder.");
      return;
    }

    setMessage("Folder deleted.");
    const remaining = folders.filter((folder) => folder.id !== id);
    setFolders(remaining);
    setSelectedFolderId(remaining[0]?.id ?? "");
    setVocabItems([]);
  }

  async function handleVocabSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLookupMessage("");

    if (!selectedFolderId) {
      setError("Please create a folder first.");
      return;
    }

    const cleanedWord = vocabForm.word.trim();

    if (!cleanedWord) {
      setError("Word is required.");
      return;
    }

    let nextForm = {
      ...vocabForm,
      word: cleanedWord,
      locale: "en-GB"
    };

    if (!editingVocabId && (!nextForm.ipa || !nextForm.meaning || !nextForm.exampleSentence)) {
      const lookup = await fetchDictionaryDetails(cleanedWord);
      if (lookup) {
        nextForm = {
          ...nextForm,
          ipa: lookup.ipa || nextForm.ipa,
          meaning: lookup.meaning || nextForm.meaning,
          exampleSentence: lookup.exampleSentence || nextForm.exampleSentence
        };
      }
    }

    const response = await fetch(editingVocabId ? `/api/vocab/${editingVocabId}` : "/api/vocab", {
      method: editingVocabId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        folderId: selectedFolderId,
        ...nextForm
      })
    });

    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Unable to save vocabulary item.");
      return;
    }

    setMessage(editingVocabId ? "Vocabulary updated." : "Vocabulary created.");
    setVocabForm(emptyVocab);
    setEditingVocabId(null);
    lastLookupWordRef.current = "";
    await Promise.all([loadFolders(), loadVocab(selectedFolderId)]);
  }

  async function handleVocabDelete(id: string) {
    setError("");
    setMessage("");

    const response = await fetch(`/api/vocab/${id}`, { method: "DELETE" });
    const data = await response.json();

    if (!response.ok) {
      setError(data.error || "Unable to delete vocabulary item.");
      return;
    }

    setMessage("Vocabulary deleted.");
    await Promise.all([loadFolders(), loadVocab(selectedFolderId)]);
  }

  if (loading) {
    return <div className="card">Loading admin workspace...</div>;
  }

  return (
    <div className="stack-lg">
      <section className="card">
        <p className="eyebrow">Admin workspace</p>
        <h2>Build learning folders and add your own words.</h2>
        <p className="muted maxw-lg">
          Every folder can represent one lesson, module, or topic. New words default to British English, and the app can auto-fill IPA,
          meaning, and an example sentence from a dictionary API.
        </p>
        {message ? <p className="notice success">{message}</p> : null}
        {error ? <p className="notice error">{error}</p> : null}
      </section>

      <section className="grid-2 admin-grid">
        <article className="card stack-md">
          <div className="section-head">
            <div>
              <h3>{editingFolderId ? "Edit folder" : "Create folder"}</h3>
              <p className="muted small">Use folders like Unit 1, IELTS Speaking, Business English, or Travel.</p>
            </div>
          </div>

          <form className="stack-sm" onSubmit={handleFolderSubmit}>
            <label className="field">
              <span>Folder name</span>
              <input value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="Unit 3 - Travel" />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                rows={3}
                value={folderDescription}
                onChange={(event) => setFolderDescription(event.target.value)}
                placeholder="Short description for the lesson"
              />
            </label>
            <div className="inline-actions">
              <button className="button primary" type="submit">
                {editingFolderId ? "Update folder" : "Create folder"}
              </button>
              {editingFolderId ? (
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    setEditingFolderId(null);
                    setFolderName("");
                    setFolderDescription("");
                  }}
                >
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>

          <div className="stack-sm">
            <h4>Existing folders</h4>
            {folders.length === 0 ? <p className="muted">No folders yet.</p> : null}
            {folders.map((folder) => (
              <div className={`list-row ${selectedFolderId === folder.id ? "active" : ""}`} key={folder.id}>
                <button className="ghost-button grow left" onClick={() => setSelectedFolderId(folder.id)}>
                  <strong>{folder.name}</strong>
                  <p className="muted small">{folder._count?.vocabItems ?? 0} words</p>
                </button>
                <div className="inline-actions compact">
                  <button
                    className="button tertiary"
                    type="button"
                    onClick={() => {
                      setEditingFolderId(folder.id);
                      setFolderName(folder.name);
                      setFolderDescription(folder.description ?? "");
                    }}
                  >
                    Edit
                  </button>
                  <button className="button danger" type="button" onClick={() => handleFolderDelete(folder.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="card stack-md">
          <div className="section-head">
            <div>
              <h3>{editingVocabId ? "Edit word" : "Add word to selected folder"}</h3>
              <p className="muted small">
                Selected folder: <strong>{selectedFolder?.name ?? "None"}</strong>
              </p>
            </div>
          </div>

          <form className="stack-sm" onSubmit={handleVocabSubmit}>
            <label className="field">
              <span>Word</span>
              <input
                value={vocabForm.word}
                onChange={(event) => {
                  const nextWord = event.target.value;
                  setVocabForm((prev) => ({
                    ...prev,
                    word: nextWord,
                    ...(lastLookupWordRef.current !== nextWord.trim().toLowerCase()
                      ? { ipa: "", meaning: "", exampleSentence: "" }
                      : {})
                  }));
                  setLookupMessage("");
                }}
                onBlur={() => {
                  if (!editingVocabId && vocabForm.word.trim()) {
                    void fetchDictionaryDetails(vocabForm.word);
                  }
                }}
                placeholder="schedule"
              />
            </label>
            <p className="muted small">Type a word, then click outside the input. The app auto-fills the dictionary fields for you.</p>
            {lookupLoading ? <p className="notice">Looking up dictionary data...</p> : null}
            {lookupMessage ? <p className="notice">{lookupMessage}</p> : null}
            <label className="field">
              <span>IPA</span>
              <input
                value={vocabForm.ipa}
                onChange={(event) => setVocabForm((prev) => ({ ...prev, ipa: event.target.value }))}
                placeholder="/ˈʃedjuːl/"
              />
            </label>
            <label className="field">
              <span>Meaning</span>
              <input
                value={vocabForm.meaning}
                onChange={(event) => setVocabForm((prev) => ({ ...prev, meaning: event.target.value }))}
                placeholder="a plan of activities"
              />
            </label>
            <label className="field">
              <span>Example sentence</span>
              <textarea
                rows={3}
                value={vocabForm.exampleSentence}
                onChange={(event) => setVocabForm((prev) => ({ ...prev, exampleSentence: event.target.value }))}
                placeholder="My schedule is full this week."
              />
            </label>
            <p className="muted small">Locale is fixed to <strong>en-GB</strong> for this app.</p>
            <div className="inline-actions">
              <button className="button primary" type="submit" disabled={lookupLoading}>
                {editingVocabId ? "Update word" : "Save word"}
              </button>
              {!editingVocabId ? (
                <button
                  className="button secondary"
                  type="button"
                  disabled={lookupLoading || !vocabForm.word.trim()}
                  onClick={() => void fetchDictionaryDetails(vocabForm.word)}
                >
                  Auto-fill now
                </button>
              ) : null}
              {editingVocabId ? (
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    setEditingVocabId(null);
                    setVocabForm(emptyVocab);
                    setLookupMessage("");
                    lastLookupWordRef.current = "";
                  }}
                >
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>

          <div className="stack-sm">
            <h4>Words in this folder</h4>
            {!selectedFolderId ? <p className="muted">Choose or create a folder first.</p> : null}
            {selectedFolderId && vocabItems.length === 0 ? <p className="muted">This folder is empty.</p> : null}
            {vocabItems.map((item) => (
              <div className="card subtle" key={item.id}>
                <div className="list-row top">
                  <div>
                    <strong>{item.word}</strong>
                    <p className="muted small">{item.ipa || "No IPA yet"}</p>
                  </div>
                  <div className="inline-actions compact">
                    <button
                      className="button tertiary"
                      type="button"
                      onClick={() => {
                        setEditingVocabId(item.id);
                        setVocabForm({
                          word: item.word,
                          ipa: item.ipa ?? "",
                          meaning: item.meaning ?? "",
                          exampleSentence: item.exampleSentence ?? "",
                          locale: item.locale
                        });
                        setLookupMessage("");
                        lastLookupWordRef.current = item.word.trim().toLowerCase();
                      }}
                    >
                      Edit
                    </button>
                    <button className="button danger" type="button" onClick={() => handleVocabDelete(item.id)}>
                      Delete
                    </button>
                  </div>
                </div>
                <p className="muted small">Meaning: {item.meaning || "-"}</p>
                <p className="muted small">Example: {item.exampleSentence || "-"}</p>
                <p className="muted small">Attempts: {item._count?.attempts ?? 0}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
