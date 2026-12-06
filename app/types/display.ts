import type { Adventure, GridTokenKind, System, TrackingCard } from '#shared/types/models';
import type { BackgroundWithUrl } from './background';
import type { CharacterWithUrl } from './character';

export type { GridTokenKind, TrackingCard };

export interface DisplayTrackingCard extends TrackingCard {
    characterName?: string | null;
    characterAvatarUrl?: string | null;
}

/** A circular token placed on a grid cell (0-based column/row from the top-left). */
export interface GridToken {
    kind: GridTokenKind;
    refId: string;
    col: number;
    row: number;
}

export interface DisplayCharacter extends CharacterWithUrl {
    profileImageUrl: string | null;
}

export interface DisplayItem {
    id: string;
    name: string;
    description: string | null;
    storagePath: string | null;
    url: string | null;
}

/** A tile of the active adventure, as offered by the grid wheel. */
export interface DisplayTile {
    id: string;
    name: string;
    section: string | null;
    url: string;
    /** Further cells of a big tile, offset from the main image (which sits on the token's own cell). */
    images: { col: number; row: number; url: string }[];
}

/** Shape of the `/api/display-state` response, shared by the session and display pages. */
export interface DisplayState {
    activeAdventureId: string | null;
    adventure: Adventure | null;
    system: System | null;
    activeCharacterIds: string[];
    activeCharacters: DisplayCharacter[];
    activeItemIds: string[];
    activeItems: DisplayItem[];
    selectedBackground: (BackgroundWithUrl & { url: string }) | null;
    galleryFitMode: 'cover' | 'contain';
    bgFitMode: 'cover' | 'contain';
    displayMode: 'scene' | 'table';
    tableShape: 'round' | 'square' | 'rectangle';
    tableSeats: number;
    tableSideSeats: number;
    seatAssignments: (string | null)[];
    showCharacters: boolean;
    showItems: boolean;
    showTrackingCards: boolean;
    trackingCardsScale: number;
    showGrid: boolean;
    /** The DM asked for the join QR code to be shown on the display. */
    showRoomQr: boolean;
    gridColumns: number;
    gridTokens: GridToken[];
    useAltBackground: boolean;
    hiddenCharacterIds: string[];
    hiddenTrackingCardIds: string[];
    trackingCards: DisplayTrackingCard[];
    tiles: DisplayTile[];
}

export type DisplayStateResponse = DisplayState;
