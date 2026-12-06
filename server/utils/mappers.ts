import type { backgrounds, items, tileImages, tiles } from '../db/schema';

export function toBackgroundWithUrls(bg: typeof backgrounds.$inferSelect) {
    return {
        ...bg,
        url: getPublicUrl(bg.storagePath),
        altUrl: bg.altStoragePath ? getPublicUrl(bg.altStoragePath) : null,
    };
}

export function toItemWithUrl(item: typeof items.$inferSelect) {
    return {
        ...item,
        url: item.storagePath ? getPublicUrl(item.storagePath) : null,
    };
}

/** `extras` are the tile's other cells (see `tileImages`); the main image is cell 0,0. */
export function toTileWithUrl(tile: typeof tiles.$inferSelect, extras: (typeof tileImages.$inferSelect)[] = []) {
    return {
        ...tile,
        url: getPublicUrl(tile.storagePath),
        images: extras.map((i) => ({ col: i.col, row: i.row, url: getPublicUrl(i.storagePath) })),
    };
}
