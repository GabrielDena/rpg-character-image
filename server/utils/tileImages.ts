import type { MultiPartData } from 'h3';
import { and, eq, inArray } from 'drizzle-orm';
import { tileImages, useDb } from '../db';

const MAX_SPAN = 10;

/** Cells sent as `extra-<col>-<row>` file fields; (0,0) is the tile's main image, never an extra. */
export function extraFiles(formData: MultiPartData[]) {
    const out: { col: number; row: number; field: MultiPartData }[] = [];
    for (const field of formData) {
        const m = /^extra-(\d+)-(\d+)$/.exec(field.name ?? '');
        if (!m || !field.data?.length) continue;
        const col = Number(m[1]);
        const row = Number(m[2]);
        if ((col === 0 && row === 0) || col >= MAX_SPAN || row >= MAX_SPAN) {
            throw createError({ statusCode: 400, message: 'Invalid tile cell' });
        }
        out.push({ col, row, field });
    }
    return out;
}

/** Existing extra cells the client wants to keep, from the `keep` field (JSON array of "col,row"). */
export function keptCells(formData: MultiPartData[]) {
    const raw = fieldText(formData, 'keep');
    if (!raw) return new Set<string>();
    try {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every((k) => typeof k === 'string')) return new Set<string>(parsed);
    } catch {
        // falls through to the 400
    }
    throw createError({ statusCode: 400, message: 'Invalid keep list' });
}

export function tileImagesFor(tileIds: string[]) {
    if (!tileIds.length) return Promise.resolve([]);
    return useDb().select().from(tileImages).where(inArray(tileImages.tileId, tileIds));
}

/** Paths of every extra image of a tile. */
export async function tileImagePaths(tileId: string) {
    const rows = await useDb()
        .select({ storagePath: tileImages.storagePath })
        .from(tileImages)
        .where(eq(tileImages.tileId, tileId));
    return rows.map((r) => r.storagePath);
}

/**
 * Brings a tile's extra cells in line with the request: cells not in `keep` and not re-uploaded are
 * removed, uploaded cells are added or replaced. Old files go through `files.replace`, new ones through
 * `files.upload`, so the caller's commit/rollback handles storage.
 */
export async function syncTileImages(
    files: ReturnType<typeof storageTransaction>,
    tile: { id: string; adventureId: string },
    systemId: string,
    uploads: ReturnType<typeof extraFiles>,
    keep: Set<string>
) {
    const db = useDb();
    const current = await db.select().from(tileImages).where(eq(tileImages.tileId, tile.id));
    const uploaded = new Set(uploads.map((u) => `${u.col},${u.row}`));

    // Uploads first: if one fails nothing in the table has changed yet.
    const added: { col: number; row: number; storagePath: string }[] = [];
    for (const { col, row, field } of uploads) {
        const storagePath = `${systemId}/${tile.adventureId}/tiles/${Date.now()}-${col}-${row}-${storageFileName(field.filename, 'tile')}`;
        await files.upload(storagePath, field.data, field.type);
        added.push({ col, row, storagePath });
    }

    for (const img of current) {
        const key = `${img.col},${img.row}`;
        if (keep.has(key) && !uploaded.has(key)) continue;
        files.replace(img.storagePath);
        await db
            .delete(tileImages)
            .where(and(eq(tileImages.tileId, tile.id), eq(tileImages.col, img.col), eq(tileImages.row, img.row)));
    }
    if (added.length) await db.insert(tileImages).values(added.map((a) => ({ tileId: tile.id, ...a })));
}
