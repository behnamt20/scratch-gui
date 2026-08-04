jest.mock('../../../src/lib/static-url', () => path => `http://localhost/static/${path}`);

import storage from '../../../src/lib/storage';

describe('offline storage helper', () => {
    test('loads a bundled asset without using a cached response', async () => {
        const data = new Uint8Array([1, 2, 3]);
        storage.scratchFetch.scratchFetch = jest.fn(() => Promise.resolve({
            ok: true,
            arrayBuffer: () => Promise.resolve(data.buffer)
        }));

        const asset = await storage.load(storage.AssetType.ImageVector, 'asset-id', 'svg');

        expect(storage.scratchFetch.scratchFetch).toHaveBeenCalledWith(
            'http://localhost/static/assets/asset-id.svg',
            {cache: 'no-store'}
        );
        expect(Array.from(asset.data)).toEqual([1, 2, 3]);
    });
});
