import { registerPeer, unregisterPeer } from '../../utils/broadcast';

export default defineWebSocketHandler({
    open(peer) {
        registerPeer(peer);
    },
    message(peer, message) {
        if (message.text() === 'ping') peer.send('pong');
    },
    error(peer) {
        unregisterPeer(peer);
    },
    close(peer) {
        unregisterPeer(peer);
    },
});
