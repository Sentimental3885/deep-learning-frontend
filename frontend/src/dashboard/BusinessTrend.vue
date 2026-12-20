<script setup>
import { computed, ref } from 'vue'
import DashboardChart from './DashboardChart.vue'
const props = defineProps({ points:Array })
const metrics = { submissions:'正式提交', newUsers:'新增用户', publishedAssignments:'发布作业', aiTurns:'AI 对话' }
const selected = ref(['submissions'])
const colors = ['#5289df','#25aa91','#dd9044','#9875d7']
const totals = computed(() => Object.keys(metrics).map(key => props.points.reduce((sum,p) => sum+p[key],0)))
const option = computed(() => ({
  grid:{ left:8, right:18, top:20, bottom:8, containLabel:true },
  xAxis:{ type:'category', boundaryGap:false, data:props.points.map(p => p.date.slice(5)), axisLabel:{ color:'#8593aa' } },
  yAxis:{ type:'value', minInterval:1, axisLabel:{ color:'#8593aa' }, splitLine:{ lineStyle:{ color:'#8593aa33' } } },
  series:Object.keys(metrics).flatMap((key,i) => selected.value.includes(key) ? [{
    name:metrics[key], type:'line', smooth:0.22, smoothMonotone:'x', showSymbol:false,
    color:colors[i], lineStyle:{ width:3 }, data:props.points.map(p => p[key]),
    areaStyle:{ color:{ type:'linear', x:0,y:0,x2:0,y2:1, colorStops:[
      {offset:0,color:colors[i]+'45'}, {offset:1,color:colors[i]+'00'},
    ] } },
  }] : []),
}))
</script>
<template>
  <div class="totals">
    <label v-for="(label,key,i) in metrics" :key="key" :style="{ '--accent':colors[i] }">
      <input v-model="selected" type="checkbox" :value="key" :disabled="selected.length===1 && selected.includes(key)">
      {{ label }}<strong>{{ totals[i].toLocaleString() }}</strong>
    </label>
  </div>
  <DashboardChart v-if="points.length" :option="option" label="按北京时间统计的每日业务量"/>
  <p v-else>暂无趋势数据</p>
  <small v-if="points.length">{{ points[0].date }} 至 {{ points.at(-1).date }} · 北京时间 · 可多选对比</small>
</template>
