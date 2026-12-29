<script setup>
import { computed } from "vue";

const props = defineProps(
    {
        /*
        table: [
            { field: 'titulo', fieldName: 'Titulo', sort: true, direction: 'asc' },
        ]
        */
        table: {
            type: Array,
            required: true,
        }
    });

const emit = defineEmits(['sort-changed']);

// Coluna ordenada no momento
const activeCol = computed(() => props.table.find(x => x.sort));

const changeFilterDirection = (col) => {
    try {

        if (col.sort) {
            col.direction = col.direction == 'asc' ? 'desc' : 'asc';
        }
        else {
            if (activeCol.value) activeCol.value.sort = false;

            col.sort = true;
            col.direction = 'asc';
        }
    }
    catch (error) { }
    finally {
        emit('sort-changed');
    }

}

</script>
<template>
    <thead v-if="props.table">
        <tr class="border-b border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400 text-sm">
            <th class=" px-4 py-2 font-medium" v-for="col in props.table">

                <template v-if="col.isAction">
                    <div>{{ col.fieldName }}</div>
                </template>
                <template v-else>
                    <div class="flex cursor-pointer" @click="changeFilterDirection(col)">
                        <div>
                            {{ col.fieldName }}
                        </div>
                        <div v-if="!col.isAction">
                            <span v-if="col.sort == true && col.direction == 'asc'">
                                <i class="bi bi-arrow-down-short"></i>
                            </span>

                            <span v-else-if="col.sort == true && col.direction == 'desc'">
                                <i class="bi bi-arrow-up-short"></i>
                            </span>
                        </div>
                    </div>
                </template>

            </th>
        </tr>
    </thead>
</template>

<style></style>