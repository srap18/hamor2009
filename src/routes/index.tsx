import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/AuthForm";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "هامور شابك 361 — لعبة الصيد الأصلية" },
      { name: "description", content: "لعبة هامور شابك 361 بصفحاتها ورسوماتها الأصلية: الصيد والسفن ومخزن الأسماك والمتجر." },
      { property: "og:title", content: "هامور شابك 361 — لعبة الصيد الأصلية" },
      { property: "og:description", content: "الصيد والسفن ومخزن الأسماك والمتجر برسومات لعبة هامور شابك 361 الأصلية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthForm,
});
