import type { DisplayCharacter } from '~/types/display';

export type TableShape = 'round' | 'square' | 'rectangle';

export const TABLE_CX = 960;
export const TABLE_CY = 540;
export const ORBIT_R = 350;
export const AVATAR_R = 52;
export const STANDING_R = 38;

/** Seat centre coordinates for a table, in the 1920×1080 SVG space. */
export function computeSeatCoords(shape: TableShape, seats: number, sideSeats: number) {
    if (shape !== 'rectangle') {
        return Array.from({ length: seats }, (_, i) => {
            const angle = -Math.PI / 2 + (2 * Math.PI * i) / seats;
            return {
                x: TABLE_CX + ORBIT_R * Math.cos(angle),
                y: TABLE_CY + ORBIT_R * Math.sin(angle),
            };
        });
    }

    const longCount = Math.max(0, seats - 2 * sideSeats);
    const top = Math.ceil(longCount / 2);
    const bot = longCount - top;
    const gap = (k: number) => (k > 1 ? Math.min(155, 420 / (k - 1)) : 0);
    const sideGap = (k: number) => (k > 1 ? Math.min(130, 220 / (k - 1)) : 0);
    return [
        ...Array.from({ length: top }, (_, i) => ({
            x: TABLE_CX + (i - (top - 1) / 2) * gap(top),
            y: 330,
        })),
        ...Array.from({ length: bot }, (_, i) => ({
            x: TABLE_CX + (i - (bot - 1) / 2) * gap(bot),
            y: 750,
        })),
        ...Array.from({ length: sideSeats }, (_, i) => ({
            x: 630,
            y: TABLE_CY + (i - (sideSeats - 1) / 2) * sideGap(sideSeats),
        })),
        ...Array.from({ length: sideSeats }, (_, i) => ({
            x: 1290,
            y: TABLE_CY + (i - (sideSeats - 1) / 2) * sideGap(sideSeats),
        })),
    ];
}

/** Positions of characters standing beside the table (one column, or two when more than 4). */
export function computeStandingLayout(characters: DisplayCharacter[]) {
    const twoCols = characters.length > 4;
    return characters.map((character, i) => ({
        character,
        x: twoCols ? (i % 2 === 0 ? 1630 : 1790) : 1710,
        y: 220 + (twoCols ? Math.floor(i / 2) : i) * 155,
    }));
}
