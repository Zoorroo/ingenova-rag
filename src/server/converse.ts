import "server-only";
import type { Profile } from "../lib/domain/types";
import { getRepository } from "../lib/data/repository";
import { AccessError, type NewMessage } from "../lib/data/memory-repository";
import { answerFromScores, finishRemote, retrievalQuery, type LocalAnswer } from "../lib/rag/ask";
import { composeExtractive, refusalText } from "../lib/rag/compose";
import { embedTexts, completeChat, providerModel, resolveProvider } from "../lib/rag/provider";
import { groundedMessages } from "../lib/rag/provider";
import { outOfVocabulary, rankChunks, selectPassages, shouldAnswer } from "../lib/rag/rerank";

export async function ask(profile: Profile, question: string, conversationId: string | null): Promise<{ conversationId: string; answer: LocalAnswer }> {
  const repo = getRepository();
  let conversation = conversationId ? await repo.getConversation(conversationId, profile.id) : null;
  const history = conversation ? await repo.getMessages(conversation.id, profile.id) : [];
  const previous = [...history].reverse().find((message) => message.role === "user")?.content ?? null;
  if (!conversation) {
    conversation = await repo.createConversation(profile.id, question.replace(/\s+/g, " ").slice(0, 72));
  }
  await repo.addMessage({ conversationId: conversation.id, role: "user", content: question });

  const provider = resolveProvider();
  const searchText = retrievalQuery(question, previous);
  const [embedding] = await embedTexts([searchText], provider);
  const found = await repo.search(profile, searchText, embedding);
  const ranked = rankChunks(searchText, found.scored);
  const oov = outOfVocabulary(searchText, found.vocab);
  const allow = shouldAnswer(ranked[0], oov, provider);
  const passages = allow ? selectPassages(ranked) : [];

  let answer: LocalAnswer;
  if (!allow || passages.length === 0) {
    const composed = { refusal: true, text: refusalText(question), citations: [] as LocalAnswer["citations"] };
    answer = {
      ...composed,
      retrieved: found.scored.length,
      kept: 0,
      score: ranked[0]?.score ?? 0,
      model: providerModel(provider),
      provider,
      aclLabel: answerFromScores(question, profile, [], null, provider).answer.aclLabel,
    };
  } else if (provider === "demo") {
    const composed = composeExtractive(question, passages);
    answer = {
      ...composed,
      retrieved: found.scored.length,
      kept: composed.citations.length,
      score: ranked[0]?.score ?? 0,
      model: providerModel(provider),
      provider,
      aclLabel: answerFromScores(question, profile, [], null, provider).answer.aclLabel,
    };
  } else {
    const text = await completeChat(groundedMessages(question, passages), provider);
    answer = finishRemote(question, profile, text, passages, found.scored.length, provider, providerModel(provider));
  }

  const saved: NewMessage = {
    conversationId: conversation.id,
    role: "assistant",
    content: answer.text,
    citations: answer.citations,
    meta: {
      retrieved: answer.retrieved,
      kept: answer.kept,
      refusal: answer.refusal,
      model: answer.model,
      provider: answer.provider,
      aclLabel: answer.aclLabel,
    },
  };
  await repo.addMessage(saved);
  await repo.addAudit({
    actorId: profile.id,
    actorName: profile.fullName,
    action: answer.refusal ? "Refus" : "Réponse",
    detail: question.slice(0, 180),
  });
  return { conversationId: conversation.id, answer };
}

export function isAccessError(error: unknown): error is AccessError {
  return error instanceof AccessError;
}
