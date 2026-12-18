<script setup>
import { onMounted, onUnmounted, ref } from "vue";

import ImageService from '@/services/ImageService';
import IGDBService from '@/services/IGDBService';

const props = defineProps(['gameId', 'igdbId']);
const emit = defineEmits(['image-added']);

const image = ref({
    gameId: '',
    url: '',
    isCover: false,
})

const images = ref([]);
const igdbImages = ref([]);
const isLoadingIgdb = ref(false);

const loadIgdbImages = async () => {
    if (!props.igdbId) return;

    try {
        isLoadingIgdb.value = true;
        const data = await IGDBService.getGameImages(props.igdbId, 't_720p');
        if (!data) return;

        const candidates = [];
        if (data.coverUrl) candidates.push({ url: data.coverUrl, label: 'Capa' });
        for (const art of data.artworks || []) {
            if (art.url) candidates.push({ url: art.url, label: 'Artwork' });
        }
        for (const shot of data.screenshots || []) {
            if (shot.url) candidates.push({ url: shot.url, label: 'Screenshot' });
        }
        igdbImages.value = candidates;
    } catch (error) {
        console.error('Erro ao buscar imagens da IGDB:', error);
    } finally {
        isLoadingIgdb.value = false;
    }
};

const addIgdbImage = async (url) => {
    image.value.url = url;
    await addImage();
};

const getImages = async () => {
    try {
        const response = await ImageService.getGameImages(props.gameId);

        if (!response)
        {
            console.log("Imagens não encontradas");
            return;
        }

        images.value = response;
    } catch (error) {
        alert(error);
    }
}

const addImage = async () => {
    if (image.value.url.trim() === '') {
        return;
    }

    try {
        image.value.gameId = props.gameId;

        if ((images.value?.length ?? 0) === 0) {
            image.value.isCover = true;
        } else {
            image.value.isCover = false;
        }

        const response = await ImageService.create(image.value);

        images.value.push(response.data);

        emit('image-added', {...image.value});
    } catch (error) {
        console.error("Erro ao adicionar imagem: ", error);
    } finally {
        //Limpar o campo após adicionar
        clearImageObject();
    }
}

const removeImage = async (foto) => {
    try {
        const response = await ImageService.delete(foto._id);

        // Remover a imagem da lista localmente
        const index = images.value.findIndex(f => f._id === foto._id);
        if (index !== -1) {
            images.value.splice(index, 1);
        }
    } catch (error) {
        console.error("Erro ao remover imagem: ", error);
    }
}

const clearImageObject = () => {
    image.value.gameId;
    image.value.url = '';
    image.value.isCover = false;
}

const handleImgError = (event) => {
    const img = event?.target;
    if (!img || img.dataset.proxied === '1') return;
    const proxied = IGDBService.getProxiedIgdbImageUrl(img.src);
    if (proxied && proxied !== img.src) {
        img.dataset.proxied = '1';
        img.src = proxied;
    }
};

onMounted(async () => {
    await getImages();
});

onUnmounted(() => {
    clearImageObject();
});
</script>

<template>
    <div class="space-y-4">
        <div class="flex items-center justify-between">
            <h3 class="text-xl font-semibold text-gray-400">Galeria</h3>
            <button v-if="props.igdbId" @click="loadIgdbImages()" :disabled="isLoadingIgdb"
                class="text-xs px-3 py-1 rounded bg-[#252525] border border-gray-700 text-gray-300 hover:border-blue-500 transition-all cursor-pointer">
                {{ isLoadingIgdb ? 'Buscando IGDB...' : 'Importar da IGDB' }}
            </button>
        </div>

        <div v-if="igdbImages.length > 0" class="space-y-2 p-3 rounded-lg bg-[#161616] border border-gray-800">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-gray-400">Imagens disponíveis na IGDB (clique para adicionar)</span>
                <button @click="igdbImages = []" class="text-xs text-gray-500 hover:text-gray-300">Fechar</button>
            </div>
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
                <button v-for="(item, idx) in igdbImages" :key="'igdb-img-' + idx" @click="addIgdbImage(item.url)"
                    class="relative aspect-video rounded overflow-hidden border border-gray-800 hover:border-blue-500 transition-all cursor-pointer group">
                    <img :src="item.url" :alt="item.label" referrerpolicy="no-referrer" @error="handleImgError" class="w-full h-full object-cover" />
                    <span class="absolute bottom-1 left-1 text-[10px] bg-black/70 text-gray-200 px-1.5 py-0.5 rounded">
                        {{ item.label }}
                    </span>
                </button>
            </div>
        </div>
        <div class="flex gap-3">
            <!-- <div class="w-7 h-7 rounded-full bg-gradient-to-tr from-orange-400 to-yellow-200 flex-shrink-0">
                    </div> -->
            <input type="text" v-model="image.url" placeholder="Add images to your gallery +"
                class="bg-transparent border-none outline-none text-sm text-gray-400 w-full placeholder:text-gray-700">
            <button class="button button-color cursor-pointer" @click="addImage()"><i class="bi bi-plus"></i></button>
        </div>

        <template v-for="foto in images">

            <div
                class="coverImage group relative aspect-video rounded-lg overflow-hidden border border-gray-800 bg-[#1e1e1e] cursor-pointer">
                <img :src="foto.url" referrerpolicy="no-referrer" @error="handleImgError" class=" w-full h-full object-cover transition-transform group-hover:scale-105" />

                <button @click="removeImage(foto)"
                    class="absolute top-2 right-2 p-1 bg-black/50 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                    <i class="bi bi-trash text-red-400"></i>
                </button>
            </div>
        </template>
    </div>
</template>

<style>
.coverImage {
    max-height: 500px;
    max-width: 500px;
}
</style>