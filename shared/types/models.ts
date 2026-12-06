/**
 * Domain types shared by the app and the server, derived from the Drizzle schema so they can't drift.
 * Soft-delete columns are left out: reads filter deleted rows, so the client never sees one.
 */
import type * as schema from '../../server/db/schema';

export type { GridTokenKind, TrackingCardType } from '../../server/db/schema';

export type System = schema.System;
export type Adventure = Omit<schema.Adventure, 'deletedAt'>;
export type Background = schema.Background;
export type Character = Omit<schema.Character, 'deletedAt'>;
export type Location = schema.Location;
export type ItemCategory = schema.ItemCategory;
export type TrackingCard = schema.TrackingCard;

/** API responses add a public URL to image rows. */
export type CharacterImage = schema.CharacterImage & { url?: string | null };
export type Item = schema.Item & { url?: string | null };
/** `images` are the cells other than 0,0 of a tile that spans several cells. */
export type Tile = schema.Tile & { url: string; images: { col: number; row: number; url: string }[] };
/** One line of a character's inventory, with the item and its category name. */
export type InventoryEntry = schema.CharacterItem & { item: Item; categoryName: string | null };
/** The groups list carries the ids of the (non-deleted) members. */
export type CharacterGroup = schema.CharacterGroup & { memberIds?: string[] };
