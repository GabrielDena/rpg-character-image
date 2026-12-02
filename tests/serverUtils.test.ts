import { beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildMultiMap } from '../server/utils/groupMembers';
import { reconcileSeatAssignments } from '../server/utils/seatAssignments';

describe('buildMultiMap', () => {
    it('groups values by key preserving order', () => {
        const rows = [
            { group: 'a', char: '1' },
            { group: 'b', char: '2' },
            { group: 'a', char: '3' },
        ];
        const map = buildMultiMap(rows, (r) => r.group, (r) => r.char);
        expect(map.get('a')).toEqual(['1', '3']);
        expect(map.get('b')).toEqual(['2']);
        expect(map.get('c')).toBeUndefined();
    });

    it('returns an empty map for no rows', () => {
        expect(buildMultiMap([], () => 'k', () => 'v').size).toBe(0);
    });
});

describe('reconcileSeatAssignments', () => {
    it('auto-seats everyone in order when nothing is stored', () => {
        expect(reconcileSeatAssignments(null, ['a', 'b'], 4)).toEqual(['a', 'b', null, null]);
        expect(reconcileSeatAssignments([null, null], ['a'], 2)).toEqual(['a', null]);
    });

    it('ignores characters that do not fit when auto-seating', () => {
        expect(reconcileSeatAssignments(undefined, ['a', 'b', 'c'], 2)).toEqual(['a', 'b']);
    });

    it('trusts stored assignments, keeping intentional gaps', () => {
        expect(reconcileSeatAssignments([null, 'b', null, 'a'], ['a', 'b', 'c'], 4)).toEqual([null, 'b', null, 'a']);
    });

    it('does not auto-seat unassigned characters once assignments exist', () => {
        expect(reconcileSeatAssignments(['a', null], ['a', 'b'], 2)).toEqual(['a', null]);
    });

    it('drops inactive and duplicated ids', () => {
        expect(reconcileSeatAssignments(['gone', 'a', 'a'], ['a'], 3)).toEqual([null, 'a', null]);
    });

    it('truncates or pads to the seat count', () => {
        expect(reconcileSeatAssignments(['a', 'b', 'c'], ['a', 'b', 'c'], 2)).toEqual(['a', 'b']);
        expect(reconcileSeatAssignments(['a'], ['a'], 3)).toEqual(['a', null, null]);
    });
});

describe('parseOrThrow', () => {
    let parseOrThrow: typeof import('../server/utils/validation').parseOrThrow;

    beforeAll(async () => {
        // createError is a Nitro auto-import; stub it for plain Vitest
        vi.stubGlobal('createError', (e: { statusCode: number; message: string }) => Object.assign(new Error(e.message), e));
        ({ parseOrThrow } = await import('../server/utils/validation'));
    });

    const schema = z.object({ name: z.string().min(1, 'name is required'), age: z.number().optional() });

    it('returns parsed data on success', () => {
        expect(parseOrThrow(schema, { name: 'Ann', age: 3 })).toEqual({ name: 'Ann', age: 3 });
    });

    it('throws a 400 with the first issue message', () => {
        expect(() => parseOrThrow(schema, { name: '' })).toThrowError(
            expect.objectContaining({ statusCode: 400, message: 'name is required' })
        );
    });

    it('falls back to a generic message when there is no issue text', () => {
        expect(() => parseOrThrow(schema, null)).toThrowError(expect.objectContaining({ statusCode: 400 }));
    });
});
