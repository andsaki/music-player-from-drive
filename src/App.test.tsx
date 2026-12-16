import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { GOOGLE_TOKEN_SCOPE_VERSION, LOCAL_STORAGE_KEYS } from "./constants";
import type { DriveFile } from "./types";

vi.mock("@react-oauth/google", () => ({
  useGoogleLogin: () => vi.fn(),
}));

const mockedFetch = vi.fn<typeof fetch>();

const folderOneTrack: DriveFile = {
  id: "track-1",
  name: "Folder One Song.mp3",
  mimeType: "audio/mpeg",
  modifiedTime: "2026-04-21T00:00:00.000Z",
  parents: ["folder-one"],
};

const folderTwoTrack: DriveFile = {
  id: "track-2",
  name: "Folder Two Song.mp3",
  mimeType: "audio/mpeg",
  modifiedTime: "2026-04-20T00:00:00.000Z",
  parents: ["folder-two"],
};

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockedFetch);
    localStorage.clear();
    localStorage.setItem(LOCAL_STORAGE_KEYS.GOOGLE_ACCESS_TOKEN, "test-token");
    localStorage.setItem(LOCAL_STORAGE_KEYS.TOKEN_EXPIRY, String(Date.now() + 60_000));
    localStorage.setItem(LOCAL_STORAGE_KEYS.TOKEN_SCOPE_VERSION, GOOGLE_TOKEN_SCOPE_VERSION);
    localStorage.setItem(
      LOCAL_STORAGE_KEYS.FOLDER_OPTIONS,
      JSON.stringify([
        { id: "all", name: "All Folders" },
        { id: "folder-one", name: "Folder One" },
        { id: "folder-two", name: "Folder Two" },
      ]),
    );

    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:audio-url");
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  });

  it("ドライブ上の更新日時ではなく書き出し日順で試聴版を表示する", async () => {
    const older = {
      ...folderOneTrack,
      name: "1201 旧版｜テスト曲.mp3",
      modifiedTime: "2026-12-16T03:53:00Z",
    };
    const latest = {
      ...folderOneTrack,
      id: "latest",
      name: "1214 新版｜テスト曲.mp3",
      modifiedTime: "2026-12-15T10:00:00Z",
    };
    mockedFetch.mockImplementation(async (input) => {
      const query = new URL(String(input)).searchParams.get("q") ?? "";
      return Response.json({ files: query.includes("'folder-one'") ? [older, latest] : [] });
    });

    render(<App />);

    const newerTitle = await screen.findByText(latest.name);
    const olderTitle = screen.getByText(older.name);
    expect(newerTitle.compareDocumentPosition(olderTitle) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
  });

  it("再生中にフォルダのプルダウンを変更しても音楽を停止しない", async () => {
    mockedFetch.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("alt=media")) {
        return new Response("audio", { status: 200 });
      }

      const q = new URL(url).searchParams.get("q") ?? "";
      if (q.includes("'folder-one'")) {
        return Response.json({ files: [folderOneTrack] });
      }
      if (q.includes("'folder-two'")) {
        return Response.json({ files: [folderTwoTrack] });
      }
      return Response.json({ files: [] });
    });

    const user = userEvent.setup();
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, "pause");

    render(<App />);

    await user.click(await screen.findByText("Folder One Song.mp3"));
    await waitFor(() => {
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    });

    await user.click(screen.getByRole("combobox", { name: "フォルダを選択" }));
    await user.click(await screen.findByRole("option", { name: "Folder Two" }));

    await waitFor(() => {
      expect(screen.getByText("Folder Two Song.mp3")).toBeInTheDocument();
    });
    expect(screen.getAllByText("Folder One Song.mp3").length).toBeGreaterThan(0);
    expect(pauseSpy).not.toHaveBeenCalled();
  });
});
