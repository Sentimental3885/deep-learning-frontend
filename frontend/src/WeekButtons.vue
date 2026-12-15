<script setup>
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { shiftDay, thisWeek } from './shared'
const week = defineModel({ type: String, required: true })
</script>
<template>
  <div class="week-controls">
    <button class="icon-button" aria-label="上一周" @click="week = shiftDay(week, -7)"><ChevronLeft :size="19"/></button>
    <button class="button" @click="week = thisWeek()">本周</button>
    <button class="icon-button" aria-label="下一周" @click="week = shiftDay(week, 7)"><ChevronRight :size="19"/></button>
  </div>
</template>
