<script setup>
// Giá trị trong bảng nhãn – giá trị (.kv) có thể dài: mỗi phần tử của mảng bắt đầu một dòng; trong dòng thì xuống hàng sau
// dấu phẩy ("Phòng họp tầng 3," rồi "22 Giảng Võ"). Link họp ngắt sau "/" hoặc trước "." bằng <wbr>, nên chép ra vẫn đúng link.
import { computed } from 'vue'

const props = defineProps({ value: { type: [String, Array], required: true } })
const lines = computed(() => [props.value].flat().map((line) => line.replaceAll(', ', ',\n').split('\n')
  .map((part) => (part.includes('://') ? part.replace(/\.|\/(?!\/)/g, (m) => (m === '.' ? '\n.' : '/\n')).split('\n').filter(Boolean) : [part]))))
</script>

<template>
  <span v-for="(parts, i) in lines" :key="i" class="kv__line"><template v-for="(bits, j) in parts" :key="j"><span class="kv__part"><template v-for="(bit, b) in bits" :key="b"><wbr v-if="b" />{{ bit }}</template></span>{{ ' ' }}</template></span>
</template>
