import {
    boolean,
    check,
    index,
    integer,
    json,
    pgEnum,
    pgTable,
    real,
    text,
    timestamp,
    unique,
    uuid,
    varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const characterTypeEnum = pgEnum('character_type', ['pc', 'npc']);

/** Kinds of tracking card. Stored as varchar; the list is enforced by the API (zod) and typed here. */
export const TRACKING_CARD_TYPES = ['clue', 'juice', 'tag', 'status', 'score'] as const;
export type TrackingCardType = (typeof TRACKING_CARD_TYPES)[number];

/** What a grid token points at. Tiles sit on their own layer under characters and items. */
export const GRID_TOKEN_KINDS = ['character', 'item', 'tile'] as const;
export type GridTokenKind = (typeof GRID_TOKEN_KINDS)[number];

export const systems = pgTable('systems', {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adventures = pgTable('adventures', {
    id: uuid('id').defaultRandom().primaryKey(),
    systemId: uuid('system_id')
        .notNull()
        .references(() => systems.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    playbookLabel: varchar('playbook_label', { length: 255 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
}, (t) => [
        index('adventures_system_id_idx').on(t.systemId),
]);

export const locations = pgTable('locations', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('locations_adventure_id_idx').on(t.adventureId),
]);

export const backgrounds = pgTable('backgrounds', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    locationId: uuid('location_id').references(() => locations.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 255 }).notNull(),
    storagePath: text('storage_path').notNull(),
    altStoragePath: text('alt_storage_path'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('backgrounds_adventure_id_idx').on(t.adventureId),
]);

export const characters = pgTable('characters', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    type: characterTypeEnum('type').notNull().default('npc'),
    playbook: varchar('playbook', { length: 255 }),
    description: text('description'),
    avatarPath: text('avatar_path'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
}, (t) => [
        index('characters_adventure_id_idx').on(t.adventureId),
]);

export const characterImages = pgTable('character_images', {
    id: uuid('id').defaultRandom().primaryKey(),
    characterId: uuid('character_id')
        .notNull()
        .references(() => characters.id, { onDelete: 'cascade' }),
    storagePath: text('storage_path').notNull(),
    isProfile: boolean('is_profile').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('character_images_character_id_idx').on(t.characterId),
]);

export const displayState = pgTable('display_state', {
    id: uuid('id').defaultRandom().primaryKey(),
    /** Always true; with the unique + check constraints below it limits the table to a single row. */
    singleton: boolean('singleton').default(true).notNull(),
    activeAdventureId: uuid('active_adventure_id').references(() => adventures.id, {
        onDelete: 'set null',
    }),
    activeCharacterIds: uuid('active_character_ids').array().default([]).notNull(),
    activeItemIds: uuid('active_item_ids').array().default([]).notNull(),
    selectedBackgroundId: uuid('selected_background_id').references(() => backgrounds.id),
    galleryFitMode: text('gallery_fit_mode').default('cover').notNull(),
    bgFitMode: text('bg_fit_mode').default('cover').notNull(),
    displayMode: text('display_mode').default('scene').notNull(),
    tableShape: text('table_shape').default('round').notNull(),
    tableSeats: integer('table_seats').default(4).notNull(),
    seatAssignments: json('seat_assignments').$type<(string | null)[]>(),
    showCharacters: boolean('show_characters').default(true).notNull(),
    showItems: boolean('show_items').default(false).notNull(),
    tableSideSeats: integer('table_side_seats').default(0).notNull(),
    useAltBackground: boolean('use_alt_background').default(false).notNull(),
    hiddenCharacterIds: uuid('hidden_character_ids').array().default([]).notNull(),
    showTrackingCards: boolean('show_tracking_cards').default(false).notNull(),
    trackingCardsScale: integer('tracking_cards_scale').default(3).notNull(),
    hiddenTrackingCardIds: uuid('hidden_tracking_card_ids').array().default([]).notNull(),
    showGrid: boolean('show_grid').default(false).notNull(),
    showRoomQr: boolean('show_room_qr').default(false).notNull(),
    gridColumns: integer('grid_columns').default(20).notNull(),
    gridTokens: json('grid_tokens').$type<{ kind: GridTokenKind; refId: string; col: number; row: number }[]>().default([]).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
    unique('display_state_singleton_unique').on(t.singleton),
    check('display_state_singleton_check', sql`${t.singleton} = true`),
]);

export const savedScenes = pgTable('saved_scenes', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    characterIds: uuid('character_ids').array().default([]).notNull(),
    backgroundId: uuid('background_id').references(() => backgrounds.id, { onDelete: 'set null' }),
    displayMode: text('display_mode').default('scene').notNull(),
    tableShape: text('table_shape').default('round').notNull(),
    tableSeats: integer('table_seats').default(4).notNull(),
    tableSideSeats: integer('table_side_seats').default(0).notNull(),
    useAltBackground: boolean('use_alt_background').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('saved_scenes_adventure_id_idx').on(t.adventureId),
]);

export type System = typeof systems.$inferSelect;
export type NewSystem = typeof systems.$inferInsert;

export type Adventure = typeof adventures.$inferSelect;
export type NewAdventure = typeof adventures.$inferInsert;

export type Location = typeof locations.$inferSelect;
export type NewLocation = typeof locations.$inferInsert;

export type Background = typeof backgrounds.$inferSelect;
export type NewBackground = typeof backgrounds.$inferInsert;

export type Character = typeof characters.$inferSelect;
export type NewCharacter = typeof characters.$inferInsert;

export type CharacterImage = typeof characterImages.$inferSelect;
export type NewCharacterImage = typeof characterImages.$inferInsert;

export type DisplayState = typeof displayState.$inferSelect;

export type SavedSceneRow = typeof savedScenes.$inferSelect;
export type NewSavedScene = typeof savedScenes.$inferInsert;

export const itemCategories = pgTable('item_categories', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('item_categories_adventure_id_idx').on(t.adventureId),
]);

export const items = pgTable('items', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => itemCategories.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    storagePath: text('storage_path'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('items_adventure_id_idx').on(t.adventureId),
]);

export type ItemCategory = typeof itemCategories.$inferSelect;
export type NewItemCategory = typeof itemCategories.$inferInsert;

export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;

export const characterGroups = pgTable('character_groups', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('character_groups_adventure_id_idx').on(t.adventureId),
]);

export const characterGroupMembers = pgTable('character_group_members', {
    groupId: uuid('group_id')
        .notNull()
        .references(() => characterGroups.id, { onDelete: 'cascade' }),
    characterId: uuid('character_id')
        .notNull()
        .references(() => characters.id, { onDelete: 'cascade' }),
}, (t) => [
        index('character_group_members_group_id_idx').on(t.groupId),
        index('character_group_members_character_id_idx').on(t.characterId),
]);

export type CharacterGroup = typeof characterGroups.$inferSelect;
export type NewCharacterGroup = typeof characterGroups.$inferInsert;

export const trackingCards = pgTable('tracking_cards', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    type: varchar('type', { length: 20 }).$type<TrackingCardType>().notNull().default('tag'),
    value: real('value'),
    characterId: uuid('character_id').references(() => characters.id, { onDelete: 'set null' }),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('tracking_cards_adventure_id_idx').on(t.adventureId),
]);

