import { useEffect, useState } from 'react';
import originalInterface from '@/lib/original-game/interface.html?raw';
import originalGameplay from '@/lib/original-game/gameplay.js?raw';
import offlineAdapter from '@/lib/original-game/offline.js?raw';
import startGame from '@/lib/original-game/start.js?raw';
import assets from '@/lib/original-game/assets.json';

function createOriginalDocument() {
  const replaceAssets = (source: string) => source.replace(
    /(?:https:\/\/oceanage2-b0350\.web\.app\/assets\/|\.\.\/oceanage2-b0350\.web\.app\/assets\/)([a-zA-Z0-9_.-]+)/g,
    (url, name: string) => assets[name as keyof typeof assets] || url,
  );
  const script = (source: string) => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'none'; media-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">`;
  return replaceAssets(originalInterface)
    .replace('<head>', `<head>${policy}`)
    .replace('</body>', `${script(offlineAdapter)}${script(replaceAssets(originalGameplay))}${script(startGame)}</body>`);
}

export function OriginalFishGame() {
  const [document, setDocument] = useState<string>();
  useEffect(() => { setDocument(createOriginalDocument()); }, []);
  return <main className="original-game-shell">
    {document && <iframe title="هامور — اللعبة الأصلية" className="original-game-frame" sandbox="allow-scripts allow-same-origin" srcDoc={document} />}
  </main>;
}