<script setup>
import { useRoute } from 'vue-router';
import { computed, ref, onMounted } from 'vue';

import statusGameplay from "@/Helpers/StatusGameplayEnum";
import statusCompra from "@/Helpers/StatusCompraEnum";

import GamesService from '@/services/GamesService';
import ImageService from '@/services/ImageService';
import IGDBService from '@/services/IGDBService';

import ComentaryComponent from "@/Components/ComentaryComponent.vue";
import GaleryComponent from '@/Components/GaleryComponent.vue';
import PlayingComponent from '@/Components/PlayingComponent.vue';

const route = useRoute();

// Quem veio da biblioteca volta para ela com os mesmos filtros
const previousUrl = window.history.state?.back;
const libraryUrl = previousUrl?.startsWith('/biblioteca?') ? previousUrl : '/biblioteca';

const game = ref(null);
const images = ref([]);
const isLoading = ref(true);
const isSaving = ref(false);
const errorMessage = ref('');

const statusOptions = Object.keys(statusGameplay);

const statusColors = {
    'blue-pill': 'text-blue-400',
    'green-pill': 'text-green-400',
    'red-pill': 'text-red-400',
};

const statusColor = computed(() => statusColors[statusGameplay[game.value?.status]] ?? 'text-gray-400');
const compraPill = computed(() => statusCompra[game.value?.statusCompra] ?? 'gray-pill');

const midias = computed(() => [
    game.value?.midiaFisica && 'Física',
    game.value?.midiaDigital && 'Digital',
].filter(Boolean).join(' e '));

// A data é salva à meia-noite UTC; sem o timeZone ela apareceria um dia antes no Brasil.
const lancamento = computed(() => game.value?.lancamento
    ? new Date(game.value.lancamento).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
    : '');

// URLs que falharam ao carregar, ou que não servem de banner por serem verticais
const brokenUrls = ref(new Set());
const rejectedBanners = ref(new Set());

const withProxies = (urls) => urls
    .filter(Boolean)
    .flatMap(url => [url, IGDBService.getProxiedIgdbImageUrl(url)])
    .filter(url => url && !brokenUrls.value.has(url));

const coverUrl = computed(() => withProxies([
    game.value?.urlImagem,
    images.value.find(foto => foto.isCover)?.url,
])[0]);

const bannerUrl = computed(() => withProxies(
    images.value.map(foto => foto.url.replace('/t_720p/', '/t_1080p/'))
).find(url => !rejectedBanners.value.has(url)));

const handleBannerLoad = (event) => {
    const { naturalWidth, naturalHeight } = event.target;
    if (naturalHeight > naturalWidth) rejectedBanners.value.add(bannerUrl.value);
};

const updateGame = async (changes) => {
    if (isSaving.value) return;

    const previous = Object.fromEntries(Object.keys(changes).map(key => [key, game.value[key]]));

    isSaving.value = true;
    errorMessage.value = '';
    Object.assign(game.value, changes);

    const response = await GamesService.update(game.value._id, changes);
    if (!response) {
        Object.assign(game.value, previous);
        errorMessage.value = 'Não foi possível salvar a alteração. Tente novamente.';
    }
    isSaving.value = false;
};

const ensureCover = async () => {
    if (!game.value || coverUrl.value) return;

    const data = await IGDBService.resolveGameCover(game.value._id);
    if (data?.urlImagem) game.value.urlImagem = data.urlImagem;
    if (data?.igdb_id) game.value.igdb_id = data.igdb_id;
};

onMounted(async () => {
    const id = route.params.id;
    const [gameData, gameImages] = await Promise.all([
        GamesService.getById(id),
        ImageService.getGameImages(id),
    ]);

    game.value = gameData ?? null;
    images.value = gameImages ?? [];
    isLoading.value = false;

    await ensureCover();
});
</script>

