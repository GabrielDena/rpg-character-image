import { z } from 'zod';
import { and, eq, isNull } from 'drizzle-orm';
import { adventures, useDb } from '../../db';

const bodySchema = z.object({
    name: z.string().min(1, 'Name is required').max(255),
    description: z.string().max(1000).optional().nullable(),
    playbookLabel: z.string().max(255).optional().nullable(),
});

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const body = await readBody(event);
    const { name, description, playbookLabel } = parseOrThrow(bodySchema, body);

    const db = useDb();
    const rows = await db
        .update(adventures)
        .set({ name, description: description ?? null, playbookLabel: playbookLabel ?? null })
        .where(and(eq(adventures.id, id), isNull(adventures.deletedAt)))
        .returning();

    const adventure = rows[0];
    if (!adventure) throw createError({ statusCode: 404, message: 'Adventure not found' });

    return { adventure };
});
