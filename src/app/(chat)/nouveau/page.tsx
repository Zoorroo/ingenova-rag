import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/current-user";
import { ChatExperience } from "@/components/chat-experience";
import { scopeLine } from "@/lib/scope";

export const metadata: Metadata = { title: "Nouvelle question" };

export default async function NewQuestionPage() {
  const user = await requireUser();
  const scope = await scopeLine(user);
  return <ChatExperience key="nouveau" conversationId={null} title="Nouvelle question" scope={scope} initialMessages={[]} />;
}
