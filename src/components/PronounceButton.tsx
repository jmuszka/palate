import { useEffect, useState } from "react";
import { Loader2, Volume2 } from "lucide-react";
import { ApiError, fetchAudio } from "../lib/fetcher";

// Raw audio per URL, shared across mounts so revisiting a word doesn't refetch.
const audioCache = new Map<string, Promise<ArrayBuffer>>();
// Decoded audio per URL, decoded on the shared AudioContext below.
const decodedCache = new Map<string, Promise<AudioBuffer>>();

let audioContext: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;

function loadAudio(url: string): Promise<ArrayBuffer> {
  let promise = audioCache.get(url);
  if (!promise) {
    promise = fetchAudio(url);
    // A 404 means there is no voice for the language, which won't change, so
    // keep it cached. Other failures (429, 503, network) may be transient.
    promise.catch((err: unknown) => {
      if (!(err instanceof ApiError && err.status === 404)) audioCache.delete(url);
    });
    audioCache.set(url, promise);
  }
  return promise;
}

// Must be called synchronously from a user gesture so the browser lets the
// context produce sound.
function unlockAudioContext(): AudioContext {
  audioContext ??= new AudioContext();
  if (audioContext.state === "suspended") void audioContext.resume().catch(() => {});
  return audioContext;
}

function play(ctx: AudioContext, buffer: AudioBuffer) {
  if (currentSource) {
    try {
      currentSource.stop();
    } catch {
      // Already stopped.
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.onended = () => {
    if (currentSource === source) currentSource = null;
  };
  currentSource = source;
  source.start(0);
}

function decodeAndPlay(ctx: AudioContext, url: string, data: ArrayBuffer): Promise<void> {
  let decoded = decodedCache.get(url);
  if (!decoded) {
    // decodeAudioData detaches its input, so decode a copy and keep the cached bytes usable.
    decoded = ctx.decodeAudioData(data.slice(0));
    decoded.catch(() => decodedCache.delete(url));
    decodedCache.set(url, decoded);
  }
  return decoded.then((buffer) => play(ctx, buffer));
}

type AudioState = { url: string; data: ArrayBuffer } | { url: string; failed: true };

export default function PronounceButton({ word, lang }: { word: string; lang: string }) {
  const url = `${import.meta.env.VITE_SERVER_URL}/api/v1/words/${encodeURIComponent(word)}/audio?lang=${encodeURIComponent(lang)}`;
  const [audio, setAudio] = useState<AudioState | null>(null);
  const [queuedUrl, setQueuedUrl] = useState<string | null>(null);

  // Preload in the background as soon as the button mounts.
  useEffect(() => {
    let cancelled = false;
    loadAudio(url).then(
      (data) => !cancelled && setAudio({ url, data }),
      () => !cancelled && setAudio({ url, failed: true }),
    );
    return () => {
      cancelled = true;
    };
  }, [url]);

  const current = audio?.url === url ? audio : null;
  const data = current && "data" in current ? current.data : null;
  const failed = current !== null && "failed" in current;
  const waiting = queuedUrl === url && !failed;

  // Play a click that arrived before the preload finished, once it lands.
  useEffect(() => {
    if (queuedUrl !== url || !data || !audioContext) return;
    setQueuedUrl(null);
    decodeAndPlay(audioContext, url, data).catch(() => setAudio({ url, failed: true }));
  }, [queuedUrl, url, data]);

  if (failed) return null;

  const handleClick = () => {
    const ctx = unlockAudioContext();
    if (data) decodeAndPlay(ctx, url, data).catch(() => setAudio({ url, failed: true }));
    else setQueuedUrl(url);
  };

  const Icon = waiting ? Loader2 : Volume2;

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Pronounce ${word}`}
      aria-busy={waiting || undefined}
      className="inline-flex items-center self-center text-sm text-zinc-500 hover:text-zinc-800 transition-colors"
    >
      <Icon className={waiting ? "size-4 animate-spin" : "size-4"} aria-hidden="true" />
    </button>
  );
}
