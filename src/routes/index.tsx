import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/AuthForm";

const SITE_URL = "https://www.hamorshabak.com/";
const TITLE = "هامور شابك 361 — الذكريات لا تموت… بل تُستعاد.";
const DESCRIPTION = "هامور شابك 361: لعبة صيد السمك والسفن والقراصنة العربية أونلاين. اصطد الأسماك، طوّر أسطولك، انضم للقبائل ونافس اللاعبين في معارك بحرية من المتصفح.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        // Search vocabulary only: Google ignores this tag, and other game brands are not aliases.
        content: "هامور, هامور شابك, هامور شابك 361, هامور 361, شابك 360, هامور 360, هامور شابك 360, قراصنة, قراصنه, لعبة قراصنة عربية, ملوك القراصنة, ملوك القراصنه, زعيم القراصنة, ملك القراصنة, لعبة صيد السمك, لعبة سفن, لعبة بحرية, لعبة أونلاين عربية, لعبة متصفح, لعبة حروب بحرية, لعبة استراتيجية, لعبة قبائل, أسطول, غواصات, سوق السمك, تجارة سمك, فعاليات القبائل, Hamour Shabik, Hamor 360, Pirate Game, Online Pirate Game, Browser Pirate Game",
      },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "language", content: "Arabic" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      { property: "og:locale", content: "ar_SA" },
      { property: "og:site_name", content: "هامور شابك 361" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: TITLE },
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
          alternateName: ["Hamour Shabik 361", "هامور شابك", "Hamour Shabik"],
          description: DESCRIPTION,
          url: SITE_URL,
          inLanguage: "ar",
          genre: ["صيد السمك", "سفن", "قراصنة", "استراتيجية", "مغامرات"],
          gamePlatform: "Web Browser",
          applicationCategory: "Game",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "SAR" },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${SITE_URL}#website`,
          name: "هامور شابك 361",
          alternateName: ["هامور شابك", "Hamour Shabik 361"],
          url: SITE_URL,
          inLanguage: "ar",
          description: DESCRIPTION,
        }),
      },
    ],
  }),
  component: AuthForm,
});
