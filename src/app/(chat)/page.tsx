import { redirect } from "next/navigation";

export const instant = false;
import { requireUser } from "@/lib/auth/current-user";
import { getRepository } from "@/lib/data/repository";

export default async function HomePage() {
  const user = await requireUser();
  const conversations = await getRepository().listConversations(user.id);
  if (conversations[0]) redirect(`/c/${conversations[0].id}`);
  redirect("/nouveau");
}
