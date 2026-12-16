"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { BookCover } from "@/components/BookCover";
import { Markdown } from "@/components/Markdown";
import { useLocale, useT } from "@/components/i18n/LocaleProvider";
import { fetchStudyWithRetry, readStudyResponse, studyErrorMessage } from "@/lib/study/api-response";
import type { StudySettings } from "@/lib/study/validation";

type CatalogBook = {
  id: string;
  title: string;
  author: string;
  category: string;
  year: number | null;
  description: string | null;
  coverUrl: string | null;
};

type NotebookMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

type StudyArtifact = {
  id: string;
  type: string;
  title: string;
  content: string;
  createdAt: string;
};

type StudySource = {
  id: string;
  title: string;
  content: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

type NotebookSummary = {
  id: string;
  title: string;
  updatedAt: string;
  book: Pick<CatalogBook, "id" | "title" | "author"> | null;
};

type StudyNotebook = StudySettings & {
  id: string;
  title: string;
  memory: string;
  updatedAt: string;
  book: CatalogBook | null;
  messages: NotebookMessage[];
  artifacts: StudyArtifact[];
  sources: StudySource[];
};

type ApiError = { error?: string };

function displayDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "ca" ? "ca-ES" : "es-ES", {
    day: "numeric",
    month: "short",
  }).format(new Date(value));
}

