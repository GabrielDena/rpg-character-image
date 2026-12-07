import type { Peer } from 'crossws';
import type { AdventureContent, AdventureContentUpdatedPayload } from '#shared/types/sync';

const activePeers = new Set<Peer>();

export function registerPeer(peer: Peer) {
    activePeers.add(peer);
}

export function unregisterPeer(peer: Peer) {
    activePeers.delete(peer);
}

export function broadcast(payload: WSPayload) {
    const message = JSON.stringify(payload);
    for (const peer of activePeers) {
        try {
            peer.send(message);
        } catch {
            // A dead peer must not stop the others from receiving the update.
            activePeers.delete(peer);
        }
    }
}

/** Tells other screens an adventure's list changed (created, edited or deleted rows) so they refetch it. */
export function broadcastContentUpdated(adventureId: string, ...contents: AdventureContent[]) {
    for (const content of contents) {
        const payload: AdventureContentUpdatedPayload = { type: 'adventure-content-updated', data: { adventureId, content } };
        broadcast(payload);
    }
}
