"use client";

import { useEffect, useMemo, useState } from "react";

type FolderCatalogItem = {
  id: string;
  name: string;
  description: string | null;
};

type MyFolderItem = {
  id: string;
  name: string;
  description: string | null;
  wordCount: number;
  addedAt?: string;
};

function folderLink(folderId: string) {
  return `/practice?folderId=${folderId}`;
}

export function FolderLibrary() {
  const [catalog, setCatalog] = useState<FolderCatalogItem[]>([]);
  const [myFolders, setMyFolders] = useState<MyFolderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyFolderId, setBusyFolderId] = useState("");
  const [error, setError] = useState("");

  const myFolderMap = useMemo(() => new Map(myFolders.map((item) => [item.id, item])), [myFolders]);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [catalogRes, myRes] = await Promise.all([
        fetch("/api/folders", { cache: "no-store" }),
        fetch("/api/my-folders", { cache: "no-store" })
      ]);

      const [catalogData, myData] = await Promise.all([catalogRes.json(), myRes.json()]);

      if (!catalogRes.ok) {
        throw new Error(catalogData.error || "Unable to load folders.");
      }

      if (!myRes.ok) {
        throw new Error(myData.error || "Unable to load your folders.");
      }

      setCatalog(catalogData);
      setMyFolders(myData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load folders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function addFolder(folderId: string) {
    setBusyFolderId(folderId);
    setError("");

    try {
      const response = await fetch("/api/my-folders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ folderId })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to add folder.");
      }

      setMyFolders((current) => {
        if (current.some((item) => item.id === data.id)) return current;
        return [...current, data];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add folder.");
    } finally {
      setBusyFolderId("");
    }
  }

  async function removeFolder(folderId: string) {
    setBusyFolderId(folderId);
    setError("");

    try {
      const response = await fetch(`/api/my-folders?folderId=${folderId}`, {
        method: "DELETE"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to remove folder.");
      }

      setMyFolders((current) => current.filter((item) => item.id !== folderId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove folder.");
    } finally {
      setBusyFolderId("");
    }
  }

  async function copyLink(href: string) {
    try {
      await navigator.clipboard.writeText(window.location.origin + href);
    } catch {
      setError("Unable to copy link.");
    }
  }

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <p className="eyebrow">My practice folders</p>
        <h2>Add folders to your account</h2>
        <p className="muted">
          After login, each user picks the folders they want to practise. Only folders added to your account will appear
          in Practice.
        </p>

        {error ? <p className="notice error">{error}</p> : null}
        {loading ? <p className="muted">Loading folders...</p> : null}

        {!loading && myFolders.length === 0 ? (
          <p className="muted">You have not added any folders yet. Choose one from the catalog below.</p>
        ) : null}

        {myFolders.length > 0 ? (
          <div className="stack-sm">
            {myFolders.map((folder) => (
              <div className="card subtle stack-sm" key={folder.id}>
                <div className="list-row top">
                  <div>
                    <strong>{folder.name}</strong>
                    <p className="muted small">{folder.description || "No description"}</p>
                    <p className="muted small">{folder.wordCount} words in this folder</p>
                  </div>
                  <div className="inline-actions wrap">
                    <a className="button primary" href={folderLink(folder.id)}>
                      Open practice
                    </a>
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => copyLink(folderLink(folder.id))}
                    >
                      Copy link
                    </button>
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => removeFolder(folder.id)}
                      disabled={busyFolderId === folder.id}
                    >
                      {busyFolderId === folder.id ? "Removing..." : "Remove"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="card stack-md">
        <div className="list-row top">
          <div>
            <p className="eyebrow">Folder catalog</p>
            <h3>Available folders</h3>
          </div>
          <div className="score-pill">{catalog.length}</div>
        </div>

        {catalog.length === 0 ? <p className="muted">No folders available yet.</p> : null}

        {catalog.length > 0 ? (
          <div className="stack-sm">
            {catalog.map((folder) => {
              const alreadyAdded = myFolderMap.has(folder.id);

              return (
                <div className="card subtle stack-sm" key={folder.id}>
                  <div className="list-row top">
                    <div>
                      <strong>{folder.name}</strong>
                      <p className="muted small">{folder.description || "No description"}</p>
                    </div>

                    <div className="inline-actions wrap">
                      {alreadyAdded ? (
                        <a className="button primary" href={folderLink(folder.id)}>
                          Open practice
                        </a>
                      ) : (
                        <button
                          className="button primary"
                          type="button"
                          onClick={() => addFolder(folder.id)}
                          disabled={busyFolderId === folder.id}
                        >
                          {busyFolderId === folder.id ? "Adding..." : "Add to my account"}
                        </button>
                      )}

                      <button
                        className="button secondary"
                        type="button"
                        onClick={() => copyLink(folderLink(folder.id))}
                      >
                        Copy link
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>
    </div>
  );
}
