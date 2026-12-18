import axios from 'axios';

const baseUrl = import.meta.env.VITE_API_URL + "/igdb";

const coverPromiseCache = new Map();
let queueChain = Promise.resolve();

function enqueueRateLimited(task) {
    const run = queueChain.then(async () => {
        const result = await task();
        await new Promise((resolve) => setTimeout(resolve, 300));
        return result;
    });
    queueChain = run.catch(() => {});
    return run;
}

class IGDBService {

    async searchGame(title, limit = 10, size = 't_cover_big') {
        try {
            const response = await axios.get(`${baseUrl}/game`, {
                params: {
                    titulo: title,
                    limit,
                    size
                }
            });

            return response.data?.data ?? [];
        } catch (erro) {
            console.error(erro);
            return [];
        }
    }

    async getGameImages(igdbId, size = 't_cover_big') {
        try {
            const response = await axios.get(`${baseUrl}/game/${igdbId}/images`, {
                params: { size }
            });

            return response.data?.data ?? null;
        } catch (erro) {
            console.error(erro);
            return null;
        }
    }

    resolveGameCover(gameId, force = false) {
        if (!gameId) return Promise.resolve(null);
        const cacheKey = `${gameId}:${force ? '1' : '0'}`;
        if (coverPromiseCache.has(cacheKey)) {
            return coverPromiseCache.get(cacheKey);
        }

        const promise = enqueueRateLimited(async () => {
            try {
                const response = await axios.post(
                    `${baseUrl}/resolve-cover/${gameId}`,
                    { force },
                    { params: force ? { force: 'true' } : undefined }
                );
                return response.data?.data ?? null;
            } catch (erro) {
                console.error(erro);
                return null;
            }
        });

        coverPromiseCache.set(cacheKey, promise);
        return promise;
    }

    getProxiedIgdbImageUrl(url) {
        if (!url || typeof url !== 'string') return null;
        const match = url.match(/https?:\/\/images\.igdb\.com\/igdb\/image\/upload\/([^/]+)\/([a-zA-Z0-9_-]+)(?:\.\w+)?/i);
        if (!match) return null;
        return `${baseUrl}/image/${match[1]}/${match[2]}`;
    }
}

export default new IGDBService();