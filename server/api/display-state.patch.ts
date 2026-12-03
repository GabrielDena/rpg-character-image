import type { AdventurePayload, AltBackgroundToggledPayload, DisplayTransitionPayload } from '#shared/types/sync';
import { z } from 'zod';
import { GRID_TOKEN_KINDS, displayState, useDb } from '../db';

const uuid = z.string().uuid();
const fitMode = z.enum(['cover', 'contain']);

const bodySchema = z.object({
    activeAdventureId: uuid.nullable().optional(),
    activeCharacterIds: z.array(uuid).optional(),
    activeItemIds: z.array(uuid).optional(),
    selectedBackgroundId: uuid.nullable().optional(),
    galleryFitMode: fitMode.optional(),
    bgFitMode: fitMode.optional(),
    displayMode: z.enum(['scene', 'table']).optional(),
    tableShape: z.enum(['round', 'square', 'rectangle']).optional(),
    tableSeats: z.number().int().min(1).max(30).optional(),
    tableSideSeats: z.number().int().min(0).max(15).optional(),
    seatAssignments: z.array(uuid.nullable()).max(30).nullable().optional(),
    showCharacters: z.boolean().optional(),
    showItems: z.boolean().optional(),
    showTrackingCards: z.boolean().optional(),
    trackingCardsScale: z.number().int().min(1).max(5).optional(),
    showGrid: z.boolean().optional(),
    showRoomQr: z.boolean().optional(),
    gridColumns: z.number().int().min(8).max(40).optional(),
    gridTokens: z
        .array(z.object({ kind: z.enum(GRID_TOKEN_KINDS), refId: uuid, col: z.number().int().min(0).max(200), row: z.number().int().min(0).max(200) }))
        .max(500)
        .optional(),
    useAltBackground: z.boolean().optional(),
    hiddenCharacterIds: z.array(uuid).optional(),
    hiddenTrackingCardIds: z.array(uuid).optional(),
    withTransition: z.boolean().optional(),
});

export default defineEventHandler(async (event) => {
    const { withTransition, ...fields } = parseOrThrow(bodySchema, await readBody(event));

    // Only fields the client actually sent (JSON has no `undefined`, so absent = not sent).
    const sentFields = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
    const sentKeys = Object.keys(sentFields);
    const patch: Partial<typeof displayState.$inferInsert> = { ...sentFields, updatedAt: new Date() };

    // `singleton` is unique, so this is an atomic upsert on the one-row table.
    await useDb()
        .insert(displayState)
        .values(patch)
        .onConflictDoUpdate({ target: displayState.singleton, set: patch });

    const onlyAltBackgroundChanged = sentKeys.length === 1 && sentKeys[0] === 'useAltBackground';

    if (onlyAltBackgroundChanged) {
        // Targeted payload avoids a full refetch on every display client
        const payload: AltBackgroundToggledPayload = {
            type: 'alt-background-toggled',
            data: { useAltBackground: fields.useAltBackground ? 'true' : 'false' },
        };
        broadcast(payload);
    } else if (withTransition) {
        const payload: DisplayTransitionPayload = { type: 'display-transition', data: {} };
        broadcast(payload);
    } else {
        const payload: AdventurePayload = {
            type: 'adventure-updated',
            data: { activeAdventureId: fields.activeAdventureId ?? null },
        };
        broadcast(payload);
    }

    return {
        activeAdventureId: fields.activeAdventureId ?? null,
        activeCharacterIds: fields.activeCharacterIds ?? [],
    };
});
