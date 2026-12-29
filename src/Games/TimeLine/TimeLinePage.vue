<script setup>
import { computed, onMounted, ref } from 'vue';
import GamesService from '@/services/GamesService';
import GameCover from '@/Components/GameCover.vue';

const DAY_MS = 24 * 60 * 60 * 1000;

const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = now.getMonth();
// O lançamento é salvo à meia-noite UTC, então "hoje" usa a mesma base para contar os dias
const today = Date.UTC(currentYear, currentMonth, now.getDate());

const games = ref([]);
const isLoading = ref(true);
const hasError = ref(false);
const selectedYear = ref(currentYear);

const formatUTC = (date, options) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...options }).format(date);
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const monthNames = Array.from({ length: 12 }, (_, month) =>
    capitalize(formatUTC(Date.UTC(2000, month, 1), { month: 'long' })));

const upcoming = computed(() => games.value.filter(game => game.daysLeft >= 0));
const released = computed(() => games.value.filter(game => game.daysLeft < 0));
const nextGame = computed(() => upcoming.value[0] ?? null);

const summary = computed(() => {
    const total = upcoming.value.length;
    const parts = [total === 1 ? '1 jogo da wishlist por vir' : `${total} jogos da wishlist por vir`];
    if (released.value.length) {
        parts.push(released.value.length === 1 ? '1 já lançado' : `${released.value.length} já lançados`);
    }
    return parts.join(', ');
});

const firstYear = computed(() => Math.min(currentYear, ...games.value.map(game => game.year)));
const lastYear = computed(() => Math.max(currentYear, ...games.value.map(game => game.year)));

const months = computed(() => monthNames.map((name, month) => ({
    name,
    isCurrent: selectedYear.value === currentYear && month === currentMonth,
    games: games.value.filter(game => game.year === selectedYear.value && game.month === month),
})));
const yearIsEmpty = computed(() => months.value.every(month => !month.games.length));

const countdown = (daysLeft) => {
    if (daysLeft === 0) return 'É hoje';
    return daysLeft === 1 ? '1 dia' : `${daysLeft} dias`;
};

const loadGames = async () => {
    isLoading.value = true;
    hasError.value = false;

    const response = await GamesService.getTimelineGames();
    isLoading.value = false;

    if (!response) {
        hasError.value = true;
        return;
    }

    games.value = response
        .map(game => {
            const date = new Date(game.lancamento);
            return {
                ...game,
                year: date.getUTCFullYear(),
                month: date.getUTCMonth(),
                day: date.getUTCDate(),
                time: date.getTime(),
                daysLeft: Math.floor((date.getTime() - today) / DAY_MS),
            };
        })
        .sort((a, b) => a.time - b.time);

    // Abre no ano do próximo lançamento
    selectedYear.value = nextGame.value?.year ?? currentYear;
};

onMounted(loadGames);
</script>

