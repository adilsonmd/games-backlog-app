<script setup>
import { computed, ref, watch } from "vue";
import MyModal from "@/Components/MyModal.vue";
import GamesService from '@/services/GamesService';
import IGDBService from "@/services/IGDBService";

import platforms from "@/Helpers/PlatformsEnum";

const props = defineProps({
    'isOpen': Boolean,
    'title': { type: String, default: 'Criar Jogo' },
    'mode': {
        type: String,
        default: 'create'
    },
    'gameId': {
        type: [String, null],
        default: null
    }
});

const emit = defineEmits(['create-game', 'edit-game', 'close']);
const isIGDBModalOpen = ref(false);

const igdbGames = ref([]);
const selectedIGDBGame = ref(null);
const isSearchingIGDB = ref(false);

const newGame = ref({
    igdb_id: null,
    psn_id: null,
    steam_id: null,
    titulo: '',
    urlImagem: null,
    statusCompra: 'Wishlist',
    status: 'Backlog',
    lancamento: '',
    horasJogadas: 0,
    plataformaAdquirida: [],
    midiaDigital: false,
    midiaFisica: false,
    namorada_flag: false,
    favorito_flag: false,
});

const handleCreateGame = () => {
    emit('create-game', { ...newGame.value });
};

const handleEditGame = () => {
    emit('edit-game', { ...newGame.value, id: props.gameId });
};

const handleClose = () => {
    emit('close');
};

const getGameDetails = async () => {
    try {
        const gameDetails = await GamesService.getById(props.gameId);

        const dataFormatada = gameDetails?.lancamento ? String(gameDetails.lancamento).split("T")[0] : "";

        newGame.value = { ...gameDetails, lancamento: dataFormatada};

    } catch (error) {
        console.log("Erro ao buscar detalhes do jogo: ", error);
    }
};

// Tipos da IGDB que não são o jogo em si: DLC, expansão, bundle, mod, episódio, temporada, fork, pack e update
const EXTRA_CONTENT_TYPES = new Set([1, 2, 3, 5, 6, 7, 12, 13, 14]);

const ONLY_GAMES = 'games';
const ALL = '';

const igdbSearch = ref('');
const igdbTypeFilter = ref(ONLY_GAMES);
const igdbPlatformFilter = ref(ALL);

const platformNames = (game) => (game.platforms ?? []).map(x => x.abbreviation).filter(Boolean);

const releaseYear = (game) => game.first_release_date
    ? new Date(game.first_release_date * 1000).getUTCFullYear()
    : null;

const isCurrentGame = (game) => Boolean(newGame.value.igdb_id) && Number(newGame.value.igdb_id) === game.igdb_id;

const uniqueSorted = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

const igdbTypeOptions = computed(() => uniqueSorted(igdbGames.value.map(g => g.game_type?.type)));
const igdbPlatformOptions = computed(() => uniqueSorted(igdbGames.value.flatMap(platformNames)));

const filteredIGDBGames = computed(() => igdbGames.value.filter(game => {
    if (igdbTypeFilter.value === ONLY_GAMES) {
        if (EXTRA_CONTENT_TYPES.has(game.game_type?.id)) return false;
    } else if (igdbTypeFilter.value !== ALL && game.game_type?.type !== igdbTypeFilter.value) {
        return false;
    }
    return igdbPlatformFilter.value === ALL || platformNames(game).includes(igdbPlatformFilter.value);
}));

// Não deixa selecionado um jogo que o filtro escondeu
watch(filteredIGDBGames, (games) => {
    if (!games.includes(selectedIGDBGame.value)) {
        selectedIGDBGame.value = games.find(isCurrentGame) ?? null;
    }
});

const clearIGDBFilters = () => {
    igdbTypeFilter.value = ALL;
    igdbPlatformFilter.value = ALL;
};

const searchIGDB = async () => {
    const title = igdbSearch.value.trim();
    if (!title || isSearchingIGDB.value) return;

    isSearchingIGDB.value = true;
    igdbPlatformFilter.value = ALL;
    igdbTypeFilter.value = ONLY_GAMES;
    igdbGames.value = [];

    try {
        // 50 é o máximo da API: os filtros são aplicados aqui na tela, sobre esses resultados
        igdbGames.value = await IGDBService.searchGame(title, 50);
    } finally {
        isSearchingIGDB.value = false;
    }
};

