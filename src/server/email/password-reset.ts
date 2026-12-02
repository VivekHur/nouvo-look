import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { sendMail } from "./mailer";
import { appUrl, emailButton, emailLayout, emailP } from "./layout";

const MESSAGES = { en, fr } as const;

export function passwordResetLink(locale: "en" | "fr", token: string) {
  return `${appUrl()}/${locale}/account/reset?token=${encodeURIComponent(token)}`;
}

export async function sendPasswordResetEmail(to: { email: string; name: string }, token: string, locale: "en" | "fr") {
  const t = createTranslator({ locale, messages: MESSAGES[locale], namespace: "email" });
  const link = passwordResetLink(locale, token);
  await sendMail({
    to: to.email,
    subject: t("resetSubject"),
    html: emailLayout(
      locale,
      `${emailP(t("greeting", { name: to.name }))}${emailP(t("resetIntro"))}${emailButton(link, t("resetButton"))}${emailP(t("resetIgnore"), "color:#7a6d71;font-size:13px;margin-top:16px")}`,
      t("footer"),
    ),
    text: [t("greeting", { name: to.name }), "", t("resetIntro"), "", link, "", t("resetIgnore")].join("\n"),
  });
}
