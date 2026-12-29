<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import PlayingComponent from '@/Components/PlayingComponent.vue';
import IGDBService from '@/services/IGDBService';

const props = defineProps({
    game: {
        type: Object, required: true
    },
    refreshToken: {
        type: Number, required: true
    },
    playing: {
        type: Boolean, required: false,
        default: true,
    },
});

const resolvedCover = ref('');
const overrideCover = ref('');
const triedProxy = ref(false);
const triedForceResolve = ref(false);
const imageFailed = ref(false);

const coverUrl = computed(() => {
    if (overrideCover.value) return overrideCover.value;

    return props.game?.fotos?.find(x => x.isCover === true)?.url
        || props.game?.urlImagem
        || resolvedCover.value
        || '';
});

const ensureCover = async () => {
    if (coverUrl.value || !props.game?._id) return;

    const data = await IGDBService.resolveGameCover(props.game._id);
    if (data?.urlImagem) {
        resolvedCover.value = data.urlImagem;
    }
};

const handleImageError = async () => {
    const currentUrl = coverUrl.value;

    if (!triedProxy.value && currentUrl) {
        const proxied = IGDBService.getProxiedIgdbImageUrl(currentUrl);
        if (proxied && proxied !== currentUrl) {
            triedProxy.value = true;
            overrideCover.value = proxied;
            return;
        }
    }

    if (!triedForceResolve.value && props.game?._id) {
        triedForceResolve.value = true;
        const data = await IGDBService.resolveGameCover(props.game._id, true);
        if (data?.urlImagem && data.urlImagem !== currentUrl) {
            triedProxy.value = false;
            overrideCover.value = data.urlImagem;
            return;
        }
    }

    imageFailed.value = true;
};

onMounted(ensureCover);
watch(() => props.game?._id, () => {
    resolvedCover.value = '';
    overrideCover.value = '';
    triedProxy.value = false;
    triedForceResolve.value = false;
    imageFailed.value = false;
    ensureCover();
});

</script>
<template>
    <router-link :to="'/biblioteca/' + game._id"
        class="bg-[#1a1a1a] rounded-xl overflow-hidden border  transition-colors group cursor-pointer"
        :class="props.playing && props.game?.isPlaying === true ? 'border-green-800 hover:border-green-500' : 'border-gray-800 hover:border-gray-500'">
        
        <div class="relative h-64 bg-[#121212]">
            <img v-if="coverUrl && !imageFailed" :src="coverUrl" :alt="props.game.titulo" loading="lazy" decoding="async" referrerpolicy="no-referrer" @error="handleImageError" class="w-full h-full object-cover">
            <div v-else class="w-full h-full flex items-center justify-center text-gray-700">
                <i class="bi bi-controller text-4xl"></i>
            </div>
            <div v-if="props.game.plataformaAdquirida.length > 0"
                class="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[10px] font-bold text-white border border-white/10">
                {{ props.game.plataformaAdquirida.join(',') }}
            </div>
        </div>

        <div class="p-4" >
            <h3 class="font-bold text-gray-100 truncate">{{ props.game.titulo }}</h3>

            <div v-if="props.playing" class="flex items-center justify-between mt-3 text-gray-500">

                <PlayingComponent :game="props.game" :key="props.refreshToken"></PlayingComponent>

                <div class="text-[11px] tracking-tighter font-semibold text-gray-400">
                    Tempo de jogo: {{ props.game.horasJogadas }}h
                </div>
                <div class="text-[11px] uppercase tracking-tighter font-semibold text-gray-400">
                    JRPG
                </div>
            </div>
        </div>
    </router-link>
</template>