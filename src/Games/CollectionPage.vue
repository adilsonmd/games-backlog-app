<script setup>
import { ref, computed, onMounted } from "vue";
import MyModal from "@/Components/MyModal.vue";
import ProgressBar from "@/Components/ProgressBar.vue";
import ColecaoService from "@/services/ColecaoService";
import GamesService from "@/services/GamesService";
import statusGameplay from "@/Helpers/StatusGameplayEnum";

// State
const collections = ref([]);
const isLoading = ref(true);
const filterText = ref("");

// Notification Toast
const notification = ref({
    show: false,
    message: "",
    type: "success" // 'success' | 'error' | 'info'
});

const showNotification = (message, type = "success") => {
    notification.value = { show: true, message, type };
    setTimeout(() => {
        notification.value.show = false;
    }, 3500);
};

// Modal: Create Collection
const createModal = ref({
    isOpen: false,
    nome: ""
});

// Modal: Edit Collection Name
const editModal = ref({
    isOpen: false,
    id: null,
    nome: ""
});

// Modal: Delete Collection
const deleteModal = ref({
    isOpen: false,
    id: null,
    nome: ""
});

// Modal: Add Game to Collection
const addGameModal = ref({
    isOpen: false,
    collection: null,
    search: "",
    isLoading: false,
    gameList: []
});

let searchDebounceTimer = null;

// Helpers & Calculations
const calculateProgress = (games) => {
    if (!games || games.length === 0) return 0;
    const finished = games.filter(g => g && g.status === "Finalizado").length;
    return Math.round((finished / games.length) * 100);
};

const getFinishedCount = (games) => {
    if (!games) return 0;
    return games.filter(g => g && g.status === "Finalizado").length;
};

const getStatusPillClass = (status) => {
    if (!status) return "gray-pill";
    return statusGameplay[status] || "gray-pill";
};

const getGameCover = (game) => {
    if (!game) return "";
    if (game.fotos && Array.isArray(game.fotos)) {
        const cover = game.fotos.find(f => f.isCover === true);
        if (cover?.url) return cover.url;
    }
    return game.urlImagem || "";
};

// Load Collections
const loadCollections = async () => {
    try {
        isLoading.value = true;
        const data = await ColecaoService.getAll();
        
        // Preserve open/collapse state when reloading
        const previousStateMap = new Map();
        collections.value.forEach(c => {
            previousStateMap.set(c._id, c.isExpanded);
        });

        collections.value = (data || []).map(c => {
            const games = Array.isArray(c.games) ? c.games : [];
            return {
                ...c,
                games,
                progresso: calculateProgress(games),
                isExpanded: previousStateMap.has(c._id) ? previousStateMap.get(c._id) : false
            };
        });
    } catch (error) {
        console.error("Erro ao carregar coleções:", error);
        showNotification("Não foi possível carregar as coleções.", "error");
    } finally {
        isLoading.value = false;
    }
};

// Toggle Collection Expand/Collapse
const toggleExpand = (item) => {
    item.isExpanded = !item.isExpanded;
};

const expandAll = () => {
    collections.value.forEach(c => { c.isExpanded = true; });
};

const collapseAll = () => {
    collections.value.forEach(c => { c.isExpanded = false; });
};

// Filtered Collections
const filteredCollections = computed(() => {
    if (!filterText.value.trim()) return collections.value;
    const q = filterText.value.toLowerCase().trim();
    return collections.value.filter(c => c.nome?.toLowerCase().includes(q));
});

// Statistics
const stats = computed(() => {
    const totalCollections = collections.value.length;
    let totalGames = 0;
    let totalCompleted = 0;

    collections.value.forEach(c => {
        if (c.games) {
            totalGames += c.games.length;
            totalCompleted += getFinishedCount(c.games);
        }
    });

    const completionRate = totalGames > 0 ? Math.round((totalCompleted / totalGames) * 100) : 0;
    return { totalCollections, totalGames, totalCompleted, completionRate };
});

// Create Collection
const openCreateModal = () => {
    createModal.value = {
        isOpen: true,
        nome: ""
    };
};

