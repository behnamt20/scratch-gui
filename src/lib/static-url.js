const getDocumentBaseURL = () => {
    if (typeof document === 'undefined') return null;

    return document.baseURI;
};

/**
 * Resolve a file copied to the application's static directory.
 *
 * Do not use document.currentScript here. With webpack's automatic public path,
 * the current script can be a worker or a chunk in a nested directory. Resolving
 * against that script would produce URLs such as /chunks/static/assets/..., which
 * the development server does not serve.
 *
 * @param {string} path path relative to the static directory
 * @param {string} [baseURL] document URL override (primarily useful in tests)
 * @returns {string} URL suitable for image elements and storage web stores
 */
const getStaticURL = (path, baseURL = getDocumentBaseURL()) => {
    const relativeURL = `static/${path}`;

    return baseURL ? new URL(relativeURL, baseURL).href : relativeURL;
};

export default getStaticURL;
