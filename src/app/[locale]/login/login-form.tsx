"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { signIn, type LoginState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { setCurrentAccount } from "@/lib/outbox-account";

export function LoginForm() {
  const t = useTranslations("Login");
  const [state, action, pending] = useActionState<LoginState, FormData>((prev, form) => {
    // Se lee al enviar: así la página sigue siendo estática. Lo valida returnAfterLogin en el servidor.
    form.set("volver", new URLSearchParams(window.location.search).get("volver") ?? "");
    // Lo pendiente de quien estuvo antes en este celular no se envía con la cuenta que entra.
    setCurrentAccount(null);
    return signIn(prev, form);
  }, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        {t("email")}
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-10 rounded-lg border border-input bg-background px-3 text-base"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("password")}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-10 rounded-lg border border-input bg-background px-3 text-base"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {t(state.error)}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
