import {ScratchStorage} from 'scratch-storage';

import defaultProject from './default-project';
import log from './log';

const runtimeBaseURL = typeof document !== 'undefined' &&
    ((document.currentScript && document.currentScript.src) || document.baseURI);

const getStaticFileURL = path => {
    const relativeURL = `static/${path}`;
    if (!runtimeBaseURL) {
        return relativeURL;
    }

    return new URL(relativeURL, runtimeBaseURL).href;
};

const getAssetFileName = asset => {
    const extension = `.${asset.dataFormat}`;
    return asset.assetId.endsWith(extension) ? asset.assetId : `${asset.assetId}${extension}`;
};

/**
 * Wrapper for ScratchStorage which adds default web sources.
 * @todo make this more configurable
 */
class Storage extends ScratchStorage {
    constructor () {
        super();
        this.cacheDefaultProject();
    }

    addOfficialScratchWebStores () {
        this.addWebStore(
            [this.AssetType.Project],
            this.getProjectGetConfig.bind(this),
            this.getProjectCreateConfig.bind(this),
            this.getProjectUpdateConfig.bind(this)
        );
        this.addWebStore(
            [this.AssetType.ImageVector, this.AssetType.ImageBitmap, this.AssetType.Sound],
            this.getAssetGetConfig.bind(this),
            // We set both the create and update configs to the same method because
            // storage assumes it should update if there is an assetId, but the
            // asset store uses the assetId as part of the create URI.
            this.getAssetCreateConfig.bind(this),
            this.getAssetCreateConfig.bind(this)
        );
        this.addWebStore(
            [this.AssetType.Sound],
            asset => getStaticFileURL(`extension-assets/scratch3_music/${getAssetFileName(asset)}`)
        );
    }

    setProjectHost (projectHost) {
        this.projectHost = projectHost;
    }

    setProjectToken (projectToken) {
        this.projectToken = projectToken;
    }

    getProjectGetConfig (projectAsset) {
        const path = `${this.projectHost}/${projectAsset.assetId}`;
        const qs = this.projectToken ? `?token=${this.projectToken}` : '';
        return path + qs;
    }

    getProjectCreateConfig () {
        return {
            url: `${this.projectHost}/`,
            withCredentials: true
        };
    }

    getProjectUpdateConfig (projectAsset) {
        return {
            url: `${this.projectHost}/${projectAsset.assetId}`,
            withCredentials: true
        };
    }

    setAssetHost (assetHost) {
        this.assetHost = assetHost;
    }

    getAssetGetConfig (asset) {
        return getStaticFileURL(`assets/${getAssetFileName(asset)}`);
    }

    load (assetType, assetId, dataFormat) {
        const format = dataFormat || assetType.runtimeFormat;
        const assetURL = assetType === this.AssetType.Project ? null : this.getAssetGetConfig({
            assetId,
            dataFormat: format
        });

        return super.load(assetType, assetId, dataFormat)
            .then(asset => {
                if (!asset && assetURL) {
                    log.error(
                        `Offline asset was not found: type=${assetType.name}, id=${assetId}, ` +
                        `format=${format}, url=${assetURL}`
                    );
                }
                return asset;
            })
            .catch(error => {
                if (assetURL) {
                    log.error(
                        `Offline asset failed to load: type=${assetType.name}, id=${assetId}, ` +
                        `format=${format}, url=${assetURL}`,
                        error
                    );
                }
                return Promise.reject(error);
            });
    }

    getAssetCreateConfig (asset) {
        return {
            // There is no such thing as updating assets, but storage assumes it
            // should update if there is an assetId, and the asset store uses the
            // assetId as part of the create URI. So, force the method to POST.
            // Then when storage finds this config to use for the "update", still POSTs
            method: 'post',
            url: `${this.assetHost}/${asset.assetId}.${asset.dataFormat}`,
            withCredentials: true
        };
    }

    setTranslatorFunction (translator) {
        this.translator = translator;
        this.cacheDefaultProject();
    }

    cacheDefaultProject () {
        const defaultProjectAssets = defaultProject(this.translator);
        defaultProjectAssets.forEach(asset => this.builtinHelper._store(
            this.AssetType[asset.assetType],
            this.DataFormat[asset.dataFormat],
            asset.data,
            asset.id
        ));
    }
}

const storage = new Storage();

export default storage;
