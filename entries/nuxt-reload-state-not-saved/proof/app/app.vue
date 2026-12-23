<script setup lang="ts">
const count = useState('count', () => 0)
const ready = ref(false)
onMounted(() => { ready.value = true })
</script>

<template>
  <main v-if="ready">
    <p id="count">{{ count }}</p>
    <button id="add" @click="count++">add</button>
    <button id="default" @click="reloadNuxtApp()">reload</button>
    <button id="persist" @click="reloadNuxtApp({ persistState: true })">reload, persistState</button>
  </main>
</template>