export type TrackingCard = typeof trackingCards.$inferSelect;
export type NewTrackingCard = typeof trackingCards.$inferInsert;

/** A map tile: an image the DM can lay on the tactical grid. `section` is a short free-text label such as "A2". */
export const tiles = pgTable('tiles', {
    id: uuid('id').defaultRandom().primaryKey(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    section: varchar('section', { length: 20 }),
    storagePath: text('storage_path').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
        index('tiles_adventure_id_idx').on(t.adventureId),
]);

export type Tile = typeof tiles.$inferSelect;
export type NewTile = typeof tiles.$inferInsert;

/**
 * Extra images of a big tile (a monster spanning several cells). `tiles.storagePath` is the image at
 * column 0, row 0; every other cell of the footprint is a row here.
 */
export const tileImages = pgTable('tile_images', {
    id: uuid('id').defaultRandom().primaryKey(),
    tileId: uuid('tile_id')
        .notNull()
        .references(() => tiles.id, { onDelete: 'cascade' }),
    col: integer('col').notNull(),
    row: integer('row').notNull(),
    storagePath: text('storage_path').notNull(),
}, (t) => [
        unique('tile_images_tile_cell_unique').on(t.tileId, t.col, t.row),
]);

export type TileImage = typeof tileImages.$inferSelect;

/** A join room the DM opens so players can pick a character on their phones. Closed rooms keep their row. */
export const rooms = pgTable('rooms', {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 8 }).notNull().unique(),
    adventureId: uuid('adventure_id')
        .notNull()
        .references(() => adventures.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    closedAt: timestamp('closed_at'),
}, (t) => [
        index('rooms_adventure_id_idx').on(t.adventureId),
]);

export type Room = typeof rooms.$inferSelect;

/** A PC's inventory: which adventure items they carry, and how many. Deleting the item or character removes the row. */
export const characterItems = pgTable('character_items', {
    id: uuid('id').defaultRandom().primaryKey(),
    characterId: uuid('character_id')
        .notNull()
        .references(() => characters.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
        .notNull()
        .references(() => items.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    unique('character_items_character_item_unique').on(t.characterId, t.itemId),
    index('character_items_item_id_idx').on(t.itemId),
    check('character_items_quantity_check', sql`${t.quantity} > 0`),
]);

export type CharacterItem = typeof characterItems.$inferSelect;
export type NewCharacterItem = typeof characterItems.$inferInsert;
