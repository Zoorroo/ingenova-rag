"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { ChatMessage, Citation, MessageMeta } from "@/lib/domain/types";
import { highlightParts } from "@/lib/rag/highlight";
import { hostingLabel } from "@/lib/rag/provider";
import { setFeedback, transmitQuestion } from "@/server/actions";

type Props = {
  conversationId: string | null;
  title: string;
  scope: string;
  initialMessages: ChatMessage[];
};

const SUGGESTIONS = [
  "Avant de couler une dalle, quelles vérifications notre procédure impose, et qui doit signer ?",
  "Qui valide un plan d’exécution ?",
  "Comment se déroule une visite de chantier ?",
];

export function ChatExperience({ conversationId, title, scope, initialMessages }: Props) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transmitted, setTransmitted] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const active = useMemo(() => findCitation(messages, activeId), [messages, activeId]);
  const activeQuestion = active ? questionBefore(messages, active.messageId) : "";

  async function send(question: string) {
    const text = question.trim();
    if (!text || pending) return;
    setError(null);
    setPending(true);
    setDraft("");
    const userMessage: ChatMessage = {
      id: `local-user-${Date.now()}`,
      conversationId: conversationId ?? "pending",
      role: "user",
      content: text,
      citations: [],
      meta: null,
      feedback: null,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `local-assistant-${Date.now()}`;
    const assistantMessage: ChatMessage = {
      ...userMessage,
      id: assistantId,
      role: "assistant",
      content: "",
    };
    setMessages((current) => [...current, userMessage, assistantMessage]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, conversationId }),
      });
      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "La réponse a échoué.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const line = frame.split("\n").find((item) => item.startsWith("data:"));
          if (!line) continue;
          const event = JSON.parse(line.slice(5)) as {
            type: string;
            text?: string;
            conversationId?: string;
            content?: string;
            citations?: Citation[];
            meta?: MessageMeta;
          };
          if (event.type === "token" && event.text) {
            acc += event.text;
            const next = acc;
            setMessages((current) => current.map((message) => (message.id === assistantId ? { ...message, content: next } : message)));
          }
          if (event.type === "done" && event.content && event.meta) {
            const citations = event.citations ?? [];
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId ? { ...message, content: event.content ?? "", citations, meta: event.meta ?? null } : message,
              ),
            );
            if (citations[0]) {
              setActiveId(citations[0].chunkId);
              setPanelOpen(true);
            }
            if (!conversationId && event.conversationId) router.replace(`/c/${event.conversationId}`);
            else router.refresh();
          }
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "La réponse a échoué.");
      setMessages((current) => current.filter((message) => message.id !== assistantId));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <main id="contenu" className="flex h-full min-h-0 min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-4 md:px-7">
          <h1 className="truncate font-semibold">{title}</h1>
          <span className="hidden shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent sm:inline">{scope}</span>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-4 py-5 md:px-7">
          {messages.length === 0 ? (
            <div>
              <p className="max-w-xl text-muted">Posez une question sur une procédure, un modèle ou une affaire. Trois points de départ :</p>
              <div className="mt-4 flex flex-col items-start gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="rounded-[10px] border border-line bg-white px-3 py-2 text-left"
                    onClick={() => void send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map((message) =>
            message.role === "user" ? (
              <p key={message.id} className="max-w-[70%] self-end rounded-[14px] rounded-br-[4px] bg-[#17201c] px-4 py-3 leading-relaxed text-white">
                {message.content}
              </p>
            ) : (
              <AssistantBubble
                key={message.id}
                message={message}
                onCite={(citation) => {
                  setActiveId(citation.chunkId);
                  setPanelOpen(true);
                }}
                transmitted={transmitted === message.id}
                onTransmit={async () => {
                  const question = questionBefore(messages, message.id);
                  await transmitQuestion(question || message.content);
                  setTransmitted(message.id);
                }}
                onFeedback={async (vote) => {
                  if (message.id.startsWith("local-")) return;
                  await setFeedback(message.id, vote);
                  setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, feedback: vote } : item)));
                }}
              />
            ),
          )}
          {error ? <p className="text-sm text-[#9a3412]">{error}</p> : null}
        </div>
        <form
          className="mx-3 mb-16 flex items-end gap-3 rounded-[14px] border border-line bg-white px-4 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.04)] md:mx-7"
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <label className="sr-only" htmlFor="question">
            Question
          </label>
          <textarea
            id="question"
            value={draft}
            data-testid="chat-input"
            rows={1}
            placeholder="Posez une question sur les procédures, modèles, affaires…"
            className="max-h-32 min-h-6 flex-1 resize-none bg-transparent text-ink outline-none placeholder:text-muted"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(draft);
              }
            }}
          />
          <button type="submit" disabled={pending || draft.trim().length < 3} data-testid="chat-send" className="rounded-[9px] bg-accent px-3 py-1.5 font-medium text-white disabled:opacity-50">
            Envoyer
          </button>
        </form>
      </main>
      <aside
        className={`flex-col gap-3.5 border-line bg-white px-5 py-4 ${panelOpen ? "fixed inset-x-0 bottom-0 z-30 flex max-h-[70dvh] overflow-auto border-t xl:static xl:z-auto xl:h-full xl:max-h-none xl:overflow-auto xl:border-t-0 xl:border-l" : "hidden xl:flex xl:h-full xl:overflow-auto xl:border-l"}`}
        data-testid="source-panel"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium tracking-[0.08em] text-muted uppercase">
            {active ? `Source ${active.citation.n} — extrait` : "Source"}
          </h2>
          <button type="button" className="text-sm text-muted xl:hidden" onClick={() => setPanelOpen(false)}>
            Fermer
          </button>
        </div>
        {active ? (
          <>
            <article className="overflow-hidden rounded-xl border border-line">
              <header className="flex items-center justify-between gap-3 bg-sidebar px-3 py-2.5 text-xs">
                <b className="font-semibold">
                  {active.citation.code} — {active.citation.title}
                </b>
                <span>
                  p. {active.citation.page}
                  {active.citation.pageCount ? ` / ${active.citation.pageCount}` : ""}
                </span>
              </header>
              <div className="px-4 py-3.5 text-[12.5px] leading-relaxed text-[#3b4540]">
                <p className="mb-2 font-semibold text-ink">{active.citation.section}</p>
                <p>
                  {highlightParts(active.citation.excerpt, activeQuestion).map((part, index) =>
                    part.hit ? (
                      <mark key={index} className="hl">
                        {part.text}
                      </mark>
                    ) : (
                      <span key={index}>{part.text}</span>
                    ),
                  )}
                </p>
              </div>
            </article>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs text-muted">
              <dt>Dossier</dt>
              <dd className="text-ink">{active.citation.folder}</dd>
              <dt>Version</dt>
              <dd className="text-ink">{active.citation.versionLabel}</dd>
              <dt>Accès</dt>
              <dd className="text-ink">{active.citation.accessLabel}</dd>
            </dl>
            {active.meta ? (
              <>
                <h2 className="mt-1 text-xs font-medium tracking-[0.08em] text-muted uppercase">Pourquoi cette réponse</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs text-muted">
                  <dt>Passages trouvés</dt>
                  <dd className="text-ink">
                    {active.meta.retrieved}, dont {active.meta.kept} retenu{active.meta.kept > 1 ? "s" : ""}
                  </dd>
                  <dt>Filtre de droits</dt>
                  <dd className="text-ink">{active.meta.aclLabel}</dd>
                  <dt>Modèle</dt>
                  <dd className="text-ink">
                    {active.meta.model} · {hostingLabel(active.meta.provider)}
                  </dd>
                </dl>
              </>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted">Choisissez une source citée pour lire le passage.</p>
        )}
      </aside>
    </>
  );
}

