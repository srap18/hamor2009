import { createFileRoute } from "@tanstack/react-router";
import { BattleScreen } from "@/components/BattleScreen";

export const Route = createFileRoute("/battle")({
  head: () => ({
    meta: [
      { title: "المعركة — سلطان الصحراء" },
      { name: "description", content: "ساحة المعركة: فرسان يزحفون، رماة يطلقون، ضربات وسهام تطير في الوقت الحقيقي." },
    ],
  }),
  component: BattleScreen,
});