const openIGDBModal = () => {
    if (!newGame.value.titulo?.trim()) {
        alert("Título do jogo está vazio. Não é possível buscar no IGDB.");
        return;
    }

    igdbSearch.value = newGame.value.titulo;
    isIGDBModalOpen.value = true;
    searchIGDB();
};

const handleIGDBSelection = async () => {
    if (!selectedIGDBGame.value) {
        alert("Jogo não selecionado");
        return;
    }

    newGame.value.igdb_id = selectedIGDBGame.value.igdb_id || selectedIGDBGame.value.id;
    if (selectedIGDBGame.value.coverUrl) {
        newGame.value.urlImagem = selectedIGDBGame.value.coverUrl;
    }
    if (!newGame.value.lancamento && selectedIGDBGame.value.first_release_date) {
        newGame.value.lancamento = new Date(selectedIGDBGame.value.first_release_date * 1000)
            .toISOString()
            .split('T')[0];
    }

    isIGDBModalOpen.value = false;
};


const flagGameForGirlfriend = async (game) => {
  game.namorada_flag = !game.namorada_flag;
}

const flagGameForFavorite = (game) => {
    game.favorito_flag = !game.favorito_flag;
}

watch(() => props.isOpen, (newVal) => {
    if (newVal && props.mode === 'edit' && props.gameId) {
        getGameDetails();
    } else if (newVal && props.mode === 'create') {
        newGame.value = {
            igdb_id: null,
            psn_id: null,
            steam_id: null,
            titulo: '',
            urlImagem: null,
            statusCompra: 'Wishlist',
            status: 'Backlog',
            lancamento: '',
            horasJogadas: 0,
            plataformaAdquirida: [],
            midiaDigital: false,
            midiaFisica: false,
            favorito_flag: false,
            namorada_flag: false,
        };
    }
});
</script>
<template>

    <MyModal :is-open="props.isOpen" :title="props.title" @close="handleClose()">
        <slot>
            <div class="flex flex-col gap-5 p-2 bg-[#1a1a1a]">

                <div class="grid grid-cols-2 gap-4">

                    <!-- IGDB -->
                    <div class="flex flex-col gap-1.5">
                        <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">
                            IGDB ID
                            <a href="https://serialstation.com/titles/" target="_blank"
                                class="hover:text-blue-400 transition-colors">
                                <i class="bi bi-info-circle ml-1"></i>
                            </a>
                        </label>

                        <div class="flex items-stretch h-9">
                            <input v-model="newGame.igdb_id" type="text" placeholder="0" disabled
                                class="flex-1 bg-[#252525] border border-gray-700 border-r-0 rounded-l-md px-3 text-sm text-gray-400 outline-none cursor-not-allowed min-w-0">

                            <button @click="openIGDBModal" type="button"
                                class="text-white px-4 rounded-r-md transition flex items-center justify-center border border-gray-700 active:scale-95"
                                title="Sincronizar com IGDB">
                                <i class="bi bi-arrow-clockwise"></i>
                            </button>
                        </div>
                    </div>
                    <!-- IGDB -->
                    <div class="flex flex-col gap-1.5">
                        <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">PSN ID
                            <span><a href="https://serialstation.com/titles/" target="_blank"><i
                                        class="bi bi-info-circle"></i></a></span>
                        </label>
                        <input v-model="newGame.psn_id" type="text" placeholder="Ex: 2841..."
                            class="bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors placeholder:text-gray-600">
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Steam
                            ID</label>
                        <input v-model="newGame.steam_id" type="text" placeholder="Ex: 7656..."
                            class="bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors placeholder:text-gray-600">
                    </div>
                </div>

                <div class="flex flex-col gap-1.5">
                    <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Título do
                        Jogo</label>
                    <input v-model="newGame.titulo" type="text" placeholder="Digite o nome completo..."
                        class="bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors placeholder:text-gray-600">
                </div>

                <div v-if="newGame.urlImagem" class="flex items-center gap-3 p-2 rounded-md bg-[#252525] border border-gray-700">
                    <img :src="newGame.urlImagem" alt="Capa IGDB" class="w-14 h-20 object-cover rounded" />
                    <div class="flex flex-col gap-1 min-w-0">
                        <span class="text-xs font-semibold text-gray-200">Capa vinculada (IGDB)</span>
                        <span class="text-[11px] text-gray-400 truncate">{{ newGame.urlImagem }}</span>
                    </div>
                </div>
                <div class="flex flex-col gap-1.5">

                    <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Estado</label>
                    <select v-model="newGame.statusCompra"
                        class="bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors">
                        <option value="Interesse">Interesse</option>
                        <option value="Wishlist" selected>Wishlist</option>
                        <option value="Pre-venda">Pré-venda</option>
                        <option value="Adquirido">Adquirido</option>
                    </select>
                </div>
                <div class="flex flex-col gap-1.5">

                    <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Estado</label>
                    <select v-model="newGame.status"
                        class="bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors">
                        <option value="Backlog" selected>Backlog</option>
                        <option value="Jogando">Jogando</option>
                        <option value="Pausado">Pausado</option>
                        <option value="Finalizado">Finalizado</option>
                        <option value="Cancelado">Cancelado</option>
                    </select>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Lançamento</label>
                    <input v-model="newGame.lancamento" type="date"
                        class="bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors">
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Horas
                        Jogadas</label>
                    <input v-model.number="newGame.horasJogadas" type="number"
                        class="w-32 bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none transition-colors">
                </div>

                <div class="flex flex-col gap-2">
                    <label class="text-[11px] uppercase tracking-wider text-gray-500 font-bold ml-1">Plataformas
                        Adquiridas</label>
                    <div class="flex flex-wrap gap-2">
                        <label v-for="plat in platforms" :key="plat" class="cursor-pointer">
                            <input type="checkbox" :value="plat" v-model="newGame.plataformaAdquirida"
                                class="hidden peer">
                            <div
                                class="px-3 py-1 rounded text-xs font-medium border border-gray-700 bg-[#252525] text-gray-400 peer-checked:bg-blue-900/30 peer-checked:text-blue-400 peer-checked:border-blue-500 hover:bg-gray-700 transition-colors">
                                {{ plat }}
                            </div>
                        </label>
                    </div>
                </div>

                <div class="flex gap-6 mt-2">
                    <label class="flex items-center gap-3 cursor-pointer group">
                        <input type="checkbox" v-model="newGame.midiaDigital" class="hidden peer">
                        <div
                            class="w-8 h-4 bg-gray-700 rounded-full peer-checked:bg-blue-600 relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:w-3 after:h-3 after:rounded-full after:transition-transform peer-checked:after:translate-x-4">
                        </div>
                        <span class="text-xs text-gray-400 font-medium group-hover:text-gray-200">Mídia
                            Digital</span>
                    </label>

                    <label class="flex items-center gap-3 cursor-pointer group">
                        <input type="checkbox" v-model="newGame.midiaFisica" class="hidden peer">
                        <div
                            class="w-8 h-4 bg-gray-700 rounded-full peer-checked:bg-blue-600 relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:w-3 after:h-3 after:rounded-full after:transition-transform peer-checked:after:translate-x-4">
                        </div>
                        <span class="text-xs text-gray-400 font-medium group-hover:text-gray-200">Mídia
                            Física</span>
                    </label>
                </div>

                <div class="flex gap-6 mt-2">
                    <button class="group font-medium cursor-pointer flex gap-1.5" @click="flagGameForGirlfriend(newGame)">
                        <i class="bi text-pink-500" :class="newGame.namorada_flag ? 'bi-heart-fill' : 'bi-heart'"></i> 
                        <span class="text-gray-400 group-hover:text-gray-200">Namorada</span>
                    </button>

                    <button class="group font-medium cursor-pointer flex gap-1.5" @click="flagGameForFavorite(newGame)">
                        <i class="bi text-yellow-500" :class="newGame.favorito_flag ? 'bi-star-fill' : 'bi-star '"></i> 
                        <span class="text-gray-400 group-hover:text-gray-200">Favorito</span>
                    </button>
                </div>

            </div>
        </slot>

        <template #footer>
            <div class="flex gap-2">
                <button @click="handleClose()"
                    class="px-4 py-2 rounded text-xs font-medium text-gray-400 hover:bg-gray-800 transition-colors">
                    Cancelar
                </button>
                <button @click="props.mode === 'edit' ? handleEditGame() : handleCreateGame()"
                    class="bg-blue-600 hover:bg-blue-500 text-white px-5 py-2 rounded text-xs font-bold shadow-lg shadow-blue-900/20 transition-colors flex items-center gap-2">
                    <i class="bi bi-plus-lg"></i> {{ props.mode === 'edit' ? 'Editar Jogo' : 'Criar Jogo' }}
                </button>
            </div>
        </template>
    </MyModal>


    <MyModal :is-open="isIGDBModalOpen" @close="isIGDBModalOpen = false" title="Selecionar jogo da IGDB" size="large"
        key="MODAL_IGDB">
        <div class="flex flex-col gap-4">
            <form @submit.prevent="searchIGDB" class="flex gap-2">
                <input v-model="igdbSearch" type="search" aria-label="Nome do jogo" placeholder="Nome do jogo"
                    class="min-w-0 flex-1 bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none placeholder:text-gray-500">
                <button type="submit" :disabled="isSearchingIGDB || !igdbSearch.trim()"
                    class="button button-color gap-2 cursor-pointer disabled:opacity-50">
                    <i class="bi bi-search"></i>Buscar
                </button>
            </form>

            <div class="grid grid-cols-2 gap-3">
                <label class="flex flex-col gap-1.5 text-xs text-gray-400">
                    Tipo
                    <select v-model="igdbTypeFilter" :disabled="isSearchingIGDB"
                        class="min-w-0 bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none">
                        <option :value="ONLY_GAMES">Só jogos (sem DLC)</option>
                        <option :value="ALL">Todos</option>
                        <option v-for="type in igdbTypeOptions" :key="type" :value="type">{{ type }}</option>
                    </select>
                </label>
                <label class="flex flex-col gap-1.5 text-xs text-gray-400">
                    Plataforma
                    <select v-model="igdbPlatformFilter" :disabled="isSearchingIGDB"
                        class="min-w-0 bg-[#252525] border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none">
                        <option :value="ALL">Todas</option>
                        <option v-for="plat in igdbPlatformOptions" :key="plat" :value="plat">{{ plat }}</option>
                    </select>
                </label>
            </div>

            <p role="status" class="text-xs text-gray-400">
                <template v-if="isSearchingIGDB">Buscando na IGDB...</template>
                <template v-else-if="!igdbGames.length">Nenhum jogo encontrado. Tente outro nome.</template>
                <template v-else>
                    Mostrando {{ filteredIGDBGames.length }} de {{ igdbGames.length }}
                    <button v-if="filteredIGDBGames.length < igdbGames.length" type="button" @click="clearIGDBFilters"
                        class="ml-2 cursor-pointer text-blue-400 hover:text-blue-300">Mostrar todos</button>
                </template>
            </p>

            <ul class="h-80 space-y-2 overflow-y-auto pr-1">
                <li v-for="game in filteredIGDBGames" :key="game.igdb_id">
                    <label
                        class="flex cursor-pointer items-center gap-3 rounded border border-gray-800 p-2 hover:border-gray-600 has-checked:border-blue-500 has-checked:bg-blue-900/20">
                        <input type="radio" name="igdb-group" :value="game" v-model="selectedIGDBGame"
                            class="h-4 w-4 flex-none cursor-pointer">
                        <img v-if="game.coverUrl" :src="game.coverUrl" alt="" loading="lazy"
                            referrerpolicy="no-referrer" class="h-14 w-10 flex-none rounded object-cover">
                        <span v-else class="h-14 w-10 flex-none rounded bg-gray-800"></span>
                        <span class="min-w-0 flex-1">
                            <span class="block text-sm font-medium text-gray-200">{{ game.name }}</span>
                            <span class="block text-xs text-gray-400">
                                {{ [releaseYear(game), game.game_type?.type, platformNames(game).join(', ')].filter(Boolean).join(' · ') }}
                            </span>
                        </span>
                        <span v-if="isCurrentGame(game)" class="pill blue-pill flex-none">Atual</span>
                    </label>
                </li>
            </ul>
        </div>

        <template #footer>
            <button type="button" @click="isIGDBModalOpen = false"
                class="cursor-pointer px-4 py-2 rounded text-xs font-medium text-gray-400 hover:bg-gray-800">Cancelar</button>
            <button type="button" @click="handleIGDBSelection()" :disabled="!selectedIGDBGame"
                class="cursor-pointer bg-blue-600 hover:bg-blue-500 disabled:cursor-default disabled:opacity-50 text-white px-5 py-2 rounded text-xs font-bold">
                Selecionar jogo
            </button>
        </template>
    </MyModal>
</template>
