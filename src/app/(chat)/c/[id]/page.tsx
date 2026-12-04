import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getRepository } from "@/lib/data/repository";
import { ChatExperience } from "@/components/chat-experience";
import { scopeLine } from "@/lib/scope";

export const metadata: Metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const repo = getRepository();
  const conversation = await repo.getConversation(id, user.id);
  if (!conversation) notFound();
  const [messages, scope] = await Promise.all([repo.getMessages(id, user.id), scopeLine(user)]);
  return (
    <ChatExperience
      key={messages.map((message) => message.id).join("|")}
      conversationId={id}
      title={conversation.title}
      scope={scope}
      initialMessages={messages}
    />
  );
}