<template>
    <div class="px-4 pb-10 pt-4 text-gray-100 sm:px-8 lg:px-12 lg:pt-5">
        <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
                <h1 class="text-3xl font-bold tracking-tight">Próximos lançamentos</h1>
                <p v-if="!isLoading && !hasError" class="mt-1 text-sm text-gray-400">{{ summary }}</p>
            </div>

            <div v-if="games.length" class="flex items-center gap-2">
                <button type="button" @click="selectedYear--" :disabled="selectedYear <= firstYear"
                    aria-label="Ano anterior"
                    class="button button-color cursor-pointer disabled:cursor-default disabled:opacity-40">
                    <i class="bi bi-chevron-left"></i>
                </button>
                <span class="w-16 text-center text-xl font-semibold tabular-nums" aria-live="polite">{{ selectedYear }}</span>
                <button type="button" @click="selectedYear++" :disabled="selectedYear >= lastYear"
                    aria-label="Próximo ano"
                    class="button button-color cursor-pointer disabled:cursor-default disabled:opacity-40">
                    <i class="bi bi-chevron-right"></i>
                </button>
            </div>
        </header>

        <p v-if="isLoading" role="status" class="text-gray-400">Carregando lançamentos...</p>

        <div v-else-if="hasError" role="alert" class="text-gray-300">
            <p>Não foi possível carregar os lançamentos.</p>
            <button type="button" @click="loadGames" class="button button-color mt-4 cursor-pointer">Tentar novamente</button>
        </div>

        <p v-else-if="!games.length"
            class="rounded-lg border border-dashed border-gray-700 px-4 py-16 text-center text-gray-400">
            Nenhum jogo da wishlist tem data de lançamento. Preencha a data no cadastro do jogo para vê-lo aqui.
        </p>

        <div v-else class="grid gap-10 xl:grid-cols-[minmax(260px,340px)_minmax(0,1fr)]">
            <aside class="grid content-start gap-6 sm:grid-cols-2 xl:grid-cols-1">
                <section aria-label="Próximo lançamento">
                    <h2 class="mb-2.5 text-sm text-gray-400">Próximo lançamento</h2>
                    <router-link v-if="nextGame" :to="{ name: 'GamePage', params: { id: nextGame._id } }"
                        class="group block no-underline">
                        <GameCover :game="nextGame" class="aspect-[4/5] w-full max-w-[200px] xl:max-w-none"></GameCover>
                        <h3 class="mt-4 text-2xl font-bold leading-tight text-gray-100 [overflow-wrap:anywhere] group-hover:text-blue-400">
                            {{ nextGame.titulo }}</h3>
                        <p class="mt-1 text-gray-400">
                            {{ capitalize(formatUTC(nextGame.time, { weekday: 'long' })) }},
                            {{ formatUTC(nextGame.time, { dateStyle: 'short' }) }}
                        </p>
                        <p class="mt-2 text-4xl font-bold tabular-nums text-gray-100">{{ countdown(nextGame.daysLeft) }}</p>
                    </router-link>
                    <p v-else class="text-gray-300">Nenhum lançamento futuro na wishlist.</p>
                </section>

                <section v-if="released.length" aria-label="Já lançados"
                    class="sm:max-xl:mt-7 xl:border-t xl:border-gray-800 xl:pt-4">
                    <h2 class="mb-2.5 text-sm text-green-400">Já lançados, ainda na wishlist</h2>
                    <ul class="scheme-dark max-h-80 space-y-2.5 overflow-y-auto">
                        <li v-for="game in released" :key="game._id">
                            <router-link :to="{ name: 'GamePage', params: { id: game._id } }"
                                class="group flex items-center gap-3 no-underline">
                                <GameCover :game="game" class="h-14 w-10 flex-none"></GameCover>
                                <span class="min-w-0">
                                    <span class="block truncate text-sm font-semibold text-gray-200 group-hover:text-blue-400">{{ game.titulo }}</span>
                                    <span class="block text-sm tabular-nums text-gray-400">{{ formatUTC(game.time, { dateStyle: 'short' }) }}</span>
                                </span>
                            </router-link>
                        </li>
                    </ul>
                </section>
            </aside>

            <section :aria-label="'Lançamentos de ' + selectedYear">
                <p v-if="yearIsEmpty" class="mb-4 text-gray-400">Nenhum lançamento da wishlist em {{ selectedYear }}.</p>

                <!-- No celular, os meses sem lançamento ficam ocultos -->
                <ol class="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    <li v-for="month in months" :key="month.name"
                        class="rounded-lg border p-3.5 2xl:min-h-[270px]"
                        :class="[
                            month.games.length ? 'bg-[#1c1c1c]' : 'max-sm:hidden',
                            month.isCurrent ? 'border-blue-500' : month.games.length ? 'border-gray-700' : 'border-gray-800',
                        ]">
                        <div class="flex items-center justify-between">
                            <h2 class="font-semibold" :class="month.games.length ? 'text-gray-100' : 'text-gray-500'">{{ month.name }}</h2>
                            <span v-if="month.isCurrent" class="text-xs text-blue-400">Mês atual</span>
                        </div>

                        <ul v-if="month.games.length" class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-3">
                            <li v-for="game in month.games" :key="game._id" class="max-w-[130px]">
                                <router-link :to="{ name: 'GamePage', params: { id: game._id } }"
                                    class="group block text-[13px] font-semibold leading-snug no-underline">
                                    <GameCover :game="game" class="mb-2 aspect-[4/5] w-full"
                                        :class="{ 'opacity-60': game.daysLeft < 0 }"></GameCover>
                                    <span class="block tabular-nums" :class="game.daysLeft < 0 ? 'text-green-400' : 'text-blue-400'">
                                        Dia {{ game.day }}<template v-if="game.daysLeft < 0">, lançado</template>
                                    </span>
                                    <span class="block text-gray-200 [overflow-wrap:anywhere] group-hover:text-blue-400">{{ game.titulo }}</span>
                                </router-link>
                            </li>
                        </ul>
                    </li>
                </ol>
            </section>
        </div>
    </div>
</template>
