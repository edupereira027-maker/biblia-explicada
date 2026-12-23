import { GEMINI_WEB_URL } from '../../app/config';
import type { GeminiFallbackAdapter, GeminiFallbackResult } from '../../domain/ai';

export interface GeminiFallbackAdapterOptions {
  readonly url?: string;
  readonly clipboard?: { writeText(text: string): Promise<void> };
  readonly openWindow?: (url: string, target: string, features: string) => unknown;
}

export function createGeminiFallbackAdapter(
  options: GeminiFallbackAdapterOptions = {},
): GeminiFallbackAdapter {
  const targetUrl = options.url ?? GEMINI_WEB_URL;
  const openWindow =
    options.openWindow ??
    ((url: string, target: string, features: string) => {
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        return window.open(url, target, features);
      }
      return null;
    });

  return {
    async copyAndOpen(promptText: string): Promise<GeminiFallbackResult> {
      const clipboard =
        options.clipboard ??
        (typeof navigator !== 'undefined' ? navigator.clipboard : undefined);

      let copied = false;
      if (clipboard && typeof clipboard.writeText === 'function') {
        try {
          await clipboard.writeText(promptText);
          copied = true;
        } catch {
          copied = false;
        }
      }

      if (copied) {
        openWindow(targetUrl, '_blank', 'noopener,noreferrer');
      }

      return { copied, url: targetUrl };
    },
  };
}
