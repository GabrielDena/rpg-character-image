import { describe, expect, it } from 'vitest';
import type { DisplayCharacter } from '~/types/display';
import { computeSeatCoords, computeStandingLayout, ORBIT_R, TABLE_CX, TABLE_CY } from '../app/utils/tableLayout';

describe('computeSeatCoords', () => {
    it('places the first round seat at the top of the table', () => {
        const [first] = computeSeatCoords('round', 4, 0);
        expect(first!.x).toBeCloseTo(TABLE_CX);
        expect(first!.y).toBeCloseTo(TABLE_CY - ORBIT_R);
    });

    it('spaces round seats evenly on the orbit', () => {
        const coords = computeSeatCoords('square', 4, 0);
        expect(coords).toHaveLength(4);
        for (const { x, y } of coords) {
            expect(Math.hypot(x - TABLE_CX, y - TABLE_CY)).toBeCloseTo(ORBIT_R);
        }
        // seat 2 is opposite seat 0
        expect(coords[2]!.y).toBeCloseTo(TABLE_CY + ORBIT_R);
    });

    it('splits rectangle seats between long sides and short sides', () => {
        const coords = computeSeatCoords('rectangle', 8, 1);
        expect(coords).toHaveLength(8);
        const top = coords.filter((c) => c.y === 330);
        const bottom = coords.filter((c) => c.y === 750);
        const left = coords.filter((c) => c.x === 630);
        const right = coords.filter((c) => c.x === 1290);
        expect([top.length, bottom.length, left.length, right.length]).toEqual([3, 3, 1, 1]);
    });

    it('gives the extra long-side seat to the top row when the count is odd', () => {
        const coords = computeSeatCoords('rectangle', 5, 0);
        expect(coords.filter((c) => c.y === 330)).toHaveLength(3);
        expect(coords.filter((c) => c.y === 750)).toHaveLength(2);
    });

    it('centres each row on the table', () => {
        const row = computeSeatCoords('rectangle', 4, 0).filter((c) => c.y === 330);
        const mean = row.reduce((sum, c) => sum + c.x, 0) / row.length;
        expect(mean).toBeCloseTo(TABLE_CX);
    });

    it('returns no seats for zero seats', () => {
        expect(computeSeatCoords('round', 0, 0)).toEqual([]);
        expect(computeSeatCoords('rectangle', 0, 0)).toEqual([]);
    });
});

describe('computeStandingLayout', () => {
    const chars = (n: number) =>
        Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `C${i}` }) as unknown as DisplayCharacter);

    it('uses a single column for up to 4 characters', () => {
        const layout = computeStandingLayout(chars(4));
        expect(new Set(layout.map((l) => l.x))).toEqual(new Set([1710]));
        expect(layout.map((l) => l.y)).toEqual([220, 375, 530, 685]);
    });

    it('switches to two alternating columns above 4 characters', () => {
        const layout = computeStandingLayout(chars(5));
        expect(layout.map((l) => l.x)).toEqual([1630, 1790, 1630, 1790, 1630]);
        expect(layout.map((l) => l.y)).toEqual([220, 220, 375, 375, 530]);
    });

    it('keeps the character reference', () => {
        const [only] = chars(1);
        expect(computeStandingLayout([only!])[0]!.character).toBe(only);
    });

    it('returns an empty layout for no characters', () => {
        expect(computeStandingLayout([])).toEqual([]);
    });
});
