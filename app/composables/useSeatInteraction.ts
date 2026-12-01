import type { DisplayState } from '~/types/display';

type SeatPositions = { character: unknown }[];

/** Click-to-select / swap / place / eject behaviour for table seats. State is updated optimistically. */
export function useSeatInteraction(
    state: Ref<DisplayState>,
    seatPositions: Ref<SeatPositions>,
    fetchState: () => Promise<void>
) {
    const getPassword = usePassword();

    const selectedSeatIndex = ref<number | null>(null);
    const selectedStandingId = ref<string | null>(null);
    const isAnythingSelected = computed(
        () => selectedSeatIndex.value !== null || selectedStandingId.value !== null
    );
    const swapping = ref(false);

    function clearSelection() {
        selectedSeatIndex.value = null;
        selectedStandingId.value = null;
    }

    /** Applies the new assignments locally, persists them, and re-syncs from the server on failure. */
    async function persistAssignments(assignments: (string | null)[]) {
        swapping.value = true;
        state.value = { ...state.value, seatAssignments: assignments };
        try {
            await $fetch('/api/display-state', {
                method: 'PATCH',
                body: { seatAssignments: assignments, password: getPassword() },
            });
        } catch {
            await fetchState();
        } finally {
            swapping.value = false;
        }
    }

    function swapSeats(from: number, to: number) {
        const assignments = [...state.value.seatAssignments];
        [assignments[from], assignments[to]] = [assignments[to] ?? null, assignments[from] ?? null];
        return persistAssignments(assignments);
    }

    function placeInSeat(characterId: string, seatIndex: number) {
        const assignments = [...state.value.seatAssignments];
        const existing = assignments.indexOf(characterId);
        if (existing !== -1) assignments[existing] = null;
        assignments[seatIndex] = characterId;
        return persistAssignments(assignments);
    }

    function ejectFromSeat(seatIndex: number) {
        const assignments = [...state.value.seatAssignments];
        assignments[seatIndex] = null;
        return persistAssignments(assignments);
    }

    function clickSeat(index: number) {
        if (swapping.value) return;
        if (selectedSeatIndex.value === index) {
            selectedSeatIndex.value = null;
            return;
        }
        if (selectedStandingId.value !== null) {
            const charId = selectedStandingId.value;
            selectedStandingId.value = null;
            placeInSeat(charId, index);
            return;
        }
        if (selectedSeatIndex.value !== null) {
            const from = selectedSeatIndex.value;
            selectedSeatIndex.value = null;
            if (seatPositions.value[from]?.character) swapSeats(from, index);
            return;
        }
        if (seatPositions.value[index]?.character) selectedSeatIndex.value = index;
    }

    function clickStanding(charId: string) {
        if (swapping.value) return;
        if (selectedStandingId.value === charId) {
            selectedStandingId.value = null;
            return;
        }
        if (selectedSeatIndex.value !== null) {
            const seatIdx = selectedSeatIndex.value;
            selectedSeatIndex.value = null;
            placeInSeat(charId, seatIdx);
            return;
        }
        selectedStandingId.value = charId;
    }

    function clickStandingZone() {
        if (swapping.value || selectedSeatIndex.value === null) return;
        const from = selectedSeatIndex.value;
        selectedSeatIndex.value = null;
        ejectFromSeat(from);
    }

    return {
        selectedSeatIndex,
        selectedStandingId,
        isAnythingSelected,
        swapping,
        clearSelection,
        clickSeat,
        clickStanding,
        clickStandingZone,
    };
}