function AssistantBubble({
  message,
  onCite,
  onFeedback,
  onTransmit,
  transmitted,
}: {
  message: ChatMessage;
  onCite: (citation: Citation) => void;
  onFeedback: (vote: "up" | "down") => void;
  onTransmit: () => void;
  transmitted: boolean;
}) {
  const refusal = message.meta?.refusal ?? false;
  return (
    <div className="max-w-[92%] leading-relaxed" data-testid="assistant-message">
      {refusal ? (
        <div className="rounded-[10px] border border-[#f3dfa6] bg-warn-bg px-3 py-2.5 text-[13px] text-warn" data-testid="refusal">
          {message.content || "…"}
        </div>
      ) : (
        <AnswerText content={message.content} citations={message.citations} onCite={onCite} />
      )}
      {message.citations.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {message.citations.map((citation) => (
            <button
              key={citation.chunkId}
              type="button"
              data-testid={`citation-${citation.code}`}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs"
              onClick={() => onCite(citation)}
            >
              <b className="text-accent">{citation.n}</b> {citation.code} · {citation.title}
              {citation.page ? ` · p. ${citation.page}` : ""}
            </button>
          ))}
        </div>
      ) : null}
      {message.content ? (
        <div className="mt-2.5 flex flex-wrap gap-3.5 text-xs text-muted">
          <button type="button" onClick={() => void onFeedback("up")}>
            {message.feedback === "up" ? "👍 Noté" : "👍 Utile"}
          </button>
          <button type="button" onClick={() => void onFeedback("down")}>
            {message.feedback === "down" ? "👎 Noté" : "👎 À corriger"}
          </button>
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(message.content)}
          >
            ⧉ Copier
          </button>
          <span>
            {message.meta
              ? message.meta.refusal
                ? "Aucun passage retenu"
                : `Réponse générée à partir de ${message.meta.kept} document${message.meta.kept > 1 ? "s" : ""}`
              : "Rédaction…"}
          </span>
          {refusal ? (
            <button type="button" className="text-accent" onClick={() => void onTransmit()}>
              {transmitted ? "Transmis au référent qualité" : "Transmettre au référent qualité"}
            </button>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-muted">Rédaction…</p>
      )}
    </div>
  );
}

