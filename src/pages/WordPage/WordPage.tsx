import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import EtymologyTree, { type EtymologyData } from "../../components/EtymologyTree";
import BackButton from "../../components/BackButton";
import FamilySunburst from "../../components/FamilySunburst";
import PronounceButton from "../../components/PronounceButton";
import { useSpeechLanguages } from "../../components/SpeechLanguages";
import { useMapGeometry, useMapHighlight } from "../../components/Map";
import useSWR from "swr";
import { useSEO, siteUrl } from "../../lib/seo";

export default function WordPage() {
  const { word } = useParams<{ word: string }>();
  const [searchParams] = useSearchParams();
  const setMapGeometry = useMapGeometry();
  const { highlight, setHighlight } = useMapHighlight();
  const speechLanguages = useSpeechLanguages();

  useEffect(() => {
    setHighlight(null);
    return () => setHighlight(null);
  }, [word, setHighlight]);

  const qs = searchParams.toString();
  const suffix = qs ? `?${qs}` : "";
  const base = word
    ? `${import.meta.env.VITE_SERVER_URL}/api/v1/words/${encodeURIComponent(word)}`
    : null;

  const {
    data: etymology,
    isLoading: loading,
    error,
  } = useSWR<EtymologyData>(base ? `${base}/etymology${suffix}` : null);
  const { data: historyData } = useSWR<{ history?: string }>(
    base ? `${base}/history${suffix}` : null,
  );

  const history = historyData?.history ?? null;
  const lang = searchParams.get("lang") || etymology?.graph?.head?.Props?.lang || "English";
  // Only offer audio for languages the backend has a voice for, once that list has loaded.
  const canPronounce = speechLanguages?.has(lang) ?? false;

  const description = history
    ? history.length > 155
      ? `${history.slice(0, 155)}…`
      : history
    : word
      ? `Explore the etymology, language family, and geographic journey of "${word}" on EtymoMap.`
      : undefined;

  useSEO({
    title: word ? `${word} - EtymoMap` : "EtymoMap",
    description,
    path: word ? `/words/${encodeURIComponent(word)}` : undefined,
    type: "article",
    jsonLd: word
      ? {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: `${word} - EtymoMap`,
          url: siteUrl(`/words/${encodeURIComponent(word)}`),
          isPartOf: { "@type": "WebSite", name: "EtymoMap", url: siteUrl("/") },
        }
      : undefined,
  });

  useEffect(() => {
    setMapGeometry(etymology?.geojson ?? null);
    return () => setMapGeometry(null);
  }, [etymology, setMapGeometry]);

  return (
    <>
      <BackButton />
      <div className="flex items-baseline gap-3">
        <h1 className="text-zinc-900 text-2xl font-semibold">{word}</h1>
        {word && etymology?.ipa && (
          <span className="flex items-baseline gap-1.5">
            <span className="text-zinc-500 text-sm">{etymology.ipa}</span>
            {canPronounce && <PronounceButton word={word} lang={lang} />}
          </span>
        )}
      </div>
      {loading && <p className="text-zinc-500 text-sm">Loading…</p>}
      {error && !loading && (
        <p className="text-red-400 text-sm">We couldn't load this word. Please try again.</p>
      )}
      {etymology !== undefined && !loading && (
        <>
          <h2 className="text-zinc-900 text-lg font-semibold">Etymology</h2>
          <EtymologyTree data={etymology} />
          <h2 className="text-zinc-900 text-lg font-semibold">Family Tree</h2>
          <FamilySunburst
            familyTree={etymology.familyTree}
            highlight={highlight}
            onHover={setHighlight}
          />
        </>
      )}
      {history && (
        <>
          <h2 className="text-zinc-900 text-lg font-semibold">History</h2>
          <p className="text-zinc-600 text-sm">{history}</p>
        </>
      )}
    </>
  );
}
