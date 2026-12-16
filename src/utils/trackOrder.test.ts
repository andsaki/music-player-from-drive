import { describe, expect, it } from "vitest";
import { sortTracksByExportDate } from "./trackOrder";

const track = (name: string, modifiedTime: string) => ({ name, modifiedTime });

describe("sortTracksByExportDate", () => {
  it("keeps the new preview above older versions even if the older filenames were just edited", () => {
    const older = track("1201 旧版｜テスト曲.mp3", "2026-12-16T03:53:00Z");
    const latest = track("1214 新版｜テスト曲.mp3", "2026-12-15T10:00:00Z");
    const november = track("1126 初期版｜テスト曲.mp3", "2026-12-16T04:00:00Z");
    const inputs = [older, latest, november];

    expect(sortTracksByExportDate(inputs)).toEqual([latest, older, november]);
    expect(inputs).toEqual([older, latest, november]);
  });

  it("reads an explicit year and resolves short dates across New Year in Japan", () => {
    const dec = track("1231 テイク.mp3", "2026-12-31T15:15:00Z");
    const jan = track("0101 テイク.mp3", "2026-12-31T15:20:00Z");
    const full = track("試聴 20270102 1104.mp3", "2027-01-02T03:00:00Z");
    const old = track("2026-12-30 試聴.mp3", "2027-01-03T02:00:00Z");
    expect(sortTracksByExportDate([dec, old, full, jan])).toEqual([full, jan, dec, old]);
  });

  it("falls back to Drive timestamps for undated and invalid dates", () => {
    const oldest = track("ver 1201.mp3", "2026-11-15T00:00:00Z");
    const dated = track("1201 試聴.mp3", "2026-12-16T00:00:00Z");
    const invalid = track("2026-02-30 試聴.mp3", "2026-12-03T00:00:00Z");
    const recent = track("正本.mp3", "2026-12-15T00:00:00Z");
    expect(sortTracksByExportDate([dated, oldest, recent, invalid])).toEqual([
      recent,
      invalid,
      dated,
      oldest,
    ]);
  });
});
