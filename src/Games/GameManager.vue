<script setup>

import { onBeforeRouteUpdate, useRoute, useRouter } from "vue-router";
import { ref, onMounted, } from "vue";
import GamesService from '@/services/GamesService';
import Pagination from "@/Components/Pagination.vue"
import LoadingOverlay from "@/Components/LoadingOverlay.vue";
import CreateGame from "./GameManager/CreateGame.vue";
import TableRoot from "@/Components/TableRoot.vue";

const route = useRoute();
const router = useRouter();

const listOfGames = ref([]);
const isLoading = ref(true);

const query = ref({
    limit: 25,
    page: 0,
    totalCount: 0,
    lastPage: false,
    orderby: 'titulo',
    direction: 'asc',
    search: '',
    midia: '',
    status: '',
    statusCompra: '',
});

const table = ref([
    { field: 'titulo', fieldName: 'Titulo', sort: true, direction: 'asc' },
    { field: 'status', fieldName: 'Status', sort: false, direction: 'asc' },
    { field: 'statusCompra', fieldName: 'Status Compra', sort: false, direction: 'asc' },
    { field: 'plataformaAdquirida', fieldName: 'Plataformas', sort: false, direction: 'asc' },
    { field: '', fieldName: 'Ações', isAction: true  },

]);

const Modal = ref({
    isOpen: false,
    mode: 'create',
    title: 'Criar Jogo',
});

const gameId = ref(null);
const newGame = ref({
    psn_id: null,
    steam_id: null,
    titulo: '',
    status: 'Backlog',
    statusCompra: 'Wishlist',
    plataformaAdquirida: [],
    midiaDigital: false,
    midiaFisica: false,
    horasJogadas: 0,
});

// Se o usuário ordenar ou paginar rápido, só a última resposta vale
let lastRequest = 0;

const fetchGames = async () => {
    const request = ++lastRequest;

    try {
        isLoading.value = true;

        const { games, queryReturn } = await GamesService.getAll(query.value);
        if (request !== lastRequest) return;

        listOfGames.value = games;
        query.value = queryReturn;
    } catch (erro) {
        console.log("Erro no manager: ", erro);
    }
    finally {
        if (request === lastRequest) isLoading.value = false;
    }
}

const PAGE_SIZES = [25, 50, 100];
const TEXT_FILTERS = ['search', 'midia', 'statusCompra', 'status'];

/**
 * Filtros da tela no formato da URL. Os que estão vazios ficam de fora.
 */
const getRouteQuery = () => {
    const { page, limit, orderby, direction } = query.value;
    const filters = TEXT_FILTERS
        .filter(name => query.value[name])
        .map(name => [name, query.value[name]]);

    return { page, limit, orderby, direction, ...Object.fromEntries(filters) };
}

/**
 * Preenche os filtros da tela com o que está na URL
 */
const applyRouteQuery = (routeQuery) => {
    const text = (name) => typeof routeQuery[name] === 'string' ? routeQuery[name] : '';
    const page = Number(text('page'));
    const limit = Number(text('limit'));

    query.value.page = Number.isInteger(page) && page > 0 ? page : 0;
    query.value.limit = PAGE_SIZES.includes(limit) ? limit : PAGE_SIZES[0];
    query.value.orderby = text('orderby') || 'titulo';
    query.value.direction = text('direction') === 'desc' ? 'desc' : 'asc';
    TEXT_FILTERS.forEach(name => { query.value[name] = text(name); });

    // Seta de ordenação no cabeçalho da tabela
    table.value.filter(col => !col.isAction).forEach(col => {
        col.sort = col.field === query.value.orderby;
        col.direction = col.sort ? query.value.direction : 'asc';
    });
}

// Mudou a URL (filtro novo, voltar ou avançar do navegador): busca com os filtros dela
onBeforeRouteUpdate((to) => {
    applyRouteQuery(to.query);
    fetchGames();
});

const callListOfGames = async () => {
    // Quando a URL não muda, o vue-router devolve uma falha e não dispara o onBeforeRouteUpdate
    const unchanged = await router.push({ path: route.path, query: getRouteQuery() });
    if (unchanged) await fetchGames();
}

const search = async (search) => {
    query.value.search = search;
    // O resultado novo pode ter menos páginas que a atual
    query.value.page = 0;
    await callListOfGames();
}

const closeModal = () => {
    Modal.value.isOpen = false;
}

const createGame = async (gameData) => {
    try {
        isLoading.value = true;

       
        await GamesService.create(gameData);

        // Reset form
        newGame.value = {
            psn_id: null,
            steam_id: null,
            titulo: '',
            plataformaAdquirida: [],
            midiaDigital: false,
            midiaFisica: false,
            horasJogadas: 0,
        };

        closeModal();

        // Refresh list
        await callListOfGames();
    } catch (erro) {
        console.log("Erro ao criar jogo: ", erro);
    }
    finally {
        isLoading.value = false;
    }
}

const editGame = async (gameData) => {
    try {
        isLoading.value = true;
        await GamesService.update(gameData._id, gameData);

        closeModal();
        // Refresh list
        await callListOfGames();
    } catch (erro) {
        console.log("Erro ao editar jogo: ", erro);
    }
    finally {
        isLoading.value = false;
    }
}

const openCreate = () => {
    Modal.value.mode = 'create';
    gameId.value = null;
    Modal.value.isOpen = true;
}
const openEdit = (game) => {
    Modal.value.mode = 'edit';

    gameId.value = game._id;
    Modal.value.isOpen = true;
}

const handleSort = () => {
    let obj = table.value.find(x => x.sort == true);

    if (!obj) {
        return;
    }

    query.value.orderby = obj.field;
    query.value.direction = obj.direction;
    
    callListOfGames();
}

// Chamada para remover o jogo do sistema
const removeGame = async (gameId) => {
    const response = await GamesService.remove(gameId);

    callListOfGames();
}

onMounted(async () => {
    applyRouteQuery(route.query);
    await fetchGames();
});

</script>
<template>
    <div class="p-4">
        <LoadingOverlay :is-loading="isLoading"></LoadingOverlay>

        <CreateGame :is-open="Modal.isOpen" :mode="Modal.mode" :gameId="gameId" @close="closeModal"
            @create-game="(game) => createGame(game)" @edit-game="(game) => editGame(game)"></CreateGame>

        <div class="flex items-center justify-between mb-4">

            <h2 class="text-2xl font-bold mb-4">Games</h2>
            <button @click="openCreate()"
                class="flex items-center gap-2 bg-[#252525] hover:bg-[#323232] text-gray-300 px-3 py-1.5 rounded border border-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-xs font-medium">
                <i class="bi bi-plus"></i>Adicionar jogo
            </button>
        </div>

        <Pagination :query="query" @pagination-changed="callListOfGames" @search="search"></Pagination>


        <TableRoot 
            :data="listOfGames"
            :table="table" 
            :is-loading="isLoading"
            @edit-game="(game) => openEdit(game)" 
            @sort-changed="handleSort"
            @remove-game="(game) => removeGame(game)"
            >
        </TableRoot>
    </div>
</template>