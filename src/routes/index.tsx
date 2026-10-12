import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/AuthForm";

const SITE_URL = "https://hamor2009.lovable.app";
const DESCRIPTION =
  "هامور شابك 361 — لعبة صيد وسفن عربية أونلاين: اصطد الأسماك، طوّر أسطولك، انضم للقبائل، نافس اللاعبين، وتاجر في المتجر. العب مجانًا من المتصفح.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "هامور شابك 361 — لعبة الصيد والسفن العربية أونلاين" },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        content:
          "هامور شابك 361, لعبة صيد, لعبة سفن, لعبة صيد عربية, العاب اونلاين, لعبة قبائل, لعبة صيد السمك, العاب متصفح, لعبة عربية",
      },
      { name: "robots", content: "index, follow" },
      { name: "language", content: "Arabic" },
      { property: "og:title", content: "هامور شابك 361 — لعبة الصيد والسفن العربية أونلاين" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      { property: "og:locale", content: "ar_SA" },
      { property: "og:site_name", content: "هامور شابك 361" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "هامور شابك 361 — لعبة الصيد والسفن العربية أونلاين" },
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
          alternateName: "Hamour Shabik 361",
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
