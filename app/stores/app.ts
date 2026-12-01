export const useAppStore = defineStore('app', () => {
    const displayStateVersion = ref(0);
    const displayTransitionVersion = ref(0);
    const scenesVersion = ref(0);
    const trackingCardsVersion = ref(0);
    const altBackground = ref(false);
    const isFullscreen = ref(false);
    const navCollapsed = ref(false);

    const versions = {
        display: displayStateVersion,
        'display-transition': displayTransitionVersion,
        scenes: scenesVersion,
        'tracking-cards': trackingCardsVersion,
    } as const;

    /** Bumps the version counter for a channel so watchers refetch. */
    function notify(channel: keyof typeof versions) {
        versions[channel].value++;
    }

    function setAltBackground(value: boolean) {
        altBackground.value = value;
    }

    function setFullscreen(value: boolean) {
        isFullscreen.value = value;
    }

    function setNavCollapsed(value: boolean) {
        navCollapsed.value = value;
    }

    return {
        displayStateVersion,
        displayTransitionVersion,
        scenesVersion,
        trackingCardsVersion,
        notify,
        altBackground,
        setAltBackground,
        isFullscreen,
        setFullscreen,
        navCollapsed,
        setNavCollapsed,
    };
});
