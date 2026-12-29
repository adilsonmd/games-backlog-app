<script setup>
import { computed, nextTick, onMounted, ref } from "vue";

import ImageService from '@/services/ImageService';
import IGDBService from '@/services/IGDBService';

const props = defineProps(['gameId', 'igdbId', 'titulo']);
const emit = defineEmits(['image-added']);

// Opcional: se a página já carregou as imagens, ela passa a lista por v-model:images.
const images = defineModel('images');

const errorMessage = ref('');

// Adicionar por URL
const urlFormOpen = ref(false);
const urlInput = ref(null);
const newUrl = ref('');
const isSaving = ref(false);

// Importar da IGDB
const importOpen = ref(false);
const isLoadingIgdb = ref(false);
const importMessage = ref('');
const igdbImages = ref([]);
const igdbGames = ref([]);

const savedUrls = computed(() => new Set((images.value ?? []).map(foto => foto.url)));

const normalizeTitle = (title) => (title ?? '').replace(/[™®©]/g, '').trim().toLowerCase();

const releaseYear = (igdbGame) => igdbGame.first_release_date
    ? new Date(igdbGame.first_release_date * 1000).getUTCFullYear()
    : '';

const showIgdbImages = (data) => {
    const candidates = [];
    if (data?.coverUrl) candidates.push({ url: data.coverUrl, label: 'Capa' });
    for (const art of data?.artworks || []) {
        if (art.url) candidates.push({ url: art.url, label: 'Artwork' });
    }
    for (const shot of data?.screenshots || []) {
        if (shot.url) candidates.push({ url: shot.url, label: 'Screenshot' });
    }

    igdbGames.value = [];
    igdbImages.value = candidates;
    importMessage.value = candidates.length ? '' : 'A IGDB não tem imagens deste jogo.';
};

const closeImport = () => {
    importOpen.value = false;
    igdbImages.value = [];
    igdbGames.value = [];
    importMessage.value = '';
};

const openImport = async () => {
    closeImport();
    importOpen.value = true;
    isLoadingIgdb.value = true;

    try {
        if (props.igdbId) {
            const data = await IGDBService.getGameImages(props.igdbId, 't_720p');
            if (data) showIgdbImages(data);
            else importMessage.value = 'Não foi possível buscar as imagens na IGDB. Tente novamente.';
            return;
        }

        // Jogo sem vínculo com a IGDB: procura pelo título e, na dúvida, deixa o usuário escolher.
        const results = await IGDBService.searchGame(props.titulo, 10, 't_720p');
        const exact = results.filter(g => normalizeTitle(g.name) === normalizeTitle(props.titulo));

        if (exact.length === 1) showIgdbImages(exact[0]);
        else if (results.length) igdbGames.value = results;
        else importMessage.value = `Nenhum jogo encontrado na IGDB para "${props.titulo}".`;
    } finally {
        isLoadingIgdb.value = false;
    }
};

const getImages = async () => {
    images.value = await ImageService.getGameImages(props.gameId) ?? [];
};

const addImage = async (url) => {
    if (!url || isSaving.value || savedUrls.value.has(url)) return false;

    isSaving.value = true;
    errorMessage.value = '';

    const image = {
        gameId: props.gameId,
        url,
        isCover: (images.value?.length ?? 0) === 0,
    };

    const response = await ImageService.create(image);
    isSaving.value = false;

    if (!response?.data) {
        errorMessage.value = 'Não foi possível adicionar a imagem. Tente novamente.';
        return false;
    }

    images.value = [...(images.value ?? []), response.data];
    emit('image-added', image);
    return true;
};

const toggleUrlForm = async () => {
    urlFormOpen.value = !urlFormOpen.value;
    if (urlFormOpen.value) {
        await nextTick();
        urlInput.value?.focus();
    }
};

const submitUrl = async () => {
    const url = newUrl.value.trim();
    if (savedUrls.value.has(url)) {
        errorMessage.value = 'Esta imagem já está na galeria.';
        return;
    }
    if (await addImage(url)) {
        newUrl.value = '';
        urlFormOpen.value = false;
    }
};

const removeImage = async (foto) => {
    if (!confirm('Remover esta imagem da galeria?')) return;

    errorMessage.value = '';
    const response = await ImageService.delete(foto._id);

    if (!response) {
        errorMessage.value = 'Não foi possível remover a imagem. Tente novamente.';
        return;
    }
    images.value = images.value.filter(f => f._id !== foto._id);
};

const handleImgError = (event) => {
    const img = event?.target;
    if (!img || img.dataset.proxied === '1') return;
    const proxied = IGDBService.getProxiedIgdbImageUrl(img.src);
    if (proxied && proxied !== img.src) {
        img.dataset.proxied = '1';
        img.src = proxied;
    }
};

onMounted(() => {
    if (images.value === undefined) getImages();
});
</script>

