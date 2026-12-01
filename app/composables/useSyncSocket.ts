export const useSyncSocket = () => {
    const store = useAppStore();

    function handleMessage(_ws: WebSocket, event: MessageEvent) {
        const message: WSPayload = JSON.parse(event.data);

        switch (message.type) {
            case 'background-updated':
            case 'adventure-updated':
            case 'character-updated':
                store.notify('display');
                break;
            case 'display-transition':
                store.notify('display');
                store.notify('display-transition');
                break;
            case 'scene-updated':
                store.notify('scenes');
                break;
            case 'alt-background-toggled':
                store.setAltBackground(message.data.useAltBackground === 'true');
                break;
            case 'tracking-card-updated':
                store.notify('tracking-cards');
                break;
            default: {
                const unknownMessage: never = message;
                console.warn('Unknown message type:', unknownMessage);
            }
        }
    }

    const { status, open } = useWebSocket('/ws/sync', {
        autoReconnect: true,
        immediate: false,
        onConnected: () => {
            console.log('Connected to sync socket');
        },
        onDisconnected: () => {
            console.log('Disconnected from sync socket');
        },
        onMessage: handleMessage,
    });

    return {
        status,
        open,
    };
};