function AnswerText({ content, citations, onCite }: { content: string; citations: Citation[]; onCite: (citation: Citation) => void }) {
  const lines = content.split("\n").filter((line) => line.trim().length > 0);
  const items = lines.filter((line) => /^\d+\.\s/.test(line));
  const intro = lines.find((line) => !/^\d+\.\s/.test(line));
  if (items.length === 0) {
    return <p>{renderInline(content, citations, onCite)}</p>;
  }
  return (
    <div>
      {intro ? <p className="mb-2.5">{intro}</p> : null}
      <ol className="list-decimal space-y-1.5 pl-5">
        {items.map((item) => (
          <li key={item}>{renderInline(item.replace(/^\d+\.\s/, ""), citations, onCite)}</li>
        ))}
      </ol>
    </div>
  );
}

function renderInline(text: string, citations: Citation[], onCite: (citation: Citation) => void) {
  const parts = text.split(/\[(\d+)\]/g);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const citation = citations.find((item) => item.n === Number(part));
      if (!citation) return <sup key={index}>{part}</sup>;
      return (
        <button
          key={index}
          type="button"
          className="mx-0.5 inline-grid min-w-4 place-items-center rounded-md bg-accent-soft px-1.5 text-[11px] font-semibold text-accent"
          onClick={() => onCite(citation)}
        >
          {part}
        </button>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function findCitation(messages: ChatMessage[], activeId: string | null): { citation: Citation; messageId: string; meta: MessageMeta | null } | null {
  if (activeId) {
    for (const message of messages) {
      const citation = message.citations.find((item) => item.chunkId === activeId);
      if (citation) return { citation, messageId: message.id, meta: message.meta };
    }
  }
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.citations[0]) return { citation: message.citations[0], messageId: message.id, meta: message.meta };
  }
  return null;
}

function questionBefore(messages: ChatMessage[], messageId: string): string {
  const index = messages.findIndex((message) => message.id === messageId);
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    if (messages[cursor].role === "user") return messages[cursor].content;
  }
  return "";
}
