import { and, eq, isNotNull } from 'drizzle-orm';
import { characters, useDb } from '../db';

/**
 * Ids of an adventure's characters that are soft-deleted. A tracking card's character used to be
 * nulled by ON DELETE SET NULL; now the character row stays, so reads null the reference out instead
 * and a restore loses nothing.
 */
export async function deletedCharacterIds(adventureId: string): Promise<Set<string>> {
    const rows = await useDb()
        .select({ id: characters.id })
        .from(characters)
        .where(and(eq(characters.adventureId, adventureId), isNotNull(characters.deletedAt)));
    return new Set(rows.map((r) => r.id));
}
