export const useSyncSocket = () => {
    const store = useAppStore();

    function handleMessage(_ws: WebSocket, event: MessageEvent) {
        let message: WSPayload;
        try {
            message = JSON.parse(event.data);
        } catch {
            return;
        }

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
            case 'adventure-content-updated':
                store.notifyContent(message.data.adventureId, message.data.content);
                break;
            default: {
                const unknownMessage: never = message;
                console.warn('Unknown message type:', unknownMessage);
            }
        }
    }

    let hasConnected = false;

    const { status, open } = useWebSocket('/ws/sync', {
        autoReconnect: true,
        immediate: false,
        // Idle sockets get dropped silently by proxies; a ping keeps it open and detects dead ones to reconnect.
        heartbeat: { message: 'ping', responseMessage: 'pong', interval: 25000, pongTimeout: 10000 },
        onConnected: () => {
            console.log('Connected to sync socket');
            // After a reconnect, refetch: messages sent while we were offline are gone.
            if (hasConnected) {
                store.notify('display');
                store.notify('scenes');
                store.notify('tracking-cards');
                for (const content of ['backgrounds', 'locations', 'items', 'inventory'] as const) store.notifyContent(null, content);
            }
            hasConnected = true;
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
