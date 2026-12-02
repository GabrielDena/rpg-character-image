import type { backgrounds, items } from '../db/schema';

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
