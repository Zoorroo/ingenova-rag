import { getOptionalUser } from "@/lib/auth/current-user";
import { chatSchema } from "@/lib/validation/schemas";
import { ask } from "@/server/converse";

export async function POST(request: Request) {
  const user = await getOptionalUser();
  if (!user) return Response.json({ error: "Non authentifié." }, { status: 401 });
  const parsed = chatSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Question invalide." }, { status: 400 });
  }
  try {
    const result = await ask(user, parsed.data.question, parsed.data.conversationId ?? null);
    const text = result.answer.text;
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const send = (payload: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        send({ type: "meta", conversationId: result.conversationId });
        const parts = text.split(/(\s+)/);
        for (const part of parts) {
          if (part) send({ type: "token", text: part });
        }
        send({
          type: "done",
          conversationId: result.conversationId,
          content: result.answer.text,
          citations: result.answer.citations,
          meta: {
            retrieved: result.answer.retrieved,
            kept: result.answer.kept,
            refusal: result.answer.refusal,
            model: result.answer.model,
            provider: result.answer.provider,
            aclLabel: result.answer.aclLabel,
          },
        });
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "La réponse a échoué.";
    return Response.json({ error: message }, { status: 500 });
  }
}