<template>
    <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <h3 class="text-xl font-semibold text-gray-100">
                Galeria
                <span v-if="images?.length" class="ml-1 text-base font-normal text-gray-400">{{ images.length }}</span>
            </h3>
            <div class="flex flex-wrap gap-2">
                <button type="button" @click="toggleUrlForm" :aria-expanded="urlFormOpen"
                    class="button button-color gap-2 cursor-pointer">
                    <i class="bi bi-link-45deg"></i>Adicionar por URL
                </button>
                <button type="button" @click="openImport" :disabled="isLoadingIgdb"
                    class="button gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer">
                    <i class="bi bi-cloud-arrow-down"></i>{{ isLoadingIgdb ? 'Buscando...' : 'Importar da IGDB' }}
                </button>
            </div>
        </div>

        <form v-if="urlFormOpen" @submit.prevent="submitUrl" class="flex gap-2">
            <input ref="urlInput" type="url" v-model="newUrl" required aria-label="URL da imagem"
                placeholder="https://exemplo.com/imagem.jpg"
                class="min-w-0 flex-1 rounded-md border border-gray-700 bg-[#1a1a1a] px-3 py-2 text-sm text-gray-200 outline-none placeholder:text-gray-500 focus:border-blue-500">
            <button type="submit" :disabled="isSaving" class="button button-color cursor-pointer">Adicionar</button>
        </form>

        <p v-if="errorMessage" role="alert" class="text-sm text-red-400">{{ errorMessage }}</p>

        <div v-if="importOpen" class="space-y-3 rounded-lg border border-gray-800 bg-[#1a1a1a] p-4">
            <div class="flex items-center justify-between gap-3">
                <span class="text-sm font-medium text-gray-300" role="status">
                    <template v-if="isLoadingIgdb">Buscando na IGDB...</template>
                    <template v-else-if="importMessage">{{ importMessage }}</template>
                    <template v-else-if="igdbGames.length">Qual destes é o jogo?</template>
                    <template v-else>Clique nas imagens que deseja adicionar</template>
                </span>
                <button type="button" @click="closeImport"
                    class="cursor-pointer text-sm text-gray-400 hover:text-gray-200">Fechar</button>
            </div>

            <ul v-if="igdbGames.length" class="max-h-80 divide-y divide-gray-800 overflow-y-auto">
                <li v-for="item in igdbGames" :key="item.igdb_id">
                    <button type="button" @click="showIgdbImages(item)"
                        class="flex w-full cursor-pointer items-center gap-3 rounded px-2 py-2 text-left hover:bg-gray-800">
                        <img v-if="item.coverUrl" :src="item.coverUrl" alt="" referrerpolicy="no-referrer"
                            @error="handleImgError" class="h-14 w-10 flex-none rounded object-cover">
                        <span v-else class="h-14 w-10 flex-none rounded bg-gray-800"></span>
                        <span class="text-sm text-gray-200">{{ item.name }}</span>
                        <span class="ml-auto text-sm text-gray-400">{{ releaseYear(item) }}</span>
                    </button>
                </li>
            </ul>

            <div v-if="igdbImages.length" class="import-grid max-h-[28rem] overflow-y-auto">
                <button v-for="item in igdbImages" :key="item.url" type="button" @click="addImage(item.url)"
                    :disabled="isSaving || savedUrls.has(item.url)"
                    class="relative aspect-video cursor-pointer overflow-hidden rounded border border-gray-800 hover:border-blue-500 disabled:cursor-default disabled:hover:border-gray-800">
                    <img :src="item.url" :alt="item.label" loading="lazy" referrerpolicy="no-referrer"
                        @error="handleImgError" class="h-full w-full object-cover"
                        :class="{ 'opacity-40': savedUrls.has(item.url) }">
                    <span class="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-xs text-gray-200">
                        <template v-if="savedUrls.has(item.url)"><i class="bi bi-check"></i> Adicionada</template>
                        <template v-else>{{ item.label }}</template>
                    </span>
                </button>
            </div>
        </div>

        <div v-if="images?.length" class="gallery-grid">
            <div v-for="foto in images" :key="foto._id"
                class="gallery-item relative aspect-video overflow-hidden rounded-lg bg-[#1e1e1e]">
                <a :href="foto.url" target="_blank" rel="noopener noreferrer" aria-label="Abrir imagem em nova aba">
                    <img :src="foto.url" alt="" loading="lazy" referrerpolicy="no-referrer" @error="handleImgError"
                        class="h-full w-full object-cover">
                </a>
                <button type="button" @click="removeImage(foto)" aria-label="Remover imagem"
                    class="gallery-remove absolute right-2 top-2 grid h-9 w-9 cursor-pointer place-items-center rounded-lg bg-black/70 text-red-400 hover:bg-black">
                    <i class="bi bi-trash"></i>
                </button>
            </div>
        </div>
        <p v-else-if="images && !importOpen"
            class="rounded-lg border border-dashed border-gray-700 px-4 py-12 text-center text-sm text-gray-400">
            Nenhuma imagem ainda. Importe da IGDB ou adicione por URL.
        </p>
    </div>
</template>

<style scoped>
.gallery-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
    gap: 14px;
}

.import-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 8px;
}

/* Com mouse, a lixeira só aparece ao passar sobre a imagem; no toque fica sempre visível. */
@media (hover: hover) {
    .gallery-remove {
        opacity: 0;
        transition: opacity 150ms ease;
    }

    .gallery-item:hover .gallery-remove,
    .gallery-remove:focus-visible {
        opacity: 1;
    }
}
</style>
