import PsnService from './PsnService';
import SteamService from './SteamService';

const CACHE_MS = 60 * 1000;

let cached = null;
let expiresAt = 0;

const normalize = (text) => (text ?? '').trim().toLowerCase();

const getSteamGame = async () => {
    const data = await SteamService.getPlayerSummary();
    const player = data?.response?.players?.player?.[0];
    return player?.gameextrainfo ? { name: player.gameextrainfo, steamIds: [player.gameid, player.steamid].filter(Boolean) } : null;
};

const getPsnGame = async () => {
    const data = await PsnService.getPlayerSummary();
    const presence = data?.basicPresence;
    if (!presence || presence.availability === 'unavailable') return null;

    const title = presence.gameTitleInfoList?.[0];
    return title ? { name: title.titleName, psnId: title.npTitleId?.replace('_', '') } : null;
};

/**
 * Jogos em execução agora na Steam e na PSN. Todos os cards compartilham a mesma consulta,
 * em vez de cada um chamar as duas APIs.
 */
export const getPlayingNow = () => {
    if (!cached || Date.now() > expiresAt) {
        expiresAt = Date.now() + CACHE_MS;
        cached = Promise.all([
            getSteamGame().catch(error => console.error('Erro ao buscar dados do Steam: ', error)),
            getPsnGame().catch(error => console.error('Erro ao buscar dados do PSN: ', error)),
        ]).then(games => games.filter(Boolean));
    }
    return cached;
};

export const invalidatePlayingNow = () => {
    cached = null;
};

export const isSameGame = (game, playing) =>
    normalize(game.titulo) === normalize(playing.name)
    || Boolean(playing.steamIds?.some(id => game.steam_id == id))
    || Boolean(playing.psnId && game.psn_id == playing.psnId);
