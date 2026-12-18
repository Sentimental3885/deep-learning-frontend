<script setup>
import { computed, ref } from 'vue'
import { Box, Grid2X2 } from 'lucide-vue-next'
import { get } from './api'
import { vReveal } from './motion'
import { rows, shiftDay, thisWeek, today, useLoad, weekDays, weekdays } from './shared'

const currentDate = today()
const currentWeek = thisWeek()
const weekStarts = Array.from({ length: 12 }, (_, index) => shiftDay(currentWeek, (index - 11) * 7))
const monthLabels = weekStarts.map((date, index) => ({ month: date.slice(0, 7), column: index + 1 }))
  .filter((entry, index, all) => index === 0 || entry.month !== all[index - 1].month)
const selectedDate = ref(currentDate)
const view3d = ref(false)
const plot = ref()
const preview = ref(null)
function previewDay(event, day) {
  if (event.pointerType === 'touch') return
  const cell = event.currentTarget
  if (event.type === 'focus' && !cell.matches(':focus-visible')) return
  const area = cell.closest('.heatmap-scene').getBoundingClientRect()
  const top = cell.querySelector('.heatmap-top').getBoundingClientRect()
  preview.value = {
    day,
    left: (top.left + top.width / 2 - area.left) / area.width * 100 + '%',
    bottom: (area.bottom - top.top) / area.height * 100 + '%',
  }
}
const levels = [
  { min: 0, label: '0' },
  { min: 1, label: '1–29' },
  { min: 30, label: '30–59' },
  { min: 60, label: '60–119' },
  { min: 120, label: '120+' },
]
const { data, busy, error, load } = useLoad(() => currentWeek, async () => {
  const days = []
  for (let index = 0; index < weekStarts.length; index += 4) {
    const responses = await Promise.all(weekStarts.slice(index, index + 4)
      .map(weekStart => get('/learning/calendar', { weekStart })))
    days.push(...responses.flatMap(rows))
  }
  return days
}, [])
const entryByDate = computed(() => new Map(data.value.map(entry => [entry.date, entry])))
const weeks = computed(() => weekStarts.map(start => weekDays(start).map(day => {
  const entry = entryByDate.value.get(day.date)
  const minutes = Number(entry?.plannedMinutes) || 0
  return { ...day, plans: entry?.plans ?? [], minutes, level: levels.findLastIndex(level => minutes >= level.min) }
})))
const elapsedDays = computed(() => weeks.value.flat().filter(day => day.date <= currentDate))
const activeDays = computed(() => elapsedDays.value.filter(day => day.minutes > 0))
const totalMinutes = computed(() => activeDays.value.reduce((sum, day) => sum + day.minutes, 0))
const peakMinutes = computed(() => Math.max(120, ...activeDays.value.map(day => day.minutes)))
const selected = computed(() => elapsedDays.value.find(day => day.date === selectedDate.value))

function dateLabel(date) {
  return Number(date.slice(5, 7)) + ' 月 ' + Number(date.slice(8)) + ' 日'
}

function duration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (!hours) return remainder + ' 分钟'
  return hours + ' 小时' + (remainder ? ' ' + remainder + ' 分钟' : '')
}

function moveSelection(event) {
  const offset = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key]
  if (!offset) return
  event.preventDefault()
  const next = shiftDay(selectedDate.value, offset)
  if (next < weekStarts[0] || next > currentDate) return
  selectedDate.value = next
  plot.value.querySelector('[data-date="' + next + '"]')?.focus()
}
</script>

