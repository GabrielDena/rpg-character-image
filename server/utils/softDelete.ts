import { and, eq, isNotNull } from 'drizzle-orm';
import type { characters, itemCategories, locations } from '../db';
import { useDb } from '../db';

type SoftDeletable = typeof locations | typeof itemCategories | typeof characters;

/**
 * Ids of an adventure's rows that are soft-deleted. References to them (a background's location, an
 * item's category, a tracking card's character) used to be nulled by ON DELETE SET NULL; now the
 * row stays, so reads null the reference out instead and a restore loses nothing.
 */
export async function deletedIds(table: SoftDeletable, adventureId: string): Promise<Set<string>> {
    const t = table as typeof locations;
    const rows = await useDb()
        .select({ id: t.id })
        .from(t)
        .where(and(eq(t.adventureId, adventureId), isNotNull(t.deletedAt)));
    return new Set(rows.map((r) => r.id));
}
