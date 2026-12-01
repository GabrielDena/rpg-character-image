import { and, eq, inArray } from 'drizzle-orm';
import type { DisplayState } from '../db/schema';
import {
    adventures,
    backgrounds,
    characterImages,
    characters,
    displayState,
    items as itemsTable,
    systems,
    trackingCards,
    useDb,
} from '../db';

function reconcileSeatAssignments(
    raw: (string | null)[] | null | undefined,
    activeIds: string[],
    seatCount: number
): (string | null)[] {
    const result: (string | null)[] = Array(seatCount).fill(null);
    const activeSet = new Set(activeIds);
    const placed = new Set<string>();

    const hasExplicitAssignments = raw && raw.some((id) => id !== null);

    if (hasExplicitAssignments) {
        // Trust stored assignments — null slots are intentional (character is standing)
        for (let i = 0; i < Math.min(seatCount, raw!.length); i++) {
            const id = raw![i];
            if (id && activeSet.has(id) && !placed.has(id)) {
                result[i] = id;
                placed.add(id);
            }
        }
    } else {
        // No assignments yet — auto-seat everyone in order
        for (const id of activeIds) {
            const slot = result.indexOf(null);
            if (slot !== -1) {
                result[slot] = id;
                placed.add(id);
            }
        }
    }

    return result;
}

type Db = ReturnType<typeof useDb>;

/** Display settings shared by every response shape; falls back to defaults when no row exists. */
function settingsFields(state: DisplayState | undefined, activeIds: string[]) {
    const tableSeats = state?.tableSeats ?? 4;
    return {
        galleryFitMode: (state?.galleryFitMode ?? 'cover') as 'cover' | 'contain',
        bgFitMode: (state?.bgFitMode ?? 'cover') as 'cover' | 'contain',
        displayMode: (state?.displayMode ?? 'scene') as 'scene' | 'table',
        tableShape: (state?.tableShape ?? 'round') as 'round' | 'square' | 'rectangle',
        tableSeats,
        tableSideSeats: state?.tableSideSeats ?? 0,
        seatAssignments: reconcileSeatAssignments(state?.seatAssignments, activeIds, tableSeats),
        showCharacters: state?.showCharacters ?? true,
        showItems: state?.showItems ?? false,
        showTrackingCards: state?.showTrackingCards ?? false,
        trackingCardsScale: state?.trackingCardsScale ?? 3,
        useAltBackground: state?.useAltBackground ?? false,
        hiddenCharacterIds: state?.hiddenCharacterIds ?? [],
        hiddenTrackingCardIds: state?.hiddenTrackingCardIds ?? [],
    };
}

/** Response used when no (valid) adventure is active. */
function emptyDisplayResponse(state: DisplayState | undefined) {
    return {
        activeAdventureId: null,
        adventure: null,
        system: null,
        activeCharacterIds: [] as string[],
        activeCharacters: [],
        activeItemIds: [] as string[],
        activeItems: [],
        selectedBackground: null,
        ...settingsFields(state, []),
        trackingCards: [],
    };
}

async function resolveActiveCharacters(db: Db, ids: string[]) {
    if (!ids.length) return [];

    const [profileImages, rows] = await Promise.all([
        db
            .select()
            .from(characterImages)
            .where(and(inArray(characterImages.characterId, ids), eq(characterImages.isProfile, true))),
        db.select().from(characters).where(inArray(characters.id, ids)),
    ]);

    const profileImageByCharacterId = Object.fromEntries(
        profileImages.map((img) => [img.characterId, getPublicUrl(img.storagePath)])
    );

    return rows
        .map((c) => ({
            ...c,
            avatarUrl: c.avatarPath ? getPublicUrl(c.avatarPath) : null,
            profileImageUrl: profileImageByCharacterId[c.id] ?? null,
        }))
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

async function resolveActiveItems(db: Db, itemIds: string[]) {
    if (!itemIds.length) return [];
    const rows = await db.select().from(itemsTable).where(inArray(itemsTable.id, itemIds));
    return rows.map((item) => ({
        ...item,
        url: item.storagePath ? getPublicUrl(item.storagePath) : null,
    }));
}

async function resolveSelectedBackground(db: Db, backgroundId: string | null) {
    if (!backgroundId) return null;
    const [bg] = await db.select().from(backgrounds).where(eq(backgrounds.id, backgroundId)).limit(1);
    if (!bg) return null;
    return {
        ...bg,
        url: getPublicUrl(bg.storagePath),
        altUrl: bg.altStoragePath ? getPublicUrl(bg.altStoragePath) : null,
    };
}

async function resolveTrackingCards(db: Db, adventureId: string) {
    const cards = await db
        .select()
        .from(trackingCards)
        .where(eq(trackingCards.adventureId, adventureId))
        .orderBy(trackingCards.sortOrder, trackingCards.createdAt);

    const cardCharacterIds = cards.map((c) => c.characterId).filter((id): id is string => !!id);
    const cardCharacters = cardCharacterIds.length
        ? await db.select().from(characters).where(inArray(characters.id, cardCharacterIds))
        : [];
    const cardCharacterById = Object.fromEntries(cardCharacters.map((c) => [c.id, c]));

    return cards.map((card) => {
        const ch = card.characterId ? (cardCharacterById[card.characterId] ?? null) : null;
        return {
            ...card,
            characterName: ch?.name ?? null,
            characterAvatarUrl: ch?.avatarPath ? getPublicUrl(ch.avatarPath) : null,
        };
    });
}

export default defineEventHandler(async () => {
    const db = useDb();
    const [state] = await db.select().from(displayState).limit(1);
    if (!state?.activeAdventureId) return emptyDisplayResponse(state);

    const adventureId = state.activeAdventureId;
    const [adventureRow] = await db
        .select({ adventure: adventures, system: systems })
        .from(adventures)
        .innerJoin(systems, eq(adventures.systemId, systems.id))
        .where(eq(adventures.id, adventureId))
        .limit(1);
    if (!adventureRow) return emptyDisplayResponse(state);

    const ids = state.activeCharacterIds ?? [];
    const itemIds = state.activeItemIds ?? [];

    const [activeCharacters, activeItems, selectedBackground, enrichedTrackingCards] = await Promise.all([
        resolveActiveCharacters(db, ids),
        resolveActiveItems(db, itemIds),
        resolveSelectedBackground(db, state.selectedBackgroundId),
        resolveTrackingCards(db, adventureId),
    ]);

    return {
        activeAdventureId: adventureId,
        adventure: adventureRow.adventure,
        system: adventureRow.system,
        activeCharacterIds: ids,
        activeCharacters,
        activeItemIds: itemIds,
        activeItems,
        selectedBackground,
        ...settingsFields(state, ids),
        trackingCards: enrichedTrackingCards,
    };
});
