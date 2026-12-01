export default defineNitroPlugin(() => {
    process.on('unhandledRejection', (reason: unknown) => {
        if ((reason as NodeJS.ErrnoException | null)?.code === 'ECONNRESET') {
            console.warn('⚠️ [Node TCP] Ignored an abrupt client disconnect (ECONNRESET).');
            return;
        }

        console.error('Unhandled Rejection:', reason);
    });

    process.on('uncaughtException', (err: NodeJS.ErrnoException) => {
        if (err?.code === 'ECONNRESET') {
            console.warn('⚠️ [Node TCP] Ignored an uncaught socket reset (ECONNRESET).');
            return;
        }

        console.error('Uncaught Exception:', err);
        process.exit(1);
    });

    console.log('🛡️ TCP ECONNRESET protection activated.');
});
