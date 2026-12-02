/**
 * Builds the seat list from stored assignments. Stored assignments are trusted (null = standing),
 * but ids that are no longer active or are duplicated are dropped; with no assignments yet,
 * everyone is auto-seated in order.
 */
export function reconcileSeatAssignments(
    raw: (string | null)[] | null | undefined,
    activeIds: string[],
    seatCount: number
): (string | null)[] {
    const result: (string | null)[] = Array(seatCount).fill(null);
    const activeSet = new Set(activeIds);
    const placed = new Set<string>();

    const hasExplicitAssignments = raw && raw.some((id) => id !== null);

    if (hasExplicitAssignments) {
        // Trust stored assignments — null slots are intentional (character is standing)
        for (let i = 0; i < Math.min(seatCount, raw!.length); i++) {
            const id = raw![i];
            if (id && activeSet.has(id) && !placed.has(id)) {
                result[i] = id;
                placed.add(id);
            }
        }
    } else {
        // No assignments yet — auto-seat everyone in order
        for (const id of activeIds) {
            const slot = result.indexOf(null);
            if (slot !== -1) {
                result[slot] = id;
                placed.add(id);
            }
        }
    }

    return result;
}
