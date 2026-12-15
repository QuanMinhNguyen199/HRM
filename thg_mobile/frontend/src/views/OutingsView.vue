<script setup>
import AppBar from '@/components/AppBar.vue'
import OutingPanel from '@/components/OutingPanel.vue'
defineProps({ manage: Boolean })
</script>

<template>
  <AppBar :title="manage ? 'Ra ngoài của nhân viên' : 'Lịch sử'" :back="{ name: manage ? 'manage' : 'home' }" />
  <main id="main" class="page"><OutingPanel :manage="manage" /></main>
</template>
