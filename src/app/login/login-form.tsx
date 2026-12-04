"use client";

import { useActionState, useState } from "react";
import { DEMO_PASSWORD } from "@/lib/demo";
import { signIn } from "@/server/actions";
import { DEMO_ACCOUNTS } from "@/components/demo-accounts";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});
  const [email, setEmail] = useState<string>(DEMO_ACCOUNTS[0].email);

  return (
    <form action={action} className="mt-8 grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="text-xs font-medium tracking-wide text-muted uppercase">Comptes de démonstration</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => {
            const selected = email === account.email;
            return (
              <button
                key={account.email}
                type="button"
                data-testid={`account-${account.initials}`}
                onClick={() => setEmail(account.email)}
                className={`rounded-[10px] border px-3 py-2 text-left ${selected ? "border-accent bg-accent-soft" : "border-line bg-white"}`}
              >
                <span className="block font-medium">{account.name}</span>
                <span className="text-xs text-muted">{account.title}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="grid gap-1 text-xs font-medium text-muted">
        E-mail
        <input
          name="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          data-testid="login-email"
          className="rounded-[9px] border border-line bg-white px-3 py-2 text-sm font-normal text-ink"
        />
      </label>
      <label className="grid gap-1 text-xs font-medium text-muted">
        Mot de passe
        <input
          name="password"
          type="password"
          required
          defaultValue={DEMO_PASSWORD}
          data-testid="login-password"
          className="rounded-[9px] border border-line bg-white px-3 py-2 text-sm font-normal text-ink"
        />
      </label>
      {state.error ? <p className="text-sm text-[#9a3412]">{state.error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        data-testid="login-submit"
        className="rounded-[9px] bg-accent px-4 py-2.5 font-medium text-white disabled:opacity-60"
      >
        {pending ? "Connexion…" : "Entrer"}
      </button>
      <p className="text-xs text-muted">
        Mot de passe commun des comptes fictifs : <span className="font-mono">{DEMO_PASSWORD}</span>
      </p>
    </form>
  );
}
