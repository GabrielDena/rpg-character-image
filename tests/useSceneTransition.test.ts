import { ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSceneTransition } from '../app/composables/useSceneTransition';

vi.stubGlobal('ref', ref);

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('useSceneTransition', () => {
    it('runs cover → fetch → reveal → idle', async () => {
        const fetchState = vi.fn().mockResolvedValue(undefined);
        const t = useSceneTransition(fetchState, ref(false));
        const done = t.triggerSceneTransition();
        expect(t.transitionPhase.value).toBe('covering');
        await vi.runAllTimersAsync();
        await done;
        expect(fetchState).toHaveBeenCalledOnce();
        expect(t.transitionPhase.value).toBe('idle');
    });

    it('still uncovers the screen when the refetch fails', async () => {
        const fetchState = vi.fn().mockRejectedValue(new Error('offline'));
        const t = useSceneTransition(fetchState, ref(false));
        const done = t.triggerSceneTransition();
        await vi.runAllTimersAsync();
        await expect(done).resolves.toBeUndefined();
        expect(t.transitionPhase.value).toBe('idle');

        // and the next transition is not blocked
        fetchState.mockResolvedValue(undefined);
        const again = t.triggerSceneTransition();
        expect(t.transitionPhase.value).toBe('covering');
        await vi.runAllTimersAsync();
        await again;
        expect(t.transitionPhase.value).toBe('idle');
    });
});