<template>
    <!-- Margens negativas anulam o respiro do App.vue para o banner encostar nas bordas -->
    <div class="relative -ml-4 -mt-20 min-h-screen bg-[#121212] text-gray-100 lg:ml-0 lg:-mt-4">
        <div v-if="bannerUrl" class="absolute inset-x-0 top-0 h-[430px] overflow-hidden" aria-hidden="true">
            <img :key="bannerUrl" :src="bannerUrl" alt="" referrerpolicy="no-referrer" @load="handleBannerLoad"
                @error="brokenUrls.add(bannerUrl)" class="h-full w-full object-cover object-[50%_25%]">
            <div class="absolute inset-0 bg-linear-to-b from-[#121212]/20 via-[#121212]/50 to-[#121212]"></div>
        </div>

        <div class="relative px-4 pb-12 pt-4 sm:px-8 lg:px-12 lg:pt-7">
            <router-link :to="libraryUrl"
                class="button button-color ml-14 gap-2 no-underline lg:ml-0">
                <i class="bi bi-arrow-left"></i>Biblioteca
            </router-link>

            <p v-if="isLoading" role="status" class="mt-16 text-gray-400">Carregando jogo...</p>
            <p v-else-if="!game" role="alert" class="mt-16 text-gray-300">
                Não foi possível carregar este jogo. Volte à biblioteca e tente novamente.
            </p>

            <template v-else>
                <header class="flex flex-col gap-6 sm:flex-row sm:items-end lg:gap-9"
                    :class="bannerUrl ? 'mt-24 lg:mt-28' : 'mt-8'">
                    <div class="aspect-[3/4] w-36 flex-none overflow-hidden rounded-lg bg-[#1e1e1e] shadow-2xl sm:w-44 lg:w-56">
                        <img v-if="coverUrl" :src="coverUrl" :alt="'Capa de ' + game.titulo"
                            referrerpolicy="no-referrer" @error="brokenUrls.add(coverUrl)"
                            class="h-full w-full object-cover">
                        <div v-else class="grid h-full place-items-center text-gray-600">
                            <i class="bi bi-controller text-5xl"></i>
                        </div>
                    </div>

                    <div class="min-w-0 flex-1">
                        <h1 class="text-balance text-3xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl xl:text-5xl"
                            :class="{ 'title-shadow': bannerUrl }">{{ game.titulo }}</h1>

                        <div class="mt-4 flex flex-wrap items-center gap-2.5">
                            <span v-for="plat in game.plataformaAdquirida" :key="plat"
                                class="rounded border border-gray-700 bg-[#2a2a2a] px-2 py-0.5 text-xs font-semibold text-gray-200">
                                {{ plat }}
                            </span>
                            <span class="pill" :class="compraPill">{{ game.statusCompra }}</span>
                            <PlayingComponent :game="game"></PlayingComponent>
                        </div>

                        <div class="mt-6 flex flex-wrap items-end justify-between gap-6">
                            <dl class="flex flex-wrap gap-x-12 gap-y-4">
                                <div class="flex flex-col-reverse">
                                    <dt class="text-sm text-gray-400">Horas jogadas</dt>
                                    <dd class="text-2xl font-semibold tabular-nums">{{ game.horasJogadas || 0 }} h</dd>
                                </div>
                                <div v-if="midias" class="flex flex-col-reverse">
                                    <dt class="text-sm text-gray-400">Mídia</dt>
                                    <dd class="text-2xl font-semibold">{{ midias }}</dd>
                                </div>
                                <div v-if="lancamento" class="flex flex-col-reverse">
                                    <dt class="text-sm text-gray-400">Lançamento</dt>
                                    <dd class="text-2xl font-semibold tabular-nums">{{ lancamento }}</dd>
                                </div>
                            </dl>

                            <div class="flex items-center gap-2">
                                <div class="relative">
                                    <i class="bi bi-circle-fill pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[9px]"
                                        :class="statusColor"></i>
                                    <select :value="game.status" :disabled="isSaving" aria-label="Status do jogo"
                                        @change="updateGame({ status: $event.target.value })"
                                        class="h-10 cursor-pointer appearance-none rounded-lg border border-gray-700 bg-[#222] pl-8 pr-9 text-sm font-medium text-gray-200 hover:bg-[#333]">
                                        <option v-for="st in statusOptions" :key="st" :value="st">{{ st }}</option>
                                    </select>
                                    <i class="bi bi-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400"></i>
                                </div>
                                <button type="button" @click="updateGame({ favorito_flag: !game.favorito_flag })"
                                    :disabled="isSaving" :aria-pressed="!!game.favorito_flag" aria-label="Favorito"
                                    title="Favorito" class="flag-button"
                                    :class="game.favorito_flag ? 'text-yellow-400' : 'text-gray-400'">
                                    <i class="bi" :class="game.favorito_flag ? 'bi-star-fill' : 'bi-star'"></i>
                                </button>
                                <button type="button" @click="updateGame({ namorada_flag: !game.namorada_flag })"
                                    :disabled="isSaving" :aria-pressed="!!game.namorada_flag" aria-label="Área Namorada"
                                    title="Área Namorada" class="flag-button"
                                    :class="game.namorada_flag ? 'text-pink-500' : 'text-gray-400'">
                                    <i class="bi" :class="game.namorada_flag ? 'bi-heart-fill' : 'bi-heart'"></i>
                                </button>
                            </div>
                        </div>
                        <p v-if="errorMessage" role="alert" class="mt-3 text-sm text-red-400">{{ errorMessage }}</p>
                    </div>
                </header>

                <div class="mt-11 grid gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(320px,460px)]">
                    <section aria-label="Galeria">
                        <GaleryComponent v-model:images="images" :game-id="game._id" :igdb-id="game.igdb_id"
                            :titulo="game.titulo"></GaleryComponent>
                    </section>
                    <section aria-label="Comentários">
                        <ComentaryComponent :game-id="game._id"></ComentaryComponent>
                    </section>
                </div>
            </template>
        </div>
    </div>
</template>

<style scoped>
.title-shadow {
    text-shadow: 0 2px 16px rgb(0 0 0 / 0.6);
}

.flag-button {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 1px solid #364153;
    border-radius: 8px;
    background: #222;
    cursor: pointer;
}

.flag-button:hover {
    background: #333;
}
</style>
