const TRANSITIONS = [
    'fade', 'wipe-right', 'wipe-left', 'wipe-down', 'wipe-up',
    'split-h', 'split-v', 'blinds-h', 'blinds-v', 'zoom', 'checkerboard',
];
const COVER_DURATION_MS = 900;
const REVEAL_DURATION_MS = 900;
const PRELOAD_BUFFER_MS = 400; // extra hold after fetchState so images can load

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Random cover → refetch → reveal transition between scenes. */
export function useSceneTransition(fetchState: () => Promise<void>, isBusy: Ref<boolean>) {
    const transitionPhase = ref<'idle' | 'covering' | 'revealing'>('idle');
    const activeTransition = ref('');

    async function triggerSceneTransition() {
        if (transitionPhase.value !== 'idle' || isBusy.value) return;
        activeTransition.value = TRANSITIONS[Math.floor(Math.random() * TRANSITIONS.length)]!;
        transitionPhase.value = 'covering';
        try {
            await wait(COVER_DURATION_MS);
            await fetchState();
            await wait(PRELOAD_BUFFER_MS);
        } catch (e) {
            console.warn('[display] Could not refresh during the scene transition:', e);
        } finally {
            // Always uncover: a stuck cover would also block every later refresh.
            transitionPhase.value = 'revealing';
            await wait(REVEAL_DURATION_MS);
            transitionPhase.value = 'idle';
        }
    }

    return { transitionPhase, activeTransition, triggerSceneTransition };
}
