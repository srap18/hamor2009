import { createFileRoute } from "@tanstack/react-router";
import { OriginalFishGame } from "@/components/OriginalFishGame";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "هامور — لعبة الصيد الأصلية" },
      { name: "description", content: "لعبة هامور بصفحاتها ورسوماتها الأصلية: الصيد والسفن ومخزن الأسماك والمتجر." },
      { property: "og:title", content: "هامور — لعبة الصيد الأصلية" },
      { property: "og:description", content: "الصيد والسفن ومخزن الأسماك والمتجر برسومات لعبة هامور الأصلية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OriginalFishGame,
});