const handleCreateCollection = async () => {
    const nome = createModal.value.nome.trim();
    if (!nome) {
        showNotification("Digite um nome para a coleção.", "info");
        return;
    }

    try {
        const response = await ColecaoService.create({
            nome,
            games: []
        });

        createModal.value.isOpen = false;
        showNotification(`Coleção "${nome}" criada com sucesso!`);
        await loadCollections();

        // Automatically expand the newly created collection
        if (response && response._id) {
            const found = collections.value.find(c => c._id === response._id);
            if (found) found.isExpanded = true;
        }
    } catch (error) {
        console.error("Erro ao criar coleção:", error);
        showNotification("Erro ao criar coleção.", "error");
    }
};

// Edit Collection
const openEditModal = (collection, event) => {
    if (event) event.stopPropagation();
    editModal.value = {
        isOpen: true,
        id: collection._id,
        nome: collection.nome
    };
};

const handleUpdateCollection = async () => {
    const nome = editModal.value.nome.trim();
    if (!nome) {
        showNotification("O nome da coleção não pode ficar vazio.", "info");
        return;
    }

    try {
        await ColecaoService.update(editModal.value.id, { nome });
        
        const local = collections.value.find(c => c._id === editModal.value.id);
        if (local) local.nome = nome;

        editModal.value.isOpen = false;
        showNotification("Coleção renomeada com sucesso!");
    } catch (error) {
        console.error("Erro ao renomear coleção:", error);
        showNotification("Erro ao renomear coleção.", "error");
    }
};

// Delete Collection
const openDeleteModal = (collection, event) => {
    if (event) event.stopPropagation();
    deleteModal.value = {
        isOpen: true,
        id: collection._id,
        nome: collection.nome
    };
};

const handleDeleteCollection = async () => {
    try {
        await ColecaoService.delete(deleteModal.value.id);
        collections.value = collections.value.filter(c => c._id !== deleteModal.value.id);
        deleteModal.value.isOpen = false;
        showNotification("Coleção removida com sucesso!");
    } catch (error) {
        console.error("Erro ao excluir coleção:", error);
        showNotification("Erro ao excluir coleção.", "error");
    }
};

// Add Game Modal & Search Database
const openAddGameModal = async (collection, event) => {
    if (event) event.stopPropagation();
    addGameModal.value = {
        isOpen: true,
        collection,
        search: "",
        isLoading: true,
        gameList: []
    };

    collection.isExpanded = true;
    await fetchDatabaseGames("");
};

const fetchDatabaseGames = async (searchTerm) => {
    try {
        addGameModal.value.isLoading = true;
        const queryParams = {
            limit: 50,
            search: searchTerm?.trim() || ""
        };

        const result = await GamesService.getAll(queryParams);
        addGameModal.value.gameList = result?.games || [];
    } catch (error) {
        console.error("Erro ao buscar jogos do banco:", error);
        showNotification("Erro ao carregar lista de jogos.", "error");
    } finally {
        addGameModal.value.isLoading = false;
    }
};

const onSearchInput = (event) => {
    const term = event.target.value;
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
        fetchDatabaseGames(term);
    }, 300);
};

const isGameInTargetCollection = (gameId) => {
    const target = addGameModal.value.collection;
    if (!target || !target.games) return false;
    return target.games.some(g => (g._id || g.id) === gameId);
};

const handleAddGameToCollection = async (game) => {
    const target = addGameModal.value.collection;
    if (!target) return;

    if (isGameInTargetCollection(game._id)) {
        showNotification(`"${game.titulo}" já está nesta coleção.`, "info");
        return;
    }

    const gameEntry = {
        _id: game._id,
        titulo: game.titulo,
        status: game.status || "Backlog",
        statusCompra: game.statusCompra || "",
        plataformaAdquirida: game.plataformaAdquirida || [],
        horasJogadas: game.horasJogadas || 0,
        urlImagem: getGameCover(game)
    };

    const updatedGames = [...(target.games || []), gameEntry];

    try {
        await ColecaoService.update(target._id, {
            nome: target.nome,
            games: updatedGames
        });

        // Update local object
        target.games = updatedGames;
        target.progresso = calculateProgress(updatedGames);

        showNotification(`"${game.titulo}" adicionado à pasta "${target.nome}"!`);
    } catch (error) {
        console.error("Erro ao adicionar jogo à coleção:", error);
        showNotification("Erro ao adicionar o jogo à coleção.", "error");
    }
};

