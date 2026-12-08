/**
 * Indexes an eager `import.meta.glob` of pictures by file name without the extension, so the author's art
 * can be dropped in as PNG or WebP and is looked up the same way: `byName(files)['the-hush']`.
 */
export const byName = <T>(files: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, ''), value]));
