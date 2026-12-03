import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storageTransaction } from '../server/utils/storage';

const upload = vi.fn();
const remove = vi.fn();
vi.stubGlobal('STORAGE_BUCKET', 'test');
vi.stubGlobal('createError', (o: { message: string }) => new Error(o.message));
vi.stubGlobal('supabaseAdmin', () => ({ storage: { from: () => ({ upload, remove }) } }));

beforeEach(() => {
    upload.mockReset().mockResolvedValue({ error: null });
    remove.mockReset().mockResolvedValue({ error: null });
});

describe('storageTransaction', () => {
    it('rollback removes only what was uploaded', async () => {
        const files = storageTransaction();
        await files.upload('a/new.png', Buffer.from('x'), 'image/png');
        files.replace('a/old.png');
        await files.rollback();
        expect(remove).toHaveBeenCalledWith(['a/new.png']);
    });

    it('commit removes the replaced files, skipping empty ones', async () => {
        const files = storageTransaction();
        await files.upload('a/new.png', Buffer.from('x'), 'image/png');
        files.replace('a/old.png');
        files.replace(null);
        await files.commit();
        expect(remove).toHaveBeenCalledWith(['a/old.png']);
    });

    it('a failed upload is not tracked, so rollback leaves earlier uploads only', async () => {
        const files = storageTransaction();
        await files.upload('a/main.png', Buffer.from('x'), 'image/png');
        upload.mockResolvedValueOnce({ error: { message: 'boom' } });
        await expect(files.upload('a/alt.png', Buffer.from('x'), 'image/png')).rejects.toThrow('boom');
        await files.rollback();
        expect(remove).toHaveBeenCalledWith(['a/main.png']);
    });

    it('nothing to do means no storage call', async () => {
        await storageTransaction().rollback();
        expect(remove).not.toHaveBeenCalled();
    });
});
