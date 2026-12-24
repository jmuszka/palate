import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WordPage from "../pages/WordPage/WordPage";
import SpeechLanguagesProvider from "../components/SpeechLanguages";

const { useSWRMock, navigateMock, mapGeometrySetterMock, toastMock, router } = vi.hoisted(() => ({
  useSWRMock: vi.fn(),
  navigateMock: vi.fn(),
  mapGeometrySetterMock: vi.fn(),
  toastMock: vi.fn(),
  router: { searchParams: new URLSearchParams() },
}));

vi.mock("swr", () => ({ default: useSWRMock }));
vi.mock("../lib/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/toast")>()),
  toast: toastMock,
}));
vi.mock("../components/Map", () => ({
  useMapGeometry: () => mapGeometrySetterMock,
  useMapHighlight: () => ({ highlight: null, setHighlight: vi.fn() }),
}));
vi.mock("../components/EtymologyTree", () => ({
  default: () => <div data-testid="etymology-tree" />,
}));
vi.mock("../components/FamilySunburst", () => ({
  default: () => <div data-testid="family-sunburst" />,
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useParams: () => ({ word: "test" }),
    useNavigate: () => navigateMock,
    useSearchParams: () => [router.searchParams],
  };
});

const etymologyData = {
  graph: { head: null, paths: [] },
  familyTree: { id: "root", name: "root", value: 1, children: [] },
  geojson: { type: "FeatureCollection", features: [] },
  ipa: "/tɛst/",
};

function mockSWR(etymology: unknown, history: unknown) {
  useSWRMock.mockImplementation((key: unknown) => {
    if (typeof key !== "string") return {};
    if (key.includes("/etymology")) return etymology;
    if (key.includes("/history")) return history;
    return {};
  });
}

function renderPage() {
  return render(
    <SpeechLanguagesProvider>
      <MemoryRouter>
        <WordPage />
      </MemoryRouter>
    </SpeechLanguagesProvider>,
  );
}

// Web Audio fake: jsdom implements none of it. Sources are collected here so
// tests can assert on playback regardless of which context instance made them.
interface FakeSource {
  buffer: unknown;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}
let sources: FakeSource[] = [];

class FakeAudioContext {
  state = "running";
  destination = {};
  resume = vi.fn(async () => {});
  decodeAudioData = vi.fn(async () => ({ duration: 0.5 }));
  createBufferSource() {
    const source: FakeSource = {
      buffer: null,
      onended: null,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    sources.push(source);
    return source;
  }
}

function wavResponse() {
  return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(16) };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function languagesResponse(languages: string[]) {
  return { ok: true, status: 200, json: async () => ({ languages }) };
}

// Audio and the supported-languages list are cached per URL at module level,
// so each test gets its own server origin to keep them from leaking between tests.
let serverCounter = 0;
let server = "";
// Requests for the supported-languages list go to languagesMock, everything
// else (audio) to audioFetchMock.
type FetchFn = (url: string, init?: RequestInit) => Promise<unknown>;
let languagesMock: ReturnType<typeof vi.fn<FetchFn>>;
let audioFetchMock: ReturnType<typeof vi.fn<FetchFn>>;
let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe("WordPage", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    useSWRMock.mockReset();
    navigateMock.mockReset();
    mapGeometrySetterMock.mockReset();
    toastMock.mockReset();
    router.searchParams = new URLSearchParams();
    sources = [];
    server = `https://api${++serverCounter}.example.test`;
    vi.stubEnv("VITE_SERVER_URL", server);
    vi.stubEnv("VITE_BEARER_TOKEN", "secret");
    languagesMock = vi.fn<FetchFn>(async () =>
      languagesResponse(["English", "French", "Ancient Greek"]),
    );
    audioFetchMock = vi.fn<FetchFn>(() => new Promise(() => {}));
    fetchMock = vi.fn<FetchFn>((url, init) =>
      url === `${server}/api/v1/speech/languages`
        ? languagesMock(url, init)
        : audioFetchMock(url, init),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("AudioContext", FakeAudioContext);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows a loading state", () => {
    mockSWR({ data: undefined, isLoading: true }, { data: undefined });

    renderPage();
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });

  it("shows an error state", () => {
    mockSWR({ data: undefined, isLoading: false, error: new Error("nope") }, { data: undefined });

    renderPage();
    expect(screen.getByText("We couldn't load this word. Please try again.")).toBeInTheDocument();
  });

  it("renders the tree and sunburst when data is loaded", () => {
    mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

    renderPage();

    expect(screen.getByRole("heading", { name: "test" })).toBeInTheDocument();
    expect(screen.getByText("/tɛst/")).toBeInTheDocument();
    expect(screen.getByTestId("etymology-tree")).toBeInTheDocument();
    expect(screen.getByTestId("family-sunburst")).toBeInTheDocument();
  });

  it("truncates the SEO description from a long history", () => {
    const longHistory = "a".repeat(200);
    mockSWR({ data: etymologyData, isLoading: false }, { data: { history: longHistory } });

    renderPage();

    const expected = `${longHistory.slice(0, 155)}…`;
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      expected,
    );
  });

  it("builds a fallback description when there is no history", () => {
    mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

    renderPage();

    const content = document.querySelector('meta[name="description"]')?.getAttribute("content");
    expect(content).toContain('"test"');
  });

  describe("pronunciation", () => {
    const audioUrl = (lang: string) => `${server}/api/v1/words/test/audio?lang=${lang}`;

    it("renders a pronounce button next to the IPA and preloads the audio with auth", async () => {
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();

      expect(await screen.findByRole("button", { name: "Pronounce test" })).toBeInTheDocument();
      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      const [url, init] = audioFetchMock.mock.calls[0];
      expect(url).toBe(audioUrl("English"));
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer secret");
    });

    it.each([
      ["null", { ...etymologyData, ipa: null }],
      ["empty", { ...etymologyData, ipa: "" }],
      ["missing", { ...etymologyData, ipa: undefined }],
    ])("renders no button and fetches no audio when the IPA is %s", async (_label, data) => {
      mockSWR({ data, isLoading: false }, { data: undefined });

      renderPage();
      await flush();

      expect(screen.queryByRole("button", { name: /pronounce/i })).not.toBeInTheDocument();
      expect(audioFetchMock).not.toHaveBeenCalled();
    });

    it("removes the button without a toast when the audio fails to load", async () => {
      const consoleError = vi.spyOn(console, "error");
      const response = deferred<unknown>();
      audioFetchMock.mockReturnValue(response.promise);
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      expect(await screen.findByRole("button", { name: "Pronounce test" })).toBeInTheDocument();

      response.resolve({ ok: false, status: 503, json: async () => ({ error: "unavailable" }) });
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Pronounce test" })).not.toBeInTheDocument(),
      );
      expect(toastMock).not.toHaveBeenCalled();
      expect(consoleError).not.toHaveBeenCalled();
    });

    it("queues a click made before the audio has loaded and plays it once", async () => {
      const response = deferred<ReturnType<typeof wavResponse>>();
      audioFetchMock.mockReturnValue(response.promise);
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      const button = await screen.findByRole("button", { name: "Pronounce test" });
      fireEvent.click(button);
      fireEvent.click(button);
      fireEvent.click(button);

      expect(button).toHaveAttribute("aria-busy", "true");
      await flush();
      expect(sources).toHaveLength(0);

      response.resolve(wavResponse());

      await waitFor(() => expect(sources).toHaveLength(1));
      await waitFor(() => expect(sources[0].start).toHaveBeenCalledTimes(1));
      await flush();
      expect(sources).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Pronounce test" })).not.toHaveAttribute(
        "aria-busy",
        "true",
      );
    });

    it("plays immediately when clicked after the audio has loaded", async () => {
      audioFetchMock.mockResolvedValue(wavResponse());
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      await flush();

      const button = screen.getByRole("button", { name: "Pronounce test" });
      fireEvent.click(button);
      expect(button).not.toHaveAttribute("aria-busy", "true");

      await waitFor(() => expect(sources).toHaveLength(1));
      expect(sources[0].start).toHaveBeenCalledTimes(1);
      expect(sources[0].connect).toHaveBeenCalled();
    });

    it("restarts playback when clicked while audio is playing", async () => {
      audioFetchMock.mockResolvedValue(wavResponse());
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      await flush();

      const button = screen.getByRole("button", { name: "Pronounce test" });
      fireEvent.click(button);
      await waitFor(() => expect(sources).toHaveLength(1));
      fireEvent.click(button);
      await waitFor(() => expect(sources).toHaveLength(2));

      expect(sources[0].stop).toHaveBeenCalled();
      expect(sources[1].start).toHaveBeenCalledTimes(1);
    });

    it("uses the lang query param over the head word's language", async () => {
      router.searchParams = new URLSearchParams({ lang: "French" });
      const data = {
        ...etymologyData,
        graph: { head: { Id: 1, Labels: [], Props: { term: "test", lang: "Latin" } }, paths: [] },
      };
      mockSWR({ data, isLoading: false }, { data: undefined });

      renderPage();

      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      expect(audioFetchMock.mock.calls[0][0]).toBe(audioUrl("French"));
    });

    it("falls back to the head word's language", async () => {
      const data = {
        ...etymologyData,
        graph: {
          head: { Id: 1, Labels: [], Props: { term: "test", lang: "Ancient Greek" } },
          paths: [],
        },
      };
      mockSWR({ data, isLoading: false }, { data: undefined });

      renderPage();

      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      expect(audioFetchMock.mock.calls[0][0]).toBe(audioUrl("Ancient%20Greek"));
    });

    it("falls back to English when there is no lang param or head language", async () => {
      const data = {
        ...etymologyData,
        graph: { head: { Id: 1, Labels: [], Props: { term: "test" } }, paths: [] },
      };
      mockSWR({ data, isLoading: false }, { data: undefined });

      renderPage();

      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      expect(audioFetchMock.mock.calls[0][0]).toBe(audioUrl("English"));
    });

    it("renders no button and fetches no audio when the language is unsupported", async () => {
      languagesMock.mockResolvedValue(languagesResponse(["French"]));
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      await waitFor(() => expect(languagesMock).toHaveBeenCalledTimes(1));
      await flush();

      expect(screen.getByText("/tɛst/")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /pronounce/i })).not.toBeInTheDocument();
      expect(audioFetchMock).not.toHaveBeenCalled();
    });

    it("waits for the languages list before showing the button or preloading", async () => {
      const response = deferred<ReturnType<typeof languagesResponse>>();
      languagesMock.mockReturnValue(response.promise);
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      await flush();

      expect(screen.getByText("/tɛst/")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /pronounce/i })).not.toBeInTheDocument();
      expect(audioFetchMock).not.toHaveBeenCalled();

      response.resolve(languagesResponse(["English"]));

      expect(await screen.findByRole("button", { name: "Pronounce test" })).toBeInTheDocument();
      await waitFor(() => expect(audioFetchMock).toHaveBeenCalledTimes(1));
      expect(audioFetchMock.mock.calls[0][0]).toBe(audioUrl("English"));
    });

    it("renders no button and no toast when the languages request fails", async () => {
      const consoleError = vi.spyOn(console, "error");
      languagesMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
      mockSWR({ data: etymologyData, isLoading: false }, { data: undefined });

      renderPage();
      await waitFor(() => expect(languagesMock).toHaveBeenCalledTimes(1));
      await flush();

      expect(screen.queryByRole("button", { name: /pronounce/i })).not.toBeInTheDocument();
      expect(audioFetchMock).not.toHaveBeenCalled();
      expect(toastMock).not.toHaveBeenCalled();
      expect(consoleError).not.toHaveBeenCalled();
    });
  });
});