<template>
  <div class="split heatmap-heading">
    <p class="muted">按一周计划里的每日预计用时着色</p>
    <span class="muted">{{ dateLabel(weekStarts[0]) }} — {{ dateLabel(currentDate) }}</span>
  </div>
  <LoadState :busy="busy" :error="error" @retry="load">
    <div class="heatmap-content">
      <div class="heatmap-overview">
        <div class="heatmap-view">
          <div class="heatmap-scene" :class="{ 'is-3d': view3d }">
            <div ref="plot" class="heatmap-plot" role="group" aria-label="近 12 周计划学习时长" @keydown="moveSelection">
              <div class="heatmap-axis" aria-hidden="true">
                <span v-for="{ month, column } in monthLabels" :key="month" class="heatmap-month" :style="{ gridColumn: column }">{{ Number(month.slice(5)) }} 月</span>
                <span v-for="(weekday, index) in weekdays" :key="weekday" class="heatmap-weekday" :style="{ gridRow: index + 1 }">{{ weekday }}</span>
              </div>
              <template v-for="(week, column) in weeks" :key="week[0].date">
                <template v-for="(day, row) in week" :key="day.date">
                  <span v-if="day.date > currentDate" class="heatmap-cell future" aria-hidden="true" :style="{ gridColumn: column + 1, gridRow: row + 1 }">
                    <span class="heatmap-top"/>
                  </span>
                  <button
                    v-else type="button" class="heatmap-cell" :data-level="day.level" :data-date="day.date"
                    :style="{ gridColumn: column + 1, gridRow: row + 1, '--heatmap-rise': 0.14 + 2.05 * Math.pow(day.minutes / peakMinutes, .74) }"
                    :tabindex="day.date === selectedDate ? 0 : -1" :aria-pressed="day.date === selectedDate"
                    :aria-current="day.date === currentDate ? 'date' : undefined"
                    :aria-label="dateLabel(day.date) + ' ' + day.weekday + '，计划 ' + duration(day.minutes)"
                    @pointerenter="previewDay($event, day)" @pointerleave="preview = null"
                    @focus="previewDay($event, day)" @blur="preview = null" @keydown.esc="preview = null"
                    @click="selectedDate = day.date"
                  >
                    <span class="heatmap-wall right" aria-hidden="true"/>
                    <span class="heatmap-wall front" aria-hidden="true"/>
                    <span class="heatmap-top" aria-hidden="true"/>
                  </button>
                </template>
              </template>
            </div>
            <Transition name="day-preview">
              <span v-if="preview" aria-hidden="true" class="day-preview-glass heatmap-tip"
                :style="{ '--cell-x': preview.left, bottom: preview.bottom }">
                {{ dateLabel(preview.day.date) }} · {{ duration(preview.day.minutes) }}
              </span>
            </Transition>
          </div>
        </div>
        <div class="heatmap-legend" aria-label="颜色对应的计划分钟数">
          <span class="muted">分钟</span>
          <span v-for="(level, index) in levels" :key="level.min"><i class="heatmap-swatch" :data-level="index" aria-hidden="true"/>{{ level.label }}</span>
        </div>
        <div class="heatmap-totals">
          <div>
            <span><strong>{{ activeDays.length }}</strong> 天有计划</span>
            <span>计划总时长 <strong>{{ duration(totalMinutes) }}</strong></span>
          </div>
          <button class="button heatmap-mode" type="button" @click="view3d = !view3d">
            <Grid2X2 v-if="view3d" :size="16" aria-hidden="true"/>
            <Box v-else :size="16" aria-hidden="true"/>
            {{ view3d ? '返回平面' : '查看 3D' }}
          </button>
        </div>
      </div>
      <div v-if="selected" v-reveal="selected.date" class="heatmap-detail" aria-live="polite">
        <div class="split heatmap-detail-heading">
          <h3><time :datetime="selected.date">{{ dateLabel(selected.date) }}</time> <small>{{ selected.weekday }}</small></h3>
          <span class="pill">{{ duration(selected.minutes) }}</span>
        </div>
        <p v-if="!selected.plans.length" class="muted">这一天没有学习计划。</p>
        <ul v-else class="heatmap-plans">
          <li v-for="(plan, index) in selected.plans" :key="plan.id ?? index">
            <span>{{ plan.title }}</span><small>{{ duration(plan.estimatedMinutes) }}</small>
          </li>
        </ul>
      </div>
    </div>
  </LoadState>
</template>

<style scoped>
.heatmap-tip {
  position: absolute;
  left: clamp(min(50%, 90px), var(--cell-x), max(50%, 100% - 90px));
  translate: -50% -8px;
  padding: 7px 10px;
  font-size: .8rem;
  white-space: nowrap;
}
</style>
