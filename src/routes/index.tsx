import { createFileRoute } from "@tanstack/react-router";
import { FishGame } from "@/components/FishGame";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "صياد البحر — لعبة صيد وسفن" },
      { name: "description", content: "اصطد السمك، بع في السوق، اشترِ السفن وهاجم اللاعبين بالصواريخ." },
      { property: "og:title", content: "صياد البحر — لعبة صيد وسفن" },
      { property: "og:description", content: "اصطد السمك، بع في السوق، اشترِ السفن وهاجم اللاعبين." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FishGame,
});
