// The download must fit the reader, photo upload route and JSON restore request.
export const limits = {
  archive: 64_000_000,
  request: 15_000_000,
  photo: 6_000_000,
  files: 1_000,
  rows: 20_000,
  table: 10_000,
} as const;

export function checkRows(tables: Record<string, unknown[]>) {
  let count = 0;
  for (const rows of Object.values(tables)) {
    if (!Array.isArray(rows)) throw Error('Invalid backup records');
    count += rows.length;
    if (rows.length > limits.table || count > limits.rows)
      throw Error('Too many records for browser restoration. Use a platform export.');
  }
}

export function restoreBody(backup: unknown) {
  const body = JSON.stringify({ confirmed: true, backup });
  if (new TextEncoder().encode(body).length > limits.request)
    throw Error('Records exceed the 15 MB restore limit. Use a platform export.');
  return body;
}

export function checkArchive(bytes: number, files: number) {
  if (bytes > limits.archive || files > limits.files)
    throw Error('Backup exceeds 64 MB or 1,000 files. Use a platform export.');
}
