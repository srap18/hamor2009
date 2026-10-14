import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/AuthForm";

const SITE_URL = "https://www.hamorshabak.com";
const DESCRIPTION = "انضم إلى هامور شابك 361، لعبة الصيد والسفن العربية المجانية. اصطد الأسماك، قاتل الأعداء، طوّر أسطولك، كوّن التحالفات وسيطر على البحار. العب مجانًا من المتصفح.";
  "هامور شابك 361 — لعبة صيد وسفن عربية أونلاين: اصطد الأسماك، طوّر أسطولك، انضم للقبائل، نافس اللاعبين، وتاجر في المتجر. العب مجانًا من المتصفح.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "هامور شابك 361 | أفضل لعبة صيد وسفن عربية أونلاين مجانية" },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        content: "هامور شابك 361, هامور شابك, هامور شابك القديم, هامور المحيط, ملوك المحيط, أعماق المحيط, ملوك القراصنة, زعيم القراصنة, ملك القراصنة, هامور 360, هامور 361, شابك 360, لعبة صيد سمك, لعبة صيد, لعبة سفن, لعبة قراصنة, لعبة بحرية, لعبة أونلاين عربية, لعبة متصفح, لعبة حروب بحرية, لعبة استراتيجية, لعبة قتال أونلاين, أفضل لعبة قراصنة, ألعاب قراصنة, ألعاب بحرية, ألعاب استراتيجية عربية, لعبة قبائل, لعبة صيد السمك, لعبة عربية, لعبة أسطول, Pirate Game, Pirate Kings, Online Pirate Game, Browser Pirate Game, Hamour Shabik, Hamor 360",
      },
      { name: "robots", content: "index, follow" },
      { name: "language", content: "Arabic" },
      { property: "og:title", content: "هامور شابك 361 | أفضل لعبة صيد وسفن عربية أونلاين مجانية" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      { property: "og:locale", content: "ar_SA" },
      { property: "og:site_name", content: "هامور شابك 361" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "هامور شابك 361 | أفضل لعبة صيد وسفن عربية أونلاين مجانية" },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: SITE_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "VideoGame",
          name: "هامور شابك 361",
          alternateName: [
            "Hamour Shabik 361",
            "هامور شابك القديم",
            "هامور المحيط",
            "هامور 360",
            "شابك 360",
            "Hamour 360",
            "Shabik 360"
          ],
          description: DESCRIPTION,
          url: SITE_URL,
          inLanguage: "ar",
          genre: ["صيد", "سفن", "مغامرات", "أونلاين"],
          gamePlatform: "Web Browser",
          applicationCategory: "Game",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "SAR" },
        }),
      },
    ],
  }),
  component: AuthForm,
});
