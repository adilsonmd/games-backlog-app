<script setup>
import { ref, onMounted } from "vue";
import ComentarioService from "@/services/ComentarioService";

const props = defineProps(['gameId']);

const comentarios = ref([]);
const novoTexto = ref('');
const editing = ref({ id: null, texto: '' });
const isSaving = ref(false);
const errorMessage = ref('');

const formatDate = (date) => new Date(date).toLocaleDateString('pt-BR');

const getComentarios = async () => {
    comentarios.value = await ComentarioService.getComentarios(props.gameId) ?? [];
};

const addComment = async () => {
    const texto = novoTexto.value.trim();
    if (!texto || isSaving.value) return;

    isSaving.value = true;
    errorMessage.value = '';
    const response = await ComentarioService.create({ gameId: props.gameId, texto });
    isSaving.value = false;

    if (!response?.data) {
        errorMessage.value = 'Não foi possível salvar o comentário. Tente novamente.';
        return;
    }
    comentarios.value.unshift(response.data);
    novoTexto.value = '';
};

const startEdit = (comentario) => {
    editing.value = { id: comentario._id, texto: comentario.texto };
};

const cancelEdit = () => {
    editing.value = { id: null, texto: '' };
};

const saveEdit = async (comentario) => {
    const texto = editing.value.texto.trim();
    if (!texto || isSaving.value) return;

    isSaving.value = true;
    errorMessage.value = '';
    const response = await ComentarioService.update(comentario._id, { texto });
    isSaving.value = false;

    if (!response) {
        errorMessage.value = 'Não foi possível editar o comentário. Tente novamente.';
        return;
    }
    comentario.texto = texto;
    cancelEdit();
};

const removeComment = async (comentario) => {
    if (!confirm('Excluir este comentário?')) return;

    errorMessage.value = '';
    const response = await ComentarioService.delete(comentario._id);

    if (!response) {
        errorMessage.value = 'Não foi possível excluir o comentário. Tente novamente.';
        return;
    }
    comentarios.value = comentarios.value.filter(c => c._id !== comentario._id);
};

onMounted(getComentarios);
</script>

<template>
    <div class="space-y-4">
        <h3 class="flex min-h-9 items-center text-xl font-semibold text-gray-100">
            Comentários
            <span v-if="comentarios.length" class="ml-2 text-base font-normal text-gray-400">{{ comentarios.length }}</span>
        </h3>

        <form @submit.prevent="addComment"
            class="rounded-lg border border-gray-700 bg-[#1a1a1a] p-3 focus-within:border-blue-500">
            <textarea v-model="novoTexto" rows="2" aria-label="Novo comentário" placeholder="Escreva um comentário..."
                @keydown.ctrl.enter="addComment"
                class="block w-full resize-y bg-transparent text-sm text-gray-200 outline-none placeholder:text-gray-500"></textarea>
            <div class="mt-2 flex justify-end">
                <button type="submit" :disabled="isSaving || !novoTexto.trim()"
                    class="button button-color cursor-pointer disabled:cursor-default disabled:opacity-50">Comentar</button>
            </div>
        </form>

        <p v-if="errorMessage" role="alert" class="text-sm text-red-400">{{ errorMessage }}</p>

        <ul v-if="comentarios.length" class="divide-y divide-gray-800">
            <li v-for="comentario in comentarios" :key="comentario._id" class="py-4 first:pt-0">
                <form v-if="editing.id === comentario._id" @submit.prevent="saveEdit(comentario)" class="space-y-2">
                    <textarea v-model="editing.texto" rows="3" aria-label="Editar comentário"
                        @keydown.ctrl.enter="saveEdit(comentario)" @keydown.esc="cancelEdit"
                        class="block w-full resize-y rounded-md border border-gray-700 bg-[#1a1a1a] p-3 text-sm text-gray-200 outline-none focus:border-blue-500"></textarea>
                    <div class="flex justify-end gap-2">
                        <button type="button" @click="cancelEdit" class="button button-color cursor-pointer">Cancelar</button>
                        <button type="submit" :disabled="isSaving || !editing.texto.trim()"
                            class="button bg-blue-600 hover:bg-blue-500 cursor-pointer disabled:opacity-50">Salvar</button>
                    </div>
                </form>

                <template v-else>
                    <div class="flex items-center justify-between text-gray-400">
                        <time :datetime="comentario.dataCriacao" class="text-xs">{{ formatDate(comentario.dataCriacao) }}</time>
                        <div class="flex">
                            <button type="button" @click="startEdit(comentario)" aria-label="Editar comentário"
                                class="grid h-8 w-8 cursor-pointer place-items-center rounded hover:bg-gray-800 hover:text-gray-200">
                                <i class="bi bi-pencil"></i>
                            </button>
                            <button type="button" @click="removeComment(comentario)" aria-label="Excluir comentário"
                                class="grid h-8 w-8 cursor-pointer place-items-center rounded hover:bg-gray-800 hover:text-red-400">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </div>
                    <p class="whitespace-pre-line text-[15px] leading-relaxed text-gray-200 [overflow-wrap:anywhere]">{{ comentario.texto }}</p>
                </template>
            </li>
        </ul>
        <p v-else class="text-sm text-gray-400">Nenhum comentário ainda.</p>
    </div>
</template>
