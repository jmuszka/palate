import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import SpeechLanguagesProvider, { useSpeechLanguages } from "../components/SpeechLanguages";

const { toastMock } = vi.hoisted(() => ({ toastMock: vi.fn() }));

vi.mock("../lib/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/toast")>()),
  toast: toastMock,
}));

function Consumer() {
  const languages = useSpeechLanguages();
  return (
    <p data-testid="languages">{languages ? [...languages].join(",") || "none" : "loading"}</p>
  );
}

function renderProvider() {
  return render(
    <SpeechLanguagesProvider>
      <p>child content</p>
      <Consumer />
    </SpeechLanguagesProvider>,
  );
}

// The list is cached per URL at module level, so each test gets its own origin.
let serverCounter = 0;
let server = "";
let fetchMock: ReturnType<typeof vi.fn>;

describe("SpeechLanguagesProvider", () => {
  beforeEach(() => {
    toastMock.mockReset();
    server = `https://speech${++serverCounter}.example.test`;
    vi.stubEnv("VITE_SERVER_URL", server);
    vi.stubEnv("VITE_BEARER_TOKEN", "secret");
    fetchMock = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders children without waiting for the list", () => {
    renderProvider();
    expect(screen.getByText("child content")).toBeInTheDocument();
    expect(screen.getByTestId("languages")).toHaveTextContent("loading");
  });

  it("requests the languages once with auth and exposes them", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ languages: ["English", "French"] }),
    });

    const { rerender } = renderProvider();
    await waitFor(() =>
      expect(screen.getByTestId("languages")).toHaveTextContent("English,French"),
    );
    rerender(
      <SpeechLanguagesProvider>
        <Consumer />
      </SpeechLanguagesProvider>,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${server}/api/v1/speech/languages`);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer secret");
  });

  it("treats a failed request as an empty list without a toast", async () => {
    const consoleError = vi.spyOn(console, "error");
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("languages")).toHaveTextContent("none"));
    expect(toastMock).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });
});
