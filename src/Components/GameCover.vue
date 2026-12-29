<script setup>
import { computed, ref, watch } from 'vue';
import IGDBService from '@/services/IGDBService';

const props = defineProps({
    game: { type: Object, required: true },
});

const resolvedUrl = ref('');
const failedUrls = ref(new Set());

// Tenta a capa original e, se ela falhar, a mesma imagem pelo proxy da API
const coverUrl = computed(() => {
    const url = props.game.urlImagem || resolvedUrl.value;
    return [url, IGDBService.getProxiedIgdbImageUrl(url)].find(x => x && !failedUrls.value.has(x));
});

watch(() => props.game._id, async (id) => {
    resolvedUrl.value = '';
    failedUrls.value = new Set();
    if (props.game.urlImagem) return;

    const data = await IGDBService.resolveGameCover(id);
    if (data?.urlImagem && props.game._id === id) resolvedUrl.value = data.urlImagem;
}, { immediate: true });
</script>

<template>
    <div class="overflow-hidden rounded-lg bg-[#1e1e1e]">
        <img v-if="coverUrl" :key="coverUrl" :src="coverUrl" alt="" loading="lazy" referrerpolicy="no-referrer"
            @error="failedUrls.add(coverUrl)" class="h-full w-full object-cover">
        <div v-else class="grid h-full w-full place-items-center text-gray-600">
            <i class="bi bi-controller text-2xl"></i>
        </div>
    </div>
</template>
