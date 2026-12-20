<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { init, use } from 'echarts/core'
import { LineChart, BarChart, PieChart, GaugeChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([LineChart, BarChart, PieChart, GaugeChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])
const props = defineProps({ option: { type: Object, required: true }, label: String })
const emit = defineEmits(['focus-item'])
const host = ref()
let chart
function render() {
  if (!chart) return
  const style = getComputedStyle(host.value)
  const ink = style.getPropertyValue('--ink').trim()
  chart.setOption({
    textStyle: { color: ink },
    tooltip: { trigger: 'axis', renderMode: 'richText', confine: true },
    ...props.option,
    animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  }, { notMerge: true })
}
const resize = new ResizeObserver(() => {
  if (!host.value?.clientWidth) return
  if (chart) return chart.resize()
  chart = init(host.value)
  chart.on('mouseover', event => emit('focus-item', event.data))
  chart.on('mouseout', () => emit('focus-item', null))
  render()
})
const theme = new MutationObserver(render)
onMounted(() => {
  resize.observe(host.value)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})
watch(() => props.option, render)
onBeforeUnmount(() => {
  resize.disconnect()
  theme.disconnect()
  chart?.dispose()
})
</script>

<template>
  <div ref="host" class="chart" role="img" :aria-label="label"/>
</template>
<style scoped>
.chart { height:260px; width:100%; min-width:0 }
</style>
