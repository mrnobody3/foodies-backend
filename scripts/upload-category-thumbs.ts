import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import { CLOUDINARY_FOLDERS, uploadImage } from '../src/helpers/cloudinary.ts';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSV_PATH = path.join(ROOT, 'prisma/seed-data/2_categories.csv');
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

type Row = {
  id: string;
  name: string;
  thumb?: string;
  description?: string;
};

const slugOf = (name: string): string =>
  name.trim().toLowerCase().replace(/\s+/g, '-');

const csvCell = (value: string): string =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

const findImage = (dir: string, slug: string): string | undefined =>
  EXTENSIONS.map((ext) => path.join(dir, `${slug}.${ext}`)).find(existsSync);

const main = async (): Promise<void> => {
  const dir = path.resolve(
    process.argv[2] ?? path.join(ROOT, 'prisma/seed-data/category-images'),
  );
  if (!existsSync(dir)) throw new Error(`Image folder not found: ${dir}`);

  const rows = parse<Row>(readFileSync(CSV_PATH, 'utf8'), {
    columns: true,
    bom: true,
    skip_empty_lines: true,
  });

  const missing: string[] = [];
  for (const row of rows) {
    const slug = slugOf(row.name);
    const file = findImage(dir, slug);
    if (!file) {
      missing.push(`${row.name} (${slug}.{${EXTENSIONS.join(',')}})`);
      continue;
    }
    const { url } = await uploadImage(
      readFileSync(file),
      CLOUDINARY_FOLDERS.categories,
      slug,
    );
    row.thumb = url;
    console.log(`  ✓ ${row.name} → ${url}`);
  }

  const lines = rows.map(({ id, name, thumb, description }) =>
    [
      `"${id}"`,
      csvCell(name.trim()),
      csvCell(thumb?.trim() ?? ''),
      csvCell(description?.trim() ?? ''),
    ].join(','),
  );
  writeFileSync(
    CSV_PATH,
    ['"id","name","thumb","description"', ...lines, ''].join('\n'),
  );

  console.log(
    `Uploaded ${rows.length - missing.length}/${rows.length}, CSV updated.`,
  );
  if (missing.length > 0) {
    console.warn(`No image for:\n  - ${missing.join('\n  - ')}`);
  }
};

main().catch((error: unknown) => {
  console.error('Upload failed:', error);
  process.exit(1);
});
