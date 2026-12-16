<script setup>
import AppBar from '@/components/AppBar.vue'
import OutingPanel from '@/components/OutingPanel.vue'
import OutingReview from '@/components/OutingReview.vue'
defineProps({ manage: Boolean })
</script>

<template>
  <AppBar :title="manage ? 'Ra ngoài của nhân viên' : 'Lịch sử'" :back="{ name: manage ? 'manage' : 'home' }" />
  <main id="main" class="page"><OutingReview v-if="manage" /><OutingPanel v-else /></main>
</template>
