import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { characterImages, useDb } from '../../../db';

const bodySchema = z.object({
    characterId: z.string().uuid(),
});

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const body = await readBody(event);
    const { characterId } = parseOrThrow(bodySchema, body);

    await assertCharacterAccess(event, characterId);

    const db = useDb();

    await db
        .update(characterImages)
        .set({ isProfile: false })
        .where(eq(characterImages.characterId, characterId));

    const rows = await db
        .update(characterImages)
        .set({ isProfile: true })
        .where(and(eq(characterImages.id, id), eq(characterImages.characterId, characterId)))
        .returning();
    const image = rows[0];
    if (!image) throw createError({ statusCode: 404, message: 'Image not found' });

    const payload: CharacterUpdatedPayload = { type: 'character-updated', data: { characterId } };
    broadcast(payload);

    return { image };
});
