import { createFileRoute } from "@tanstack/react-router";
import { CityScreen } from "@/components/CityScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "سلطان الصحراء — لعبة استراتيجية عربية" },
      { name: "description", content: "ابنِ مملكتك في الصحراء، درّب جيوش الفرسان والرماة، وخُض معارك حقيقية بحركة الجيش." },
      { property: "og:title", content: "سلطان الصحراء" },
      { property: "og:description", content: "لعبة استراتيجية عربية على الويب — مدينة، جيش، ومعارك متحركة." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: CityScreen,
});
