import type { PlatformId, PostStatus } from '../types';
import { PLATFORMS, STATUS_META } from './platforms';

export interface ParsedCsvPost {
  title: string;
  content: string;
  platforms: PlatformId[];
  scheduledAt: string;
  status: PostStatus;
}

export function escapeCsvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

/**
 * RFC 4180 compliant CSV parser that preserves quoted multiline fields,
 * escaped double quotes (""), embedded commas, CRLF/LF newlines, and UTF-8 BOM.
 */
export function parseCsvMatrix(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim().length > 0)) {
        records.push(row);
      }
      row = [];
      if (text[i + 1] === '\n') i++;
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim().length > 0)) {
        records.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim().length > 0)) {
      records.push(row);
    }
  }

  return records;
}

export function parseCsvPosts(text: string, maxRows = 20): { rows: ParsedCsvPost[]; error?: string } {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) {
    return { rows: [], error: 'CSV must include a header row and at least one post row.' };
  }

  const rows: ParsedCsvPost[] = [];
  for (const cols of matrix.slice(1)) {
    if (rows.length >= maxRows) break;
    const titleRaw = (cols[0] ?? '').trim();
    const contentRaw = (cols[1] ?? '').trim();
    if (!contentRaw) continue;

    const rawPlatforms = (cols[2] ?? 'instagram')
      .split('|')
      .map((x) => x.trim().toLowerCase());
    const validPlatforms = Array.from(
      new Set(rawPlatforms.filter((p): p is PlatformId => p in PLATFORMS)),
    );

    const rawStatus = (cols[3] ?? 'draft').trim().toLowerCase();
    const validStatus: PostStatus = rawStatus in STATUS_META ? (rawStatus as PostStatus) : 'draft';

    rows.push({
      title: titleRaw || contentRaw.slice(0, 50),
      content: contentRaw,
      platforms: validPlatforms.length > 0 ? validPlatforms : ['instagram'],
      scheduledAt: (cols[4] ?? '').trim(),
      status: validStatus,
    });
  }

  if (rows.length === 0) {
    return { rows: [], error: 'No valid post rows found in CSV.' };
  }

  return { rows };
}
