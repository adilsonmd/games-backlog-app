<script setup>
import { onMounted, ref } from 'vue';
import { getPlayingNow, isSameGame } from '@/services/PresenceService';

const props = defineProps({
    game: {
        type: Object,
        required: true
    }
});

const isLoadingGame = ref(true);

onMounted(async () => {
    const playing = await getPlayingNow();
    props.game.isPlaying = playing.some(item => isSameGame(props.game, item));
    isLoadingGame.value = false;
});

</script>
<template>
    <template v-if="game">
        <div v-if="isLoadingGame" class="flex items-center gap-1.5">
            <i class="bi bi-three-dots text-gray-500"></i>
            <span class="text-[12px] text-gray-500">Loading</span>
        </div>
        <div v-else-if="game.isPlaying" class="flex items-center gap-1.5">
            <i class="bi bi-play text-green-600"></i>
            <span class="text-[12px] text-green-600">Jogando Agora</span>
        </div>
        <div v-else class="flex items-center gap-1.5">
            <i class="bi bi-pause text-gray-500"></i>
            <span class="text-[12px]">Em espera</span>
        </div>
    </template>
</template>
