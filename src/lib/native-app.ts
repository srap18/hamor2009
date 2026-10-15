// Android app bridge: uses plugins injected by the native wrapper at runtime
// (window.Capacitor.Plugins), so no native packages enter the web bundle.
import { supabase } from '@/integrations/supabase/client';

export const APP_AUTH_LINK = 'com.hamorshabak.game://auth';

type Plugins = Record<string, any>;
type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Plugins };

function cap(): Cap | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: Cap }).Capacitor;
}

export function isNativeApp(): boolean {
  try { return !!cap()?.isNativePlatform?.(); } catch { return false; }
}

function plugins(): Plugins { return cap()?.Plugins ?? {}; }

/** Opens Google sign-in in a Chrome Custom Tab; the app gets the session back via deep link. */
export async function nativeGoogleSignIn(): Promise<boolean> {
  const Browser = plugins().Browser;
  if (!isNativeApp() || !Browser?.open) return false;
  const origin = window.location.origin;
  const url = `${origin}/~oauth/initiate?provider=google&redirect_uri=${encodeURIComponent(`${origin}/auth/native`)}`;
  await Browser.open({ url });
  return true;
}

async function handleAuthUrl(url: string) {
  const at = url.indexOf('#'), q = url.indexOf('?');
  const params = new URLSearchParams(at !== -1 ? url.slice(at + 1) : q !== -1 ? url.slice(q + 1) : '');
  const access = params.get('access_token'), refresh = params.get('refresh_token'), code = params.get('code');
  try { await plugins().Browser?.close?.(); } catch { /* already closed */ }
  try {
    if (access && refresh) { const { error } = await supabase.auth.setSession({ access_token: access, refresh_token: refresh }); if (error) return; }
    else if (code) { const { error } = await supabase.auth.exchangeCodeForSession(code); if (error) return; }
    else return;
  } catch { return; }
  window.location.replace('/play');
}

let installed = false;
export function installNativeApp() {
  if (installed || !isNativeApp()) return;
  installed = true;
  document.documentElement.classList.add('native-app');
  const App = plugins().App;
  try {
    App?.addListener?.('appUrlOpen', ({ url }: { url?: string }) => {
      if (typeof url === 'string' && url.startsWith(APP_AUTH_LINK)) void handleAuthUrl(url);
    });
    App?.addListener?.('backButton', ({ canGoBack }: { canGoBack: boolean }) => {
      const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
      const close = dialog?.querySelector<HTMLElement>('[aria-label="إغلاق"]');
      if (close) { close.click(); return; }
      if (canGoBack || window.history.length > 1) window.history.back(); else App.minimizeApp?.();
    });
  } catch { /* plugin unavailable */ }
}
