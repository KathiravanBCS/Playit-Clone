import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useState } from 'react';

import { parseSubtitles, type Cue } from '@/lib/subtitles';

/** Loads an external .srt / .vtt file picked by the user. */
export function useExternalSubtitles() {
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const pick = useCallback(async () => {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/x-subrip', 'text/vtt', 'text/plain', '*/*'], copyToCacheDirectory: true });
    if (res.canceled) return;
    const asset = res.assets[0];
    if (!/\.(srt|vtt)$/i.test(asset.name)) {
      setError('Pick a .srt or .vtt subtitle file.');
      return;
    }
    const text = await new File(asset.uri).text();
    const parsed = parseSubtitles(text);
    if (!parsed.length) {
      setError('No subtitles found in that file.');
      return;
    }
    setCues(parsed);
    setName(asset.name);
    setOffset(0);
  }, []);

  const clear = useCallback(() => {
    setCues(null);
    setName(null);
  }, []);

  return { cues, name, offset, setOffset, pick, clear, error };
}
