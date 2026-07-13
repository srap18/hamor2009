import { createFileRoute } from "@tanstack/react-router";
import { ArmyScreen } from "@/components/ArmyScreen";

export const Route = createFileRoute("/army")({
  head: () => ({
    meta: [
      { title: "الثكنة — سلطان الصحراء" },
      { name: "description", content: "درّب المشاة والرماة والفرسان قبل الانطلاق للمعركة." },
    ],
  }),
  component: ArmyScreen,
});
