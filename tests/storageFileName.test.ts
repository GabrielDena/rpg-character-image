import { describe, expect, it } from 'vitest';
import { storageFileName } from '../server/utils/storage';

describe('storageFileName', () => {
    it('strips accents so Supabase accepts the key', () => {
        expect(storageFileName('dragão açúcar.png', 'image')).toBe('dragao-acucar.png');
    });

    it('drops characters that would cut the key short', () => {
        expect(storageFileName('map #2?.png', 'image')).toBe('map-2-.png');
    });

    it('cannot climb out of its folder', () => {
        expect(storageFileName('../../secret.png', 'image')).toBe('secret.png');
        expect(storageFileName('a/b\\c.png', 'image')).toBe('a-b-c.png');
    });

    it('keeps an ordinary name as is', () => {
        expect(storageFileName('Forest_night-01.jpg', 'image')).toBe('Forest_night-01.jpg');
    });

    it('falls back when nothing usable is left', () => {
        expect(storageFileName(undefined, 'background')).toBe('background');
        expect(storageFileName('東京', 'background')).toBe('background');
    });
});
