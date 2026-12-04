import { isDemoMode } from "../demo";
import type { ProviderId, RankedChunk } from "../domain/types";
import { EMBEDDING_DIM } from "./constants";
import { embedText, projectToDim } from "./embed";
import { groundedUserPrompt, GROUNDED_SYSTEM_PROMPT } from "./prompt";

export type ChatTurn = { role: "system" | "user" | "assistant"; content: string };

export function resolveProvider(): ProviderId {
  if (isDemoMode()) return "demo";
  const raw = process.env.LLM_PROVIDER ?? "demo";
  if (raw === "demo" || raw === "openai" || raw === "mistral") return raw;
  throw new Error(`LLM_PROVIDER inconnu : ${raw}`);
}

export function providerModel(provider: ProviderId): string {
  if (provider === "demo") return "Extractif local";
  if (provider === "mistral") return process.env.MISTRAL_CHAT_MODEL || "mistral-small-latest";
  return process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";
}

export function hostingLabel(provider: ProviderId): string {
  if (provider === "mistral") return "Hébergé en UE";
  if (provider === "openai") return "OpenAI-compatible";
  return "Local (démo, sans API)";
}

export async function embedTexts(texts: string[], provider = resolveProvider()): Promise<number[][]> {
  if (provider === "demo") return texts.map((text) => embedText(text));
  if (provider === "mistral") return embedMistral(texts);
  return embedOpenAI(texts);
}

function openAiBase(): { base: string; key: string; embedModel: string; chatModel: string } {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY est requis pour le fournisseur openai.");
  return {
    base: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    key,
    embedModel: process.env.OPENAI_EMBED_MODEL || "text-embedding-3-small",
    chatModel: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
  };
}

async function embedOpenAI(texts: string[]): Promise<number[][]> {
  const { base, key, embedModel } = openAiBase();
  const response = await fetch(`${base}/embeddings`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: embedModel, input: texts, dimensions: EMBEDDING_DIM }),
  });
  if (!response.ok) throw new Error(`Embeddings refusés (HTTP ${response.status}).`);
  const json = (await response.json()) as { data: { embedding: number[]; index: number }[] };
  return json.data.sort((left, right) => left.index - right.index).map((item) => projectToDim(item.embedding));
}

async function embedMistral(texts: string[]): Promise<number[][]> {
  const key = process.env.MISTRAL_API_KEY;
  if (!key) throw new Error("MISTRAL_API_KEY est requis pour le fournisseur mistral.");
  const response = await fetch("https://api.mistral.ai/v1/embeddings", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.MISTRAL_EMBED_MODEL || "mistral-embed", input: texts }),
  });
  if (!response.ok) throw new Error(`Embeddings Mistral refusés (HTTP ${response.status}).`);
  const json = (await response.json()) as { data: { embedding: number[]; index: number }[] };
  return json.data.sort((left, right) => left.index - right.index).map((item) => projectToDim(item.embedding));
}

export function groundedMessages(question: string, passages: RankedChunk[]): ChatTurn[] {
  return [
    { role: "system", content: GROUNDED_SYSTEM_PROMPT },
    { role: "user", content: groundedUserPrompt(question, passages) },
  ];
}

type ChatCompletion = { choices?: { message?: { content?: string }; delta?: { content?: string } }[] };

export async function completeChat(messages: ChatTurn[], provider = resolveProvider()): Promise<string> {
  if (provider === "demo") throw new Error("Le fournisseur démo ne complète pas via une API.");
  const { url, key, model } = chatEndpoint(provider);
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: 0.1 }),
  });
  if (!response.ok) throw new Error(`Le modèle a répondu HTTP ${response.status}.`);
  const json = (await response.json()) as ChatCompletion;
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("Le modèle n'a renvoyé aucun texte.");
  return content;
}

export async function* streamChat(messages: ChatTurn[], provider = resolveProvider()): AsyncGenerator<string> {
  if (provider === "demo") throw new Error("Le fournisseur démo ne streame pas via une API.");
  const { url, key, model } = chatEndpoint(provider);
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: 0.1, stream: true }),
  });
  if (!response.ok || !response.body) throw new Error(`Le modèle a répondu HTTP ${response.status}.`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data) as ChatCompletion;
        const token = json.choices?.[0]?.delta?.content;
        if (token) yield token;
      } catch {
        // Ignore a partial SSE frame; the next read completes it.
      }
    }
  }
}

function chatEndpoint(provider: Exclude<ProviderId, "demo">): { url: string; key: string; model: string } {
  if (provider === "mistral") {
    const key = process.env.MISTRAL_API_KEY;
    if (!key) throw new Error("MISTRAL_API_KEY est requis pour le fournisseur mistral.");
    return {
      url: "https://api.mistral.ai/v1/chat/completions",
      key,
      model: process.env.MISTRAL_CHAT_MODEL || "mistral-small-latest",
    };
  }
  const open = openAiBase();
  return { url: `${open.base}/chat/completions`, key: open.key, model: open.chatModel };
}
