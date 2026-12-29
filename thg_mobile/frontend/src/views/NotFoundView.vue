<script setup>
import { Compass } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
</script>

<template>
  <AppBar title="Không tìm thấy" back />
  <main id="main" class="page">
    <States :icon="Compass" title="Không có trang này" text="Đường dẫn có thể đã cũ hoặc gõ sai.">
      <RouterLink :to="{ name: 'home' }" class="btn btn--primary">Về trang chủ</RouterLink>
    </States>
  </main>
</template>
