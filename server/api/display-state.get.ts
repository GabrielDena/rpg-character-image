import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { DisplayState, GridTokenKind } from '../db/schema';
import {
    adventures,
    backgrounds,
    characterImages,
    characters,
    displayState,
    items as itemsTable,
    systems,
    tiles as tilesTable,
    trackingCards,
    useDb,
} from '../db';

type Db = ReturnType<typeof useDb>;

/** Tokens saved before items existed were `{ characterId, col, row }`; read them as character tokens. */
function normalizeGridTokens(raw: unknown): NonNullable<DisplayState['gridTokens']> {
    if (!Array.isArray(raw)) return [];
    return raw.map((t: { kind?: GridTokenKind; refId?: string; characterId?: string; col: number; row: number }) => ({
        kind: t.kind ?? 'character',
        refId: (t.refId ?? t.characterId)!,
        col: t.col,
        row: t.row,
    }));
}

/** Display settings shared by every response shape; falls back to defaults when no row exists. */
function settingsFields(
    state: DisplayState | undefined,
    activeIds: string[],
    activeItemIds: string[],
    tileIds: string[]
) {
    const refIdsByKind: Record<GridTokenKind, string[]> = { character: activeIds, item: activeItemIds, tile: tileIds };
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
        showGrid: state?.showGrid ?? false,
        showRoomQr: state?.showRoomQr ?? false,
        gridColumns: state?.gridColumns ?? 20,
        // Tokens whose character/item left the scene, or whose tile was deleted, are dropped.
        gridTokens: normalizeGridTokens(state?.gridTokens).filter((t) => refIdsByKind[t.kind]?.includes(t.refId)),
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
        ...settingsFields(state, [], [], []),
        trackingCards: [],
        tiles: [],
    };
}

async function resolveActiveCharacters(db: Db, adventureId: string, ids: string[]) {
    if (!ids.length) return [];

    const [profileImages, rows] = await Promise.all([
        db
            .select()
            .from(characterImages)
            .where(and(inArray(characterImages.characterId, ids), eq(characterImages.isProfile, true))),
        db
            .select()
            .from(characters)
            .where(and(inArray(characters.id, ids), eq(characters.adventureId, adventureId), isNull(characters.deletedAt))),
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

async function resolveActiveItems(db: Db, adventureId: string, itemIds: string[]) {
    if (!itemIds.length) return [];
    const rows = await db
        .select()
        .from(itemsTable)
        .where(and(inArray(itemsTable.id, itemIds), eq(itemsTable.adventureId, adventureId)));
    return rows.map((item) => ({
        ...item,
        url: item.storagePath ? getPublicUrl(item.storagePath) : null,
    }));
}

/** Every tile of the adventure: any of them can be laid on the grid. */
async function resolveTiles(db: Db, adventureId: string) {
    const rows = await db
        .select({ id: tilesTable.id, name: tilesTable.name, section: tilesTable.section, storagePath: tilesTable.storagePath })
        .from(tilesTable)
        .where(eq(tilesTable.adventureId, adventureId))
        .orderBy(tilesTable.section, tilesTable.name);
    const extras = await tileImagesFor(rows.map((r) => r.id));
    return rows.map(({ storagePath, ...tile }) => ({
        ...tile,
        url: getPublicUrl(storagePath),
        // The tile's other cells, relative to its main image (the cell it is placed on).
        images: extras
            .filter((e) => e.tileId === tile.id)
            .map((e) => ({ col: e.col, row: e.row, url: getPublicUrl(e.storagePath) })),
    }));
}

async function resolveSelectedBackground(db: Db, adventureId: string, backgroundId: string | null) {
    if (!backgroundId) return null;
    const [bg] = await db.select().from(backgrounds)
        .where(and(eq(backgrounds.id, backgroundId), eq(backgrounds.adventureId, adventureId)))
        .limit(1);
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
        ? await db
              .select()
              .from(characters)
              .where(and(inArray(characters.id, cardCharacterIds), isNull(characters.deletedAt)))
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
        .where(and(eq(adventures.id, adventureId), isNull(adventures.deletedAt)))
        .limit(1);
    if (!adventureRow) return emptyDisplayResponse(state);

    const storedIds = state.activeCharacterIds ?? [];
    const storedItemIds = state.activeItemIds ?? [];

    const [activeCharacters, activeItems, selectedBackground, enrichedTrackingCards, tiles] = await Promise.all([
        // Scoped to the adventure: ids left over from the previous campaign must not show up after a switch.
        resolveActiveCharacters(db, adventureId, storedIds),
        resolveActiveItems(db, adventureId, storedItemIds),
        resolveSelectedBackground(db, adventureId, state.selectedBackgroundId),
        resolveTrackingCards(db, adventureId),
        resolveTiles(db, adventureId),
    ]);

    // Soft-deleted characters/items drop out of the active lists too.
    const ids = activeCharacters.map((c) => c.id);
    const itemIds = activeItems.map((i) => i.id);

    return {
        activeAdventureId: adventureId,
        adventure: adventureRow.adventure,
        system: adventureRow.system,
        activeCharacterIds: ids,
        activeCharacters,
        activeItemIds: itemIds,
        activeItems,
        selectedBackground,
        ...settingsFields(state, ids, itemIds, tiles.map((t) => t.id)),
        trackingCards: enrichedTrackingCards,
        tiles,
    };
});