export function RepasaLibrosClient({ assistantEnabled }: { assistantEnabled: boolean }) {
  const t = useT();
  const locale = useLocale();
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notebook, setNotebook] = useState<StudyNotebook | null>(null);
  const [bookQuery, setBookQuery] = useState("");
  const [bookResults, setBookResults] = useState<CatalogBook[]>([]);
  const [selectedBook, setSelectedBook] = useState<CatalogBook | null>(null);
  const [memoryDraft, setMemoryDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [sourceTitleDraft, setSourceTitleDraft] = useState("");
  const [sourceContentDraft, setSourceContentDraft] = useState("");
  const [chatPrompt, setChatPrompt] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingNotebook, setLoadingNotebook] = useState(false);
  const [searchingBooks, setSearchingBooks] = useState(false);
  const [working, setWorking] = useState(false);
  const [savingMemory, setSavingMemory] = useState(false);
  const [savingSource, setSavingSource] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadBookResults = useCallback(async (query: string) => {
    setSearchingBooks(true);
    try {
      const response = await fetchStudyWithRetry(`/api/repasa-libros/libros?q=${encodeURIComponent(query)}`);
      const data = await readStudyResponse<{ books?: CatalogBook[] } & ApiError>(response, t("repasa.error"));
      if (!response.ok) throw new Error(data.error || t("repasa.error"));
      setBookResults(data.books ?? []);
    } catch (cause) {
      setError(studyErrorMessage(cause, t("repasa.error"), t("repasa.connectionError")));
    } finally {
      setSearchingBooks(false);
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    async function loadNotebooks() {
      try {
        const response = await fetchStudyWithRetry("/api/repasa-libros/cuadernos");
        const data = await readStudyResponse<{ notebooks?: NotebookSummary[] } & ApiError>(response, t("repasa.error"));
        if (!response.ok) throw new Error(data.error || t("repasa.error"));
        if (!active) return;
        const items = data.notebooks ?? [];
        setNotebooks(items);
        if (items[0]) {
          setLoadingNotebook(true);
          setActiveId(items[0].id);
        }
      } catch (cause) {
        if (active) setError(studyErrorMessage(cause, t("repasa.error"), t("repasa.connectionError")));
      } finally {
        if (active) setLoadingList(false);
      }
    }
    void loadNotebooks();
    return () => {
      active = false;
    };
  }, [loadBookResults, t]);

  useEffect(() => {
    if (!activeId) return;
    let active = true;
    fetchStudyWithRetry(`/api/repasa-libros/cuadernos/${encodeURIComponent(activeId)}`)
      .then(async (response) => {
        const data = await readStudyResponse<{ notebook?: StudyNotebook } & ApiError>(response, t("repasa.error"));
        if (!response.ok || !data.notebook) throw new Error(data.error || t("repasa.error"));
        if (!active) return;
        setNotebook(data.notebook);
        setMemoryDraft(data.notebook.memory);
        setTitleDraft(data.notebook.title);
      })
      .catch((cause: unknown) => {
        if (active) setError(studyErrorMessage(cause, t("repasa.error"), t("repasa.connectionError")));
      })
      .finally(() => {
        if (active) setLoadingNotebook(false);
      });
    return () => {
      active = false;
    };
  }, [activeId, t]);

  useEffect(() => {
    if (selectedBook) return;
    const timer = window.setTimeout(() => void loadBookResults(bookQuery), 250);
    return () => window.clearTimeout(timer);
  }, [bookQuery, loadBookResults, selectedBook]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [notebook?.messages.length, working]);

  async function createNotebook() {
    if (!selectedBook) return;
    setWorking(true);
    setError("");
    try {
      const response = await fetch("/api/repasa-libros/cuadernos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: selectedBook.title, bookId: selectedBook.id }),
      });
      const data = await readStudyResponse<{ notebook?: NotebookSummary } & ApiError>(response, t("repasa.error"));
      if (!response.ok || !data.notebook) throw new Error(data.error || t("repasa.error"));
      setNotebooks((current) => [data.notebook!, ...current]);
      setSelectedBook(null);
      setBookQuery("");
      setSourceTitleDraft("");
      setSourceContentDraft("");
      setNotebook(null);
      setLoadingNotebook(true);
      setActiveId(data.notebook.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    } finally {
      setWorking(false);
    }
  }

  async function patchNotebook(patch: Partial<StudySettings> & { title?: string; memory?: string }) {
    if (!notebook) return false;
    const currentId = notebook.id;
    const response = await fetch(`/api/repasa-libros/cuadernos/${encodeURIComponent(currentId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await readStudyResponse<{ notebook?: Partial<StudyNotebook> } & ApiError>(response, t("repasa.error"));
    if (!response.ok) throw new Error(data.error || t("repasa.error"));
    if (data.notebook) {
      setNotebook((current) => current?.id === currentId ? { ...current, ...data.notebook } : current);
      setNotebooks((current) => current.map((item) =>
        item.id === currentId ? { ...item, title: data.notebook?.title ?? item.title } : item,
      ));
    }
    return true;
  }

  async function saveMemory() {
    if (!notebook) return;
    setSavingMemory(true);
    setError("");
    try {
      await patchNotebook({ memory: memoryDraft });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    } finally {
      setSavingMemory(false);
    }
  }

  async function saveTitle() {
    if (!notebook || titleDraft.trim() === notebook.title) return;
    try {
      await patchNotebook({ title: titleDraft.trim() });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
      setTitleDraft(notebook.title);
    }
  }

  async function addSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!notebook || savingSource) return;
    setSavingSource(true);
    setError("");
    try {
      const response = await fetch(`/api/repasa-libros/cuadernos/${encodeURIComponent(notebook.id)}/fuentes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: sourceTitleDraft, content: sourceContentDraft }),
      });
      const data = await readStudyResponse<{ source?: StudySource } & ApiError>(response, t("repasa.error"));
      if (!response.ok || !data.source) throw new Error(data.error || t("repasa.error"));
      setNotebook((current) => current?.id === notebook.id
        ? { ...current, sources: [...current.sources, data.source!] }
        : current);
      setNotebooks((current) => current.map((item) =>
        item.id === notebook.id ? { ...item, updatedAt: new Date().toISOString() } : item,
      ));
      setSourceTitleDraft("");
      setSourceContentDraft("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    } finally {
      setSavingSource(false);
    }
  }

  async function updateSource(sourceId: string, enabled: boolean) {
    if (!notebook || savingSource) return;
    setSavingSource(true);
    setError("");
    try {
      const response = await fetch(`/api/repasa-libros/fuentes/${encodeURIComponent(sourceId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      const data = await readStudyResponse<{ source?: StudySource } & ApiError>(response, t("repasa.error"));
      if (!response.ok || !data.source) throw new Error(data.error || t("repasa.error"));
      setNotebook((current) => current?.id === notebook.id
        ? { ...current, sources: current.sources.map((source) => source.id === sourceId ? data.source! : source) }
        : current);
      setNotebooks((current) => current.map((item) =>
        item.id === notebook.id ? { ...item, updatedAt: new Date().toISOString() } : item,
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    } finally {
      setSavingSource(false);
    }
  }

  async function deleteSource(sourceId: string) {
    if (!notebook || savingSource) return;
    setSavingSource(true);
    setError("");
    try {
      const response = await fetch(`/api/repasa-libros/fuentes/${encodeURIComponent(sourceId)}`, { method: "DELETE" });
      const data = await readStudyResponse<{ deletedId?: string } & ApiError>(response, t("repasa.error"));
      if (!response.ok || !data.deletedId) throw new Error(data.error || t("repasa.error"));
      setNotebook((current) => current?.id === notebook.id
        ? { ...current, sources: current.sources.filter((source) => source.id !== sourceId) }
        : current);
      setNotebooks((current) => current.map((item) =>
        item.id === notebook.id ? { ...item, updatedAt: new Date().toISOString() } : item,
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    } finally {
      setSavingSource(false);
    }
  }

  async function updateSetting<K extends keyof StudySettings>(key: K, value: StudySettings[K]) {
    if (!notebook) return;
    setNotebook((current) => current ? { ...current, [key]: value } : current);
    setError("");
    try {
      await patchNotebook({ [key]: value });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    }
  }

  async function requestStudy(type: "chat" | "summary" | "quiz" | "flashcards" | "guide", prompt?: string) {
    if (!notebook || !assistantEnabled || working) return;
    setWorking(true);
    setError("");
    try {
      if (memoryDraft !== notebook.memory) await patchNotebook({ memory: memoryDraft });
      const response = await fetch("/api/repasa-libros/estudio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notebookId: notebook.id, type, prompt, locale }),
      });
      const data = await readStudyResponse<{
        userMessage?: NotebookMessage;
        assistantMessage?: NotebookMessage;
        artifact?: StudyArtifact | null;
      } & ApiError>(response, t("repasa.error"));
      if (!response.ok || !data.userMessage || !data.assistantMessage) {
        throw new Error(data.error || t("repasa.error"));
      }
      setNotebook((current) => {
        if (!current || current.id !== notebook.id) return current;
        return {
          ...current,
          messages: [...current.messages, data.userMessage!, data.assistantMessage!],
          artifacts: data.artifact ? [...current.artifacts, data.artifact] : current.artifacts,
        };
      });
      setNotebooks((current) => current.map((item) =>
        item.id === notebook.id ? { ...item, updatedAt: new Date().toISOString() } : item,
      ));
      if (type === "chat") setChatPrompt("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("repasa.error"));
    } finally {
      setWorking(false);
    }
  }

  function sendChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = chatPrompt.trim();
    if (prompt) void requestStudy("chat", prompt);
  }

  const activeBook = notebook?.book;
  const chosenBook = selectedBook ?? activeBook;

  return (
    <div className="shell flex flex-1 flex-col gap-5 py-7">
      <header className="animate-fade-in-up">
        <p className="micro mb-2">ARANAI · STUDIO</p>
        <h1 className="font-display text-[30px] font-bold leading-tight sm:text-[38px]">
          {t("repasa.title")}
        </h1>
        <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-ink-soft">
          {t("repasa.intro")}
        </p>
      </header>

      {!assistantEnabled ? (
        <p className="border-2 border-line bg-surface p-4 text-[14px] text-ink-soft" role="status">
          {t("repasa.notConfigured")}
        </p>
      ) : null}
      {error ? (
        <p className="border-2 border-red-500/50 bg-red-500/5 p-3 text-[13px] text-ink" role="alert">
          {error}
        </p>
      ) : null}

      <div className="grid flex-1 items-stretch gap-4 xl:grid-cols-[minmax(245px,0.82fr)_minmax(340px,1.35fr)_minmax(265px,0.83fr)]">
        <aside className="order-2 flex min-h-[660px] flex-col border-2 border-line bg-surface xl:order-1" aria-label={t("repasa.aran")}>
          <div className="border-b-2 border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[18px] font-bold">{t("repasa.notebooks")}</h2>
              <span className="tag-muted">{notebooks.length}</span>
            </div>
            <label className="mt-4 block text-[12px] font-semibold text-ink-soft" htmlFor="repasa-book-search">
              {t("repasa.selectBook")}
            </label>
            <input
              id="repasa-book-search"
              className="field mt-1.5 w-full"
              value={bookQuery}
              onChange={(event) => {
                setSelectedBook(null);
                setBookQuery(event.target.value);
              }}
              placeholder={t("repasa.searchPlaceholder")}
              autoComplete="off"
            />
            {selectedBook ? (
              <div className="mt-2 flex items-center justify-between gap-2 border border-hairline bg-paper p-2 text-[12px]">
                <span className="line-clamp-2 font-semibold">{selectedBook.title}</span>
                <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => setSelectedBook(null)}>
                  {t("assistant.cancel")}
                </button>
              </div>
            ) : null}
            {!selectedBook && (bookQuery.trim() || searchingBooks) ? (
              <div className="mt-2 max-h-40 overflow-y-auto border border-line bg-paper" role="listbox" aria-label={t("repasa.selectBook")}>
                {searchingBooks ? <p className="p-2 text-[12px] text-ink-faint">{t("repasa.searching")}</p> : null}
                {!searchingBooks && bookResults.length === 0 ? (
                  <p className="p-2 text-[12px] text-ink-faint">{t("repasa.noBooks")}</p>
                ) : null}
                {bookResults.map((book) => (
                  <button
                    key={book.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => {
                      setSelectedBook(book);
                      setBookQuery(book.title);
                    }}
                    className="block w-full border-b border-hairline px-2.5 py-2 text-left last:border-0 hover:bg-surface"
                  >
                    <span className="block line-clamp-1 text-[12px] font-semibold">{book.title}</span>
                    <span className="block line-clamp-1 text-[11px] text-ink-faint">{book.author}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => void createNotebook()}
              disabled={!selectedBook || working}
              className="btn-primary btn-sm mt-3 w-full"
            >
              {t("repasa.createNotebook")}
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto border-b-2 border-line p-3">
            {loadingList ? <p className="p-2 text-[12px] text-ink-faint">{t("repasa.loading")}</p> : null}
            {!loadingList && notebooks.length === 0 ? (
              <p className="p-2 text-[12px] leading-relaxed text-ink-faint">{t("repasa.noNotebooks")}</p>
            ) : null}
            <ul className="flex flex-col gap-1.5">
              {notebooks.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTitleDraft("");
                      setSourceContentDraft("");
                      setNotebook(null);
                      setLoadingNotebook(true);
                      setActiveId(item.id);
                    }}
                    aria-current={activeId === item.id ? "page" : undefined}
                    className={`w-full border-2 p-2.5 text-left transition-colors ${activeId === item.id ? "border-line bg-paper" : "border-transparent hover:border-hairline hover:bg-paper/60"}`}
                  >
                    <span className="block line-clamp-1 text-[13px] font-semibold">{item.title}</span>
                    <span className="mt-0.5 block line-clamp-1 text-[11px] text-ink-faint">
                      {item.book?.title ?? t("repasa.bookMissing")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex min-h-[285px] flex-1 flex-col">
            <div className="border-b border-hairline px-4 py-3">
              <p className="micro">{t("repasa.aran")}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-faint">{t("repasa.chatDescription")}</p>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite" aria-label={t("repasa.chatDescription")}>
              {!notebook ? (
                <p className="border border-hairline bg-paper p-3 text-[12px] leading-relaxed text-ink-soft">{t("repasa.promptToCreate")}</p>
              ) : null}
              {loadingNotebook ? <p className="text-[12px] text-ink-faint">{t("repasa.loading")}</p> : null}
              {notebook?.messages.length === 0 ? (
                <p className="border border-hairline bg-paper p-3 text-[12px] leading-relaxed text-ink-soft">{t("repasa.emptyMessages")}</p>
              ) : null}
              {notebook?.messages.map((message) => (
                <article key={message.id} className={`border-2 p-2.5 ${message.role === "user" ? "ml-5 border-line bg-paper" : "mr-3 border-hairline bg-surface"}`}>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-ink-faint">
                    {message.role === "user" ? t("repasa.you") : t("repasa.aran")}
                  </p>
                  <div className="text-[12px] leading-relaxed text-ink-soft [&_h1]:text-[16px] [&_h2]:text-[15px] [&_p]:my-1.5 [&_ul]:my-1.5 [&_ol]:my-1.5">
                    <Markdown>{message.content}</Markdown>
                  </div>
                </article>
              ))}
              {working ? <p className="px-2 text-[12px] text-ink-faint">{t("repasa.generating")}</p> : null}
              <div ref={messagesEndRef} />
            </div>
            <form onSubmit={sendChat} className="border-t border-hairline p-3">
              <textarea
                value={chatPrompt}
                onChange={(event) => setChatPrompt(event.target.value)}
                className="field min-h-20 w-full resize-y text-[13px]"
                placeholder={t("repasa.chatPlaceholder")}
                maxLength={2000}
                disabled={!notebook || working || !assistantEnabled}
              />
              <button
                type="submit"
                disabled={!notebook || !chatPrompt.trim() || working || !assistantEnabled}
                className="btn-primary btn-sm mt-2 w-full"
              >
                {t("repasa.send")}
              </button>
            </form>
          </div>
        </aside>

        <main className="order-1 flex min-h-[660px] flex-col gap-4 xl:order-2" aria-label={t("repasa.title")}>
          <section className="border-2 border-line bg-surface p-4 sm:p-5">
            {notebook ? (
              <>
                <label htmlFor="repasa-notebook-title" className="micro">{t("repasa.titleLabel")}</label>
                <input
                  id="repasa-notebook-title"
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onBlur={() => void saveTitle()}
                  maxLength={100}
                  className="mt-1 w-full border-0 bg-transparent p-0 font-display text-[22px] font-bold outline-none focus:ring-0 sm:text-[26px]"
                />
                {activeBook ? (
                  <div className="mt-4 flex items-center gap-3 border-t border-hairline pt-4">
                    <div className="w-14 shrink-0">
                      <BookCover title={activeBook.title} author={activeBook.author} category={activeBook.category} src={activeBook.coverUrl} size="sm" className="!p-1.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="micro">{t("repasa.book")}</p>
                      <Link href={`/libro/${activeBook.id}`} className="mt-1 block line-clamp-2 font-display text-[16px] font-semibold hover:text-accent">
                        {activeBook.title}
                      </Link>
                      <p className="mt-0.5 text-[12px] text-ink-faint">{activeBook.author}{activeBook.year ? ` · ${activeBook.year}` : ""}</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-[12px] text-ink-faint">{t("repasa.bookMissing")}</p>
                )}
              </>
            ) : (
              <>
                <p className="micro">{t("repasa.title")}</p>
                <h2 className="mt-1 font-display text-[21px] font-bold">{t("repasa.selectHint")}</h2>
                {chosenBook ? (
                  <div className="mt-4 flex items-center gap-3 border-t border-hairline pt-4">
                    <div className="w-14 shrink-0">
                      <BookCover title={chosenBook.title} author={chosenBook.author} category={chosenBook.category} src={chosenBook.coverUrl} size="sm" className="!p-1.5" />
                    </div>
                    <div>
                      <p className="font-display text-[16px] font-semibold">{chosenBook.title}</p>
                      <p className="text-[12px] text-ink-faint">{chosenBook.author}</p>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </section>

          {notebook ? (
            <section className="border-2 border-line bg-surface p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[19px] font-bold">{t("repasa.sources")}</h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">{t("repasa.sourcesDescription")}</p>
                </div>
                <span className="tag-muted shrink-0">{notebook.sources.length}/20</span>
              </div>

              <form onSubmit={addSource} className="mt-4 grid gap-2">
                <label htmlFor="repasa-source-title" className="text-[12px] font-semibold">{t("repasa.sourceTitle")}</label>
                <input
                  id="repasa-source-title"
                  className="field w-full"
                  value={sourceTitleDraft}
                  onChange={(event) => setSourceTitleDraft(event.target.value)}
                  placeholder={t("repasa.sourceTitlePlaceholder")}
                  maxLength={120}
                  disabled={savingSource || notebook.sources.length >= 20}
                />
                <label htmlFor="repasa-source-content" className="text-[12px] font-semibold">{t("repasa.sourceContent")}</label>
                <textarea
                  id="repasa-source-content"
                  className="field min-h-28 w-full resize-y text-[12px] leading-relaxed"
                  value={sourceContentDraft}
                  onChange={(event) => setSourceContentDraft(event.target.value)}
                  placeholder={t("repasa.sourceContentPlaceholder")}
                  maxLength={12000}
                  disabled={savingSource || notebook.sources.length >= 20}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-ink-faint">{sourceContentDraft.length}/12000 · {t("repasa.sourceLimitHint")}</p>
                  <button
                    type="submit"
                    disabled={savingSource || notebook.sources.length >= 20 || !sourceTitleDraft.trim() || !sourceContentDraft.trim()}
                    className="btn-primary btn-sm"
                  >
                    {savingSource ? t("repasa.addingSource") : t("repasa.addSource")}
                  </button>
                </div>
              </form>

              {notebook.sources.length === 0 ? (
                <p className="mt-4 border border-dashed border-hairline p-3 text-[12px] leading-relaxed text-ink-faint">{t("repasa.noSources")}</p>
              ) : (
                <ul className="mt-4 grid gap-2">
                  {notebook.sources.map((source) => (
                    <li key={source.id} className="border border-hairline bg-paper p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <label className="flex min-w-0 items-start gap-2 text-[12px] font-semibold">
                          <input
                            type="checkbox"
                            checked={source.enabled}
                            aria-label={`${t("repasa.includeSource")} ${source.title}`}
                            onChange={(event) => void updateSource(source.id, event.target.checked)}
                            disabled={savingSource}
                            className="mt-0.5"
                          />
                          <span className="break-words">{source.title}</span>
                        </label>
                        <button type="button" className="btn-ghost btn-sm" onClick={() => void deleteSource(source.id)} disabled={savingSource}>
                          {t("repasa.deleteSource")}
                        </button>
                      </div>
                      <details className="mt-2 text-[11px] text-ink-faint">
                        <summary className="cursor-pointer font-semibold">{t("repasa.sourcePreview")}</summary>
                        <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">{source.content}</p>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {notebook ? (
            <section className="flex flex-1 flex-col border-2 border-line bg-surface p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-[19px] font-bold">{t("repasa.materials")}</h2>
                  <p className="mt-1 text-[12px] text-ink-faint">{t("repasa.materialsDescription")}</p>
                </div>
              </div>
              {notebook.artifacts.length === 0 ? (
                <p className="flex flex-1 items-center justify-center border border-dashed border-hairline p-6 text-center text-[13px] leading-relaxed text-ink-faint">
                  {t("repasa.emptyArtifacts")}
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  {[...notebook.artifacts].reverse().map((artifact) => (
                    <article key={artifact.id} className="border-2 border-line bg-paper p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
                        <div>
                          <p className="micro">{artifact.title}</p>
                          <p className="mt-1 text-[11px] text-ink-faint">{displayDate(artifact.createdAt, locale)}</p>
                        </div>
                        <a href={`/api/repasa-libros/artefactos/${encodeURIComponent(artifact.id)}/pdf`} className="btn-outline btn-sm">
                          {t("repasa.downloadPdf")}
                        </a>
                      </div>
                      <div className="mt-4 text-[13px] [&_h1]:text-[21px] [&_h2]:text-[18px] [&_h3]:text-[16px] [&_p]:text-[13px] [&_ul]:text-[13px] [&_ol]:text-[13px]">
                        <Markdown>{artifact.content}</Markdown>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <section className="flex flex-1 items-center justify-center border-2 border-dashed border-line bg-surface p-8 text-center">
              <p className="max-w-sm text-[14px] leading-relaxed text-ink-soft">
                {loadingNotebook ? t("repasa.loading") : t("repasa.promptToCreate")}
              </p>
            </section>
          )}
        </main>

        <aside className="order-3 flex flex-col gap-4" aria-label={t("repasa.studio")}>
          <section className="border-2 border-line bg-surface p-4">
            <p className="micro">STUDIO</p>
            <h2 className="mt-1 font-display text-[19px] font-bold">{t("repasa.studio")}</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">{t("repasa.studioDescription")}</p>
            <div className="mt-4 grid gap-2">
              <button type="button" onClick={() => void requestStudy("summary")} disabled={!notebook || working || !assistantEnabled} className="btn-primary btn-sm w-full">
                {t("repasa.generateSummary")}
              </button>
              <button type="button" onClick={() => void requestStudy("quiz")} disabled={!notebook || working || !assistantEnabled} className="btn-outline btn-sm w-full">
                {t("repasa.generateQuiz")}
              </button>
              <button type="button" onClick={() => void requestStudy("flashcards")} disabled={!notebook || working || !assistantEnabled} className="btn-outline btn-sm w-full">
                {t("repasa.generateFlashcards")}
              </button>
              <button type="button" onClick={() => void requestStudy("guide")} disabled={!notebook || working || !assistantEnabled} className="btn-outline btn-sm w-full">
                {t("repasa.generateGuide")}
              </button>
            </div>
          </section>

          <section className="border-2 border-line bg-surface p-4">
            <h3 className="font-display text-[16px] font-bold">{t("repasa.settings")}</h3>
            <label className="mt-3 block text-[12px] font-semibold" htmlFor="repasa-summary-style">{t("repasa.summaryStyle")}</label>
            <select id="repasa-summary-style" className="field mt-1 w-full" value={notebook?.summaryStyle ?? "outline"} disabled={!notebook || working} onChange={(event) => void updateSetting("summaryStyle", event.target.value as StudySettings["summaryStyle"])}>
              <option value="outline">{t("repasa.styleOutline")}</option>
              <option value="plain">{t("repasa.stylePlain")}</option>
              <option value="key-points">{t("repasa.styleKeyPoints")}</option>
            </select>

            <label className="mt-3 block text-[12px] font-semibold" htmlFor="repasa-summary-length">{t("repasa.summaryLength")}</label>
            <select id="repasa-summary-length" className="field mt-1 w-full" value={notebook?.summaryLength ?? "medium"} disabled={!notebook || working} onChange={(event) => void updateSetting("summaryLength", event.target.value as StudySettings["summaryLength"])}>
              <option value="short">{t("repasa.lengthShort")}</option>
              <option value="medium">{t("repasa.lengthMedium")}</option>
              <option value="detailed">{t("repasa.lengthDetailed")}</option>
            </select>

            <label className="mt-3 block text-[12px] font-semibold" htmlFor="repasa-quiz-difficulty">{t("repasa.quizDifficulty")}</label>
            <select id="repasa-quiz-difficulty" className="field mt-1 w-full" value={notebook?.quizDifficulty ?? "medium"} disabled={!notebook || working} onChange={(event) => void updateSetting("quizDifficulty", event.target.value as StudySettings["quizDifficulty"])}>
              <option value="easy">{t("repasa.difficultyEasy")}</option>
              <option value="medium">{t("repasa.difficultyMedium")}</option>
              <option value="hard">{t("repasa.difficultyHard")}</option>
            </select>

            <label className="mt-3 block text-[12px] font-semibold" htmlFor="repasa-quiz-count">{t("repasa.quizCount")}</label>
            <select id="repasa-quiz-count" className="field mt-1 w-full" value={notebook?.quizCount ?? 10} disabled={!notebook || working} onChange={(event) => void updateSetting("quizCount", Number(event.target.value))}>
              {[5, 10, 15, 20].map((count) => <option key={count} value={count}>{count}</option>)}
            </select>

            <label className="mt-3 block text-[12px] font-semibold" htmlFor="repasa-flashcard-count">{t("repasa.flashcardCount")}</label>
            <select id="repasa-flashcard-count" className="field mt-1 w-full" value={notebook?.flashcardCount ?? 12} disabled={!notebook || working} onChange={(event) => void updateSetting("flashcardCount", Number(event.target.value))}>
              {[6, 12, 18, 24].map((count) => <option key={count} value={count}>{count}</option>)}
            </select>

            <label className="mt-3 block text-[12px] font-semibold" htmlFor="repasa-guide-question-count">{t("repasa.guideQuestionCount")}</label>
            <select id="repasa-guide-question-count" className="field mt-1 w-full" value={notebook?.guideQuestionCount ?? 8} disabled={!notebook || working} onChange={(event) => void updateSetting("guideQuestionCount", Number(event.target.value))}>
              {[4, 8, 12, 16].map((count) => <option key={count} value={count}>{count}</option>)}
            </select>
          </section>

          <section className="border-2 border-line bg-surface p-4">
            <h3 className="font-display text-[16px] font-bold">{t("repasa.memory")}</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">{t("repasa.memoryDescription")}</p>
            <textarea
              value={memoryDraft}
              onChange={(event) => setMemoryDraft(event.target.value)}
              className="field mt-3 min-h-36 w-full resize-y text-[12px] leading-relaxed"
              placeholder={t("repasa.memoryPlaceholder")}
              maxLength={12000}
              disabled={!notebook}
            />
            <p className="mt-1 text-right text-[10px] text-ink-faint">{memoryDraft.length}/12000</p>
            <button type="button" onClick={() => void saveMemory()} disabled={!notebook || savingMemory || memoryDraft === notebook?.memory} className="btn-outline btn-sm mt-2 w-full">
              {savingMemory ? t("repasa.saving") : t("repasa.saveMemory")}
            </button>
            <p className="mt-3 border-t border-hairline pt-3 text-[11px] leading-relaxed text-ink-faint">{t("repasa.sourceWarning")}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}