const handleRemoveGameFromCollection = async (collection, gameIndex, event) => {
    if (event) event.stopPropagation();

    const gameToRemove = collection.games[gameIndex];
    const updatedGames = collection.games.filter((_, idx) => idx !== gameIndex);

    try {
        await ColecaoService.update(collection._id, {
            nome: collection.nome,
            games: updatedGames
        });

        collection.games = updatedGames;
        collection.progresso = calculateProgress(updatedGames);

        showNotification(`"${gameToRemove.titulo}" removido da coleção.`);
    } catch (error) {
        console.error("Erro ao remover jogo:", error);
        showNotification("Erro ao remover o jogo da coleção.", "error");
    }
};

onMounted(async () => {
    await loadCollections();
});
</script>

<template>
    <div class="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">

        <!-- Toast Notification -->
        <div v-if="notification.show" 
             class="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border shadow-xl text-sm transition-colors transform animate-bounce-short"
             :class="{
                'bg-emerald-950/90 text-emerald-200 border-emerald-700': notification.type === 'success',
                'bg-red-950/90 text-red-200 border-red-700': notification.type === 'error',
                'bg-blue-950/90 text-blue-200 border-blue-700': notification.type === 'info'
             }">
            <i class="bi" :class="{
                'bi-check-circle-fill text-emerald-400': notification.type === 'success',
                'bi-exclamation-triangle-fill text-red-400': notification.type === 'error',
                'bi-info-circle-fill text-blue-400': notification.type === 'info'
            }"></i>
            <span>{{ notification.message }}</span>
        </div>

        <!-- Header Section -->
        <header class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-800">
            <div>
                <div class="flex items-center gap-2.5">
                    <div class="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                        <i class="bi bi-folder2-open text-xl"></i>
                    </div>
                    <div>
                        <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-gray-100">Coleções de Jogos</h1>
                        <p class="text-xs text-gray-400">Organize suas franquias, séries e sagas em pastas</p>
                    </div>
                </div>
            </div>

            <!-- Header Actions -->
            <div class="flex flex-wrap items-center gap-2">
                <button 
                    @click="expandAll" 
                    title="Expandir todas as pastas"
                    class="button button-color hover:bg-gray-800 text-xs text-gray-300 gap-1.5 cursor-pointer">
                    <i class="bi bi-arrows-expand"></i>
                    <span class="hidden sm:inline">Expandir Tudo</span>
                </button>
                <button 
                    @click="collapseAll" 
                    title="Recolher todas as pastas"
                    class="button button-color hover:bg-gray-800 text-xs text-gray-300 gap-1.5 cursor-pointer">
                    <i class="bi bi-arrows-collapse"></i>
                    <span class="hidden sm:inline">Recolher Tudo</span>
                </button>
                <button 
                    @click="openCreateModal"
                    class="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-md text-xs font-semibold shadow-md transition-colors cursor-pointer">
                    <i class="bi bi-folder-plus text-sm"></i>
                    <span>Nova Coleção</span>
                </button>
            </div>
        </header>

        <!-- Stats & Overview Cards -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="bg-[#1a1a1a] border border-gray-800 rounded-xl p-3 sm:p-4">
                <div class="text-[11px] uppercase tracking-wider font-semibold text-gray-400">Total de Pastas</div>
                <div class="mt-1 text-xl sm:text-2xl font-bold text-gray-100 flex items-baseline gap-2">
                    {{ stats.totalCollections }}
                    <span class="text-xs font-normal text-gray-500">coleções</span>
                </div>
            </div>
            <div class="bg-[#1a1a1a] border border-gray-800 rounded-xl p-3 sm:p-4">
                <div class="text-[11px] uppercase tracking-wider font-semibold text-gray-400">Jogos Catalogados</div>
                <div class="mt-1 text-xl sm:text-2xl font-bold text-gray-100 flex items-baseline gap-2">
                    {{ stats.totalGames }}
                    <span class="text-xs font-normal text-gray-500">títulos</span>
                </div>
            </div>
            <div class="bg-[#1a1a1a] border border-gray-800 rounded-xl p-3 sm:p-4">
                <div class="text-[11px] uppercase tracking-wider font-semibold text-gray-400">Jogos Finalizados</div>
                <div class="mt-1 text-xl sm:text-2xl font-bold text-emerald-400 flex items-baseline gap-2">
                    {{ stats.totalCompleted }}
                    <span class="text-xs font-normal text-gray-500">zerados</span>
                </div>
            </div>
            <div class="bg-[#1a1a1a] border border-gray-800 rounded-xl p-3 sm:p-4">
                <div class="text-[11px] uppercase tracking-wider font-semibold text-gray-400">Progresso Geral</div>
                <div class="mt-1 text-xl sm:text-2xl font-bold text-blue-400 flex items-baseline gap-2">
                    {{ stats.completionRate }}%
                    <span class="text-xs font-normal text-gray-500">concluído</span>
                </div>
            </div>
        </div>

        <!-- Search / Filter Bar -->
        <div class="flex items-center gap-3">
            <div class="relative flex-1">
                <i class="bi bi-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-sm"></i>
                <input 
                    v-model="filterText" 
                    type="text" 
                    placeholder="Filtrar pastas de coleções por nome..."
                    class="w-full bg-[#1a1a1a] border border-gray-800 focus:border-blue-500 rounded-lg pl-9 pr-4 py-2 text-sm text-gray-200 placeholder:text-gray-500 outline-none transition-colors">
                <button 
                    v-if="filterText" 
                    @click="filterText = ''" 
                    class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                    <i class="bi bi-x-circle-fill"></i>
                </button>
            </div>
        </div>

        <!-- Loading State -->
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-16 text-gray-500 gap-3">
            <div class="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <span class="text-sm">Carregando coleções...</span>
        </div>

        <!-- Empty State (No Collections at all) -->
        <div v-else-if="collections.length === 0" 
             class="bg-[#1a1a1a] border border-dashed border-gray-800 rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-4">
            <div class="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 text-3xl">
                <i class="bi bi-folder-plus"></i>
            </div>
            <div class="max-w-md">
                <h3 class="text-lg font-bold text-gray-200 mb-1">Nenhuma coleção criada ainda</h3>
                <p class="text-sm text-gray-400">
                    Crie sua primeira pasta de coleção (ex: "Série Final Fantasy", "Zelda", "Souls-like") e adicione os jogos cadastrados no seu banco de dados.
                </p>
            </div>
            <button 
                @click="openCreateModal"
                class="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer">
                <i class="bi bi-plus-lg"></i> Criar Primeira Coleção
            </button>
        </div>

        <!-- No Filter Results -->
        <div v-else-if="filteredCollections.length === 0" 
             class="bg-[#1a1a1a] border border-gray-800 rounded-xl p-8 text-center text-gray-400">
            <i class="bi bi-search text-2xl mb-2 inline-block"></i>
            <p class="text-sm">Nenhuma coleção encontrada com o termo "{{ filterText }}".</p>
        </div>

        <!-- Folders List -->
        <div v-else class="space-y-4">
            <div 
                v-for="cc in filteredCollections" 
                :key="cc._id" 
                class="bg-[#181818] border transition-colors duration-200 rounded-xl overflow-hidden shadow-sm"
                :class="cc.isExpanded ? 'border-gray-700 ring-1 ring-white/5' : 'border-gray-800/80 hover:border-gray-700'">

                <!-- Folder Header (Clickable Accordion) -->
                <header 
                    @click="toggleExpand(cc)"
                    class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none transition-colors"
                    :class="cc.isExpanded ? 'bg-[#202020]' : 'hover:bg-[#1d1d1d]'">
                    
                    <div class="flex items-center gap-3.5 min-w-0">
                        <!-- Folder Icon with expand indicator -->
                        <div 
                            class="w-10 h-10 rounded-lg flex items-center justify-center text-lg transition-transform"
                            :class="cc.isExpanded ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-[#282828] text-amber-500/70 border border-gray-700'">
                            <i class="bi" :class="cc.isExpanded ? 'bi-folder2-open' : 'bi-folder-fill'"></i>
                        </div>

                        <!-- Title & Counters -->
                        <div class="min-w-0">
                            <div class="flex items-center gap-2.5 flex-wrap">
                                <h3 class="font-bold text-base sm:text-lg text-gray-100 truncate">
                                    {{ cc.nome }}
                                </h3>
                                <span class="bg-[#2a2a2a] text-gray-300 text-xs px-2 py-0.5 rounded-full border border-gray-700 font-medium">
                                    {{ cc.games?.length || 0 }} {{ (cc.games?.length === 1) ? 'jogo' : 'jogos' }}
                                </span>
                            </div>

                            <div class="text-xs text-gray-400 flex items-center gap-2 mt-0.5">
                                <span>{{ getFinishedCount(cc.games) }} de {{ cc.games?.length || 0 }} concluídos</span>
                                <span class="text-gray-600">•</span>
                                <span :class="cc.progresso === 100 ? 'text-emerald-400 font-semibold' : 'text-blue-400'">
                                    {{ cc.progresso || 0 }}%
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Right Controls / Actions -->
                    <div class="flex items-center gap-2 self-end sm:self-auto" @click.stop>
                        <button 
                            @click="openAddGameModal(cc, $event)"
                            class="flex items-center gap-1.5 bg-blue-600/90 hover:bg-blue-600 text-white px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors shadow-sm cursor-pointer"
                            title="Adicionar jogo do banco a esta coleção">
                            <i class="bi bi-plus-lg"></i>
                            <span class="hidden sm:inline">Adicionar Jogo</span>
                        </button>

                        <button 
                            @click="openEditModal(cc, $event)"
                            class="p-1.5 text-gray-400 hover:text-gray-200 hover:bg-[#2e2e2e] rounded-md transition-colors cursor-pointer"
                            title="Renomear coleção">
                            <i class="bi bi-pencil text-sm"></i>
                        </button>

                        <button 
                            @click="openDeleteModal(cc, $event)"
                            class="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/30 rounded-md transition-colors cursor-pointer"
                            title="Excluir coleção">
                            <i class="bi bi-trash3 text-sm"></i>
                        </button>

                        <button 
                            @click="toggleExpand(cc)"
                            class="p-1.5 text-gray-400 hover:text-gray-200 rounded-md transition-transform duration-200 cursor-pointer"
                            :class="{ 'rotate-180': cc.isExpanded }"
                            title="Expandir/Recolher pasta">
                            <i class="bi bi-chevron-down text-sm"></i>
                        </button>
                    </div>
                </header>

                <!-- Folder Body (Expanded Content) -->
                <section v-if="cc.isExpanded" class="p-4 sm:p-5 border-t border-gray-800 bg-[#141414] space-y-4">
                    
                    <!-- Progress & Folder Stats Bar -->
                    <div class="bg-[#1c1c1c] border border-gray-800 rounded-lg p-3">
                        <div class="flex items-center justify-between text-xs text-gray-400 mb-1.5">
                            <div class="flex items-center gap-2 font-medium">
                                <i class="bi bi-trophy text-amber-400"></i>
                                <span>Progresso da Coleção: {{ getFinishedCount(cc.games) }} / {{ cc.games?.length || 0 }} zerados</span>
                            </div>
                            <span class="font-bold text-gray-200">{{ cc.progresso || 0 }}%</span>
                        </div>
                        <ProgressBar :progress="cc.progresso || 0" />
                    </div>

                    <!-- Games Content -->
                    <div>
                        <!-- Empty Folder State -->
                        <div 
                            v-if="!cc.games || cc.games.length === 0" 
                            class="border border-dashed border-gray-800 rounded-xl p-8 text-center flex flex-col items-center justify-center gap-3">
                            <div class="w-12 h-12 rounded-xl bg-gray-800/60 flex items-center justify-center text-gray-500 text-2xl">
                                <i class="bi bi-controller"></i>
                            </div>
                            <p class="text-sm text-gray-400">Esta pasta está vazia. Adicione os jogos já cadastrados no seu banco de dados!</p>
                            <button 
                                @click="openAddGameModal(cc, $event)"
                                class="flex items-center gap-2 bg-[#252525] hover:bg-[#303030] text-gray-200 px-3 py-1.5 rounded-md text-xs font-medium border border-gray-700 transition-colors cursor-pointer">
                                <i class="bi bi-plus-lg text-blue-400"></i> Adicionar Jogo do Banco
                            </button>
                        </div>

                        <!-- Games Grid inside Folder -->
                        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            <div 
                                v-for="(game, gIndex) in cc.games" 
                                :key="game._id || gIndex"
                                class="group relative bg-[#1b1b1b] hover:bg-[#222222] border border-gray-800 hover:border-gray-700 rounded-lg p-3 flex gap-3 transition-colors">
                                
                                <!-- Cover / Thumbnail -->
                                <div class="w-14 h-20 rounded bg-[#272727] flex-shrink-0 overflow-hidden relative border border-gray-800">
                                    <img 
                                        v-if="getGameCover(game)" 
                                        :src="getGameCover(game)" 
                                        :alt="game.titulo"
                                        loading="lazy" decoding="async"
                                        class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
                                    <div v-else class="w-full h-full flex items-center justify-center text-gray-600">
                                        <i class="bi bi-controller text-xl"></i>
                                    </div>
                                </div>

                                <!-- Details -->
                                <div class="flex-1 min-w-0 flex flex-col justify-between">
                                    <div>
                                        <router-link 
                                            :to="'/biblioteca/' + game._id" 
                                            class="font-semibold text-sm text-gray-200 hover:text-blue-400 truncate block transition-colors"
                                            :title="game.titulo">
                                            {{ game.titulo }}
                                        </router-link>

                                        <!-- Platforms -->
                                        <div class="flex flex-wrap gap-1 mt-1">
                                            <span 
                                                v-for="plat in (game.plataformaAdquirida || [])" 
                                                :key="plat" 
                                                class="bg-[#282828] text-gray-400 text-[10px] px-1.5 py-0.2 rounded border border-gray-700/60 font-medium">
                                                {{ plat }}
                                            </span>
                                            <span v-if="!game.plataformaAdquirida?.length" class="text-[10px] text-gray-600 italic">
                                                Sem plataforma
                                            </span>
                                        </div>
                                    </div>

                                    <!-- Bottom Row: Status Badge & Remove button -->
                                    <div class="flex items-center justify-between mt-2 pt-1 border-t border-gray-800/80">
                                        <span class="pill" :class="getStatusPillClass(game.status)">
                                            {{ game.status || 'Backlog' }}
                                        </span>

                                        <button 
                                            @click="handleRemoveGameFromCollection(cc, gIndex, $event)"
                                            class="text-gray-500 hover:text-red-400 p-1 rounded hover:bg-red-950/20 text-xs transition-colors cursor-pointer"
                                            title="Remover jogo desta pasta">
                                            <i class="bi bi-trash3"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </div>

        <!-- ================= MODALS ================= -->

        <!-- Create Collection Modal -->
        <MyModal 
            :is-open="createModal.isOpen" 
            title="Criar Nova Coleção" 
            size="medium"
            @close="createModal.isOpen = false" 
            @confirm="handleCreateCollection">
            
            <div class="flex flex-col gap-4">
                <div class="flex items-center gap-3 p-3 bg-blue-950/20 border border-blue-800/30 rounded-lg text-xs text-blue-300">
                    <i class="bi bi-folder-plus text-base"></i>
                    <span>Coleções funcionam como pastas para agrupar franquias, sagas ou temas.</span>
                </div>

                <div class="flex flex-col gap-1.5">
                    <label class="text-[11px] uppercase tracking-wider text-gray-400 font-bold ml-1">
                        Nome da Coleção
                    </label>
                    <input 
                        v-model="createModal.nome" 
                        @keyup.enter="handleCreateCollection"
                        type="text" 
                        placeholder="Ex: Série Final Fantasy, Resident Evil, Jogos Souls..." 
                        autofocus
                        class="bg-[#252525] border border-gray-700 focus:border-blue-500 rounded-md px-3 py-2 text-sm text-gray-200 outline-none transition-colors placeholder:text-gray-600">
                </div>
            </div>
        </MyModal>

        <!-- Edit Collection Name Modal -->
        <MyModal 
            :is-open="editModal.isOpen" 
            title="Renomear Coleção" 
            size="medium"
            @close="editModal.isOpen = false" 
            @confirm="handleUpdateCollection">
            
            <div class="flex flex-col gap-4">
                <div class="flex flex-col gap-1.5">
                    <label class="text-[11px] uppercase tracking-wider text-gray-400 font-bold ml-1">
                        Novo Nome da Coleção
                    </label>
                    <input 
                        v-model="editModal.nome" 
                        @keyup.enter="handleUpdateCollection"
                        type="text" 
                        placeholder="Nome da coleção" 
                        class="bg-[#252525] border border-gray-700 focus:border-blue-500 rounded-md px-3 py-2 text-sm text-gray-200 outline-none transition-colors">
                </div>
            </div>
        </MyModal>

        <!-- Delete Collection Modal -->
        <MyModal 
            :is-open="deleteModal.isOpen" 
            title="Excluir Coleção" 
            size="small"
            @close="deleteModal.isOpen = false" 
            @confirm="handleDeleteCollection">
            
            <div class="flex flex-col gap-3">
                <p class="text-sm text-gray-300">
                    Tem certeza de que deseja excluir a pasta <span class="font-bold text-gray-100">"{{ deleteModal.nome }}"</span>?
                </p>
                <p class="text-xs text-gray-500">
                    Os jogos não serão apagados da sua biblioteca, apenas a coleção será removida.
                </p>
            </div>
        </MyModal>

        <!-- Add Game Modal (Search & Select from Database) -->
        <MyModal 
            :is-open="addGameModal.isOpen" 
            :title="'Adicionar Jogos: ' + (addGameModal.collection?.nome || '')" 
            size="large"
            @close="addGameModal.isOpen = false" 
            @confirm="addGameModal.isOpen = false">
            
            <div class="flex flex-col gap-4">
                <p class="text-xs text-gray-400">
                    Busque e selecione jogos cadastrados na sua biblioteca para adicionar à pasta
                    <span class="text-blue-400 font-semibold">{{ addGameModal.collection?.nome }}</span>.
                </p>

                <!-- Search Input with Debounce -->
                <div class="relative">
                    <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm"></i>
                    <input 
                        v-model="addGameModal.search" 
                        @input="onSearchInput"
                        type="text" 
                        placeholder="Buscar pelo título do jogo no banco de dados..."
                        class="w-full bg-[#252525] border border-gray-700 focus:border-blue-500 rounded-lg pl-9 pr-4 py-2 text-sm text-gray-200 placeholder:text-gray-500 outline-none transition-colors">
                </div>

                <!-- Database Game List Results -->
                <div class="overflow-y-auto max-h-96 space-y-2 pr-1">
                    
                    <div v-if="addGameModal.isLoading" class="flex items-center justify-center py-10 text-gray-500 gap-2">
                        <div class="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                        <span class="text-xs">Buscando jogos no banco de dados...</span>
                    </div>

                    <div v-else-if="addGameModal.gameList.length === 0" class="text-center py-10 text-gray-500 text-xs">
                        Nenhum jogo encontrado com esse termo.
                    </div>

                    <div 
                        v-else 
                        v-for="game in addGameModal.gameList" 
                        :key="game._id"
                        class="flex items-center justify-between p-2.5 rounded-lg bg-[#202020] hover:bg-[#282828] border border-gray-800 transition-colors">
                        
                        <div class="flex items-center gap-3 min-w-0">
                            <!-- Game Thumbnail -->
                            <div class="w-10 h-14 rounded bg-[#2e2e2e] flex-shrink-0 overflow-hidden relative border border-gray-700">
                                <img 
                                    v-if="getGameCover(game)" 
                                    :src="getGameCover(game)" 
                                    :alt="game.titulo"
                                    class="w-full h-full object-cover">
                                <div v-else class="w-full h-full flex items-center justify-center text-gray-500">
                                    <i class="bi bi-controller text-sm"></i>
                                </div>
                            </div>

                            <div class="min-w-0">
                                <div class="font-semibold text-sm text-gray-200 truncate">
                                    {{ game.titulo }}
                                </div>
                                <div class="flex items-center gap-2 mt-1 flex-wrap">
                                    <span class="pill" :class="getStatusPillClass(game.status)">
                                        {{ game.status || 'Backlog' }}
                                    </span>
                                    <span 
                                        v-for="plat in (game.plataformaAdquirida || [])" 
                                        :key="plat" 
                                        class="text-[10px] bg-[#2a2a2a] text-gray-400 px-1.5 py-0.2 rounded border border-gray-700">
                                        {{ plat }}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <!-- Action Button -->
                        <div class="flex-shrink-0 ml-3">
                            <span 
                                v-if="isGameInTargetCollection(game._id)" 
                                class="flex items-center gap-1 text-emerald-400 text-xs font-medium px-2.5 py-1.5 bg-emerald-950/30 rounded border border-emerald-800/40">
                                <i class="bi bi-check2"></i> Já na pasta
                            </span>
                            <button 
                                v-else 
                                @click="handleAddGameToCollection(game)"
                                class="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded text-xs font-semibold shadow-sm transition-colors cursor-pointer">
                                <i class="bi bi-plus-lg"></i> Adicionar
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <template #footer>
                <button 
                    @click="addGameModal.isOpen = false" 
                    class="px-4 py-2 text-xs bg-gray-800 hover:bg-gray-700 text-gray-200 rounded font-medium transition-colors cursor-pointer">
                    Concluir
                </button>
            </template>
        </MyModal>

    </div>
</template>

<style scoped>
@keyframes bounce-short {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-4px); }
}

.animate-bounce-short {
    animation: bounce-short 0.4s ease-in-out;
}
</style>
