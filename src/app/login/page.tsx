import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const instant = false;
import { getOptionalUser } from "@/lib/auth/current-user";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage() {
  const user = await getOptionalUser();
  if (user) redirect("/");
  return (
    <main id="contenu" className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-6 py-16">
      <div className="flex items-center gap-2.5 text-[17px] font-semibold">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent font-serif text-base text-white italic">i</span>
        Ingénova Doc
      </div>
      <h1 className="mt-8 text-[28px] font-semibold tracking-tight">L’assistant des procédures</h1>
      <p className="mt-2 text-muted">
        Il ne répond qu’à partir des documents que votre profil a le droit de lire, et il cite la page.
      </p>
      <LoginForm />
    </main>
  );
}
