import type { DisplayCharacter, DisplayState } from '~/types/display';

export function useTableLayout(state: Ref<DisplayState>, visibleCharacters: Ref<DisplayCharacter[]>) {
    const seatPositions = computed(() => {
        const { seatAssignments, tableSeats, tableShape, tableSideSeats } = state.value;
        const charById = Object.fromEntries(visibleCharacters.value.map((c) => [c.id, c]));
        return computeSeatCoords(tableShape, tableSeats, tableSideSeats ?? 0).map(({ x, y }, i) => {
            const charId = seatAssignments[i] ?? null;
            return { x, y, character: charId ? (charById[charId] ?? null) : null };
        });
    });

    const standingCharacters = computed(() => {
        const seatedIds = new Set(state.value.seatAssignments.filter(Boolean) as string[]);
        return visibleCharacters.value.filter((c) => !seatedIds.has(c.id));
    });

    const standingLayout = computed(() => computeStandingLayout(standingCharacters.value));

    return { seatPositions, standingLayout };
}
