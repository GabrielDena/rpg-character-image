import { computed, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DisplayState } from '~/types/display';
import { useSeatInteraction } from '../app/composables/useSeatInteraction';

const fetchMock = vi.fn();

vi.stubGlobal('ref', ref);
vi.stubGlobal('computed', computed);
vi.stubGlobal('usePassword', () => () => 'secret');
vi.stubGlobal('$fetch', fetchMock);

function setup(assignments: (string | null)[]) {
    const state = ref({ seatAssignments: assignments }) as unknown as import('vue').Ref<DisplayState>;
    // seat i holds the character assigned to it
    const seatPositions = computed(() => state.value.seatAssignments.map((id) => ({ character: id })));
    const fetchState = vi.fn().mockResolvedValue(undefined);
    const api = useSeatInteraction(state, seatPositions, fetchState);
    const settled = () => vi.waitFor(() => expect(api.swapping.value).toBe(false));
    return { state, fetchState, settled, ...api };
}

beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({});
});

describe('useSeatInteraction', () => {
    it('selects an occupied seat and deselects it on a second click', () => {
        const s = setup(['a', null]);
        s.clickSeat(0);
        expect(s.selectedSeatIndex.value).toBe(0);
        expect(s.isAnythingSelected.value).toBe(true);
        s.clickSeat(0);
        expect(s.selectedSeatIndex.value).toBeNull();
    });

    it('does not select an empty seat', () => {
        const s = setup(['a', null]);
        s.clickSeat(1);
        expect(s.selectedSeatIndex.value).toBeNull();
    });

    it('swaps two seats, updates state optimistically and persists', async () => {
        const s = setup(['a', 'b', null]);
        s.clickSeat(0);
        s.clickSeat(2);
        expect(s.state.value.seatAssignments).toEqual([null, 'b', 'a']);
        await s.settled();
        expect(fetchMock).toHaveBeenCalledWith('/api/display-state', {
            method: 'PATCH',
            body: { seatAssignments: [null, 'b', 'a'], password: 'secret' },
        });
        expect(s.selectedSeatIndex.value).toBeNull();
    });

    it('places a standing character into a seat and removes it from its old seat', async () => {
        const s = setup(['a', null, null]);
        s.clickStanding('a');
        expect(s.selectedStandingId.value).toBe('a');
        s.clickSeat(2);
        expect(s.state.value.seatAssignments).toEqual([null, null, 'a']);
        await s.settled();
        expect(s.selectedStandingId.value).toBeNull();
    });

    it('places a standing character after selecting a seat first', async () => {
        const s = setup(['a', null]);
        s.clickSeat(0);
        s.clickStanding('b');
        expect(s.state.value.seatAssignments).toEqual(['b', null]);
        await s.settled();
    });

    it('ejects a selected seat via the standing zone', async () => {
        const s = setup(['a', 'b']);
        s.clickSeat(1);
        s.clickStandingZone();
        expect(s.state.value.seatAssignments).toEqual(['a', null]);
        await s.settled();
    });

    it('ignores the standing zone when no seat is selected', () => {
        const s = setup(['a']);
        s.clickStandingZone();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('ignores clicks while a save is in flight', async () => {
        let release!: () => void;
        fetchMock.mockReturnValue(new Promise<void>((r) => (release = r)));
        const s = setup(['a', 'b']);
        s.clickSeat(0);
        s.clickSeat(1);
        expect(s.swapping.value).toBe(true);
        s.clickSeat(0);
        expect(s.selectedSeatIndex.value).toBeNull();
        release();
        await s.settled();
    });

    it('refetches from the server when persisting fails', async () => {
        fetchMock.mockRejectedValue(new Error('boom'));
        const s = setup(['a', 'b']);
        s.clickSeat(0);
        s.clickSeat(1);
        await s.settled();
        expect(s.fetchState).toHaveBeenCalledTimes(1);
    });

    it('clearSelection resets both selections', () => {
        const s = setup(['a']);
        s.clickSeat(0);
        s.clickStanding('x');
        s.clearSelection();
        expect(s.isAnythingSelected.value).toBe(false);
    });
});
