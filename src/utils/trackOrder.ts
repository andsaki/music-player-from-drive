import type { DriveFile } from "../types";

const JST_OFFSET = 9 * 60 * 60 * 1000;
const FULL_DATE = /(?:^|[^\d])(20\d{2})([-_]?)((?:0[1-9]|1[0-2]))\2((?:0[1-9]|[12]\d|3[01]))(?=$|[^\d])/;
const SHORT_DATE = /^(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=[\s_｜|.-])/;

function calendarDay(year: number, month: number, day: number): number | undefined {
  const value = Date.UTC(year, month - 1, day);
  const date = new Date(value);
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : undefined;
}

function exportDay(name: string, modifiedTime: number): number | undefined {
  const full = name.match(FULL_DATE);
  if (full) return calendarDay(Number(full[1]), Number(full[3]), Number(full[4]));

  const short = name.match(SHORT_DATE);
  if (!short || !Number.isFinite(modifiedTime)) return undefined;

  // MMDD has no year: choose the most recent occurrence as of the Drive update in JST.
  const localModified = new Date(modifiedTime + JST_OFFSET);
  const year = localModified.getUTCFullYear();
  const updateDay = Date.UTC(year, localModified.getUTCMonth(), localModified.getUTCDate());
  const month = Number(short[1]);
  const day = Number(short[2]);
  const thisYear = calendarDay(year, month, day);
  if (thisYear !== undefined && thisYear <= updateDay) return thisYear;
  return calendarDay(year - 1, month, day);
}

export function sortTracksByExportDate<T extends Pick<DriveFile, "name" | "modifiedTime">>(
  tracks: readonly T[],
): T[] {
  return tracks
    .map((track) => {
      const modified = Date.parse(track.modifiedTime);
      const day = exportDay(track.name, modified);
      return {
        track,
        modified: Number.isFinite(modified) ? modified : 0,
        sortTime: day === undefined ? (Number.isFinite(modified) ? modified : 0) : day - JST_OFFSET,
      };
    })
    .sort((a, b) => b.sortTime - a.sortTime || b.modified - a.modified)
    .map(({ track }) => track);
}
