import { and, eq, inArray } from 'drizzle-orm';
import { characterGroups, useDb } from '../db';

/** Groups `rows` by `key`, collecting `value` for each row: `Map<key, value[]>`. */
export function buildMultiMap<Row, K, V>(rows: Row[], key: (row: Row) => K, value: (row: Row) => V) {
    const map = new Map<K, V[]>();
    for (const row of rows) {
        const k = key(row);
        const list = map.get(k);
        if (list) list.push(value(row));
        else map.set(k, [value(row)]);
    }
    return map;
}

/** Throws a 400 unless every group id belongs to the adventure (duplicates are fine). */
export async function assertGroupsInAdventure(groupIds: string[], adventureId: string): Promise<void> {
    const unique = [...new Set(groupIds)];
    if (!unique.length) return;
    const rows = await useDb()
        .select({ id: characterGroups.id })
        .from(characterGroups)
        .where(and(inArray(characterGroups.id, unique), eq(characterGroups.adventureId, adventureId)));
    if (rows.length !== unique.length) throw createError({ statusCode: 400, message: 'Unknown group' });
}
