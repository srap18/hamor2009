import { createFileRoute, Link } from '@tanstack/react-router';
import { AdminPanel, panelQuery } from '@/components/AdminPanel';
import { Button } from '@/components/ui/button';
export const Route = createFileRoute('/_authenticated/admin')({
 loader:({context})=>context.queryClient.ensureQueryData(panelQuery),
 head:()=>({meta:[{title:'هامور شابك 361 — مركز الإدارة'},{name:'description',content:'إدارة اللاعبين والهدايا والعقوبات والفعاليات والصلاحيات في هامور شابك 361.'},{property:'og:title',content:'هامور شابك 361 — مركز الإدارة'},{property:'og:description',content:'مركز إدارة اللاعبين والفعاليات والمشرفين.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:AdminPanel,
 errorComponent:()=> <main dir="rtl" className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-5 p-8"><h1 className="text-2xl font-bold">تعذر فتح لوحة الإدارة</h1><p>تأكد من صلاحيات حسابك ثم حاول مجددًا.</p><Button asChild><Link to="/play">العودة للعبة</Link></Button></main>,
});
