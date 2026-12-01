import type { Adventure, System, TrackingCard } from '#shared/types/models';
import type { BackgroundWithUrl } from './background';
import type { CharacterWithUrl } from './character';

export type { TrackingCard };

export interface DisplayTrackingCard extends TrackingCard {
    characterName?: string | null;
    characterAvatarUrl?: string | null;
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

export interface DisplayState {
    activeAdventureId: string | null;
    activeCharacters: DisplayCharacter[];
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
    useAltBackground: boolean;
    hiddenCharacterIds: string[];
    hiddenTrackingCardIds: string[];
    trackingCards: DisplayTrackingCard[];
}

/** Shape of the `/api/display-state` response as consumed by the session page. */
export interface DisplayStateResponse {
    activeAdventureId: string | null;
    adventure: Adventure | null;
    system: System | null;
    activeCharacterIds: string[];
    activeCharacters: CharacterWithUrl[];
    activeItemIds: string[];
    selectedBackgroundId: string | null;
    selectedBackground: BackgroundWithUrl | null;
    galleryFitMode: 'cover' | 'contain';
    bgFitMode: 'cover' | 'contain';
    displayMode: 'scene' | 'table';
    tableShape: 'round' | 'square' | 'rectangle';
    tableSeats: number;
    tableSideSeats: number;
    showCharacters: boolean;
    showItems: boolean;
    showTrackingCards: boolean;
    trackingCardsScale: number;
    useAltBackground: boolean;
    hiddenCharacterIds: string[];
    hiddenTrackingCardIds: string[];
}
