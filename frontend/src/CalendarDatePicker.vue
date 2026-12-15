<script setup>
import { computed, nextTick, ref } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { shiftDay, today, weekdays, weekStartOf } from './shared'

const props = defineProps({ anchor: { type: String, required: true }, selected: String })
const emit = defineEmits(['pick', 'close'])
const cursor = ref(props.anchor)
const grid = ref()
const current = today()
const month = computed(() => cursor.value.slice(0, 7))
const dates = computed(() => {
  const start = weekStartOf(month.value + '-01')
  return Array.from({ length: 42 }, (_, index) => shiftDay(start, index))
})

async function focusDate(date) {
  cursor.value = date
  await nextTick()
  grid.value?.querySelector('[data-date="' + date + '"]')?.focus()
}

function shiftMonth(offset, focus = false) {
  const first = new Date(month.value + '-01T00:00:00Z')
  first.setUTCMonth(first.getUTCMonth() + offset)
  const next = first.toISOString().slice(0, 10)
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const day = Math.min(Number(cursor.value.slice(-2)), lastDay)
  const date = shiftDay(next, day - 1)
  if (focus) focusDate(date)
  else cursor.value = date
}

function selectMonth(event) {
  const value = event.target.value
  if (/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)) cursor.value = value + '-01'
  else event.target.value = month.value
}

function moveDate(event, date) {
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
  if (offset) {
    event.preventDefault()
    focusDate(shiftDay(date, offset))
  } else if (event.key === 'PageUp' || event.key === 'PageDown') {
    event.preventDefault()
    shiftMonth((event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1), true)
  }
}
</script>

<template>
  <Modal title="选择日期" @close="emit('close')">
    <div class="split date-picker-controls">
      <button class="icon-button" type="button" aria-label="上个月" @click="shiftMonth(-1)"><ChevronLeft :size="18" aria-hidden="true"/></button>
      <input type="month" aria-label="选择年月" :value="month" @change="selectMonth">
      <button class="icon-button" type="button" aria-label="下个月" @click="shiftMonth(1)"><ChevronRight :size="18" aria-hidden="true"/></button>
    </div>
    <div ref="grid" class="date-picker-grid" role="group" aria-label="月历">
      <span v-for="weekday in weekdays" :key="weekday" class="date-picker-weekday" aria-hidden="true">{{ weekday }}</span>
      <button v-for="date in dates" :key="date" :data-date="date" type="button"
        :class="{ 'other-month': !date.startsWith(month), 'is-today': date === current }"
        :tabindex="date === cursor ? 0 : -1" :autofocus="date === anchor" :aria-pressed="date === selected" :aria-current="date === current ? 'date' : undefined"
        :aria-label="date" @keydown="moveDate($event, date)" @click="emit('pick', date)">
        {{ Number(date.slice(-2)) }}
      </button>
    </div>
    <button class="text-button date-picker-today" type="button" @click="emit('pick', current)">选择今天</button>
  </Modal>
</template>
