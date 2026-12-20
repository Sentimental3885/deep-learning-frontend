<script setup>
import { computed, ref } from 'vue'
import DashboardChart from './DashboardChart.vue'
const props = defineProps({ items:Array, title:String, ring:Boolean, bars:Boolean })
const names = {
  SUPER_ADMIN:'超级管理员', SCHOOL_ADMIN:'学校管理员', TEACHER:'教师', STUDENT:'学生',
  NORMAL:'正常', DISABLED:'停用', INDIVIDUAL:'个人', GROUP:'小组',
  UNGRADED:'待批改', GRADED_UNPUBLISHED:'已评分未发布', PUBLISHED:'成绩已发布',
  IMAGE:'图片', VIDEO:'视频', AUDIO:'音频', DOCUMENT:'文档', OTHER:'其他',
  PENDING:'处理中', COMPLETED:'已完成', FAILED:'失败',
}
const colors = ['#598bd8','#9976cf','#30a790','#e59950','#d36883']
const total = computed(() => props.items.reduce((n,x) => n+x.count,0))
const percent = n => total.value ? (100*n/total.value).toFixed(1)+'%' : '—'
const hover = ref(null)
const option = computed(() => ({
  color:colors, tooltip:{ trigger:'item' },
  series:[{ type:'pie', radius:['65%','88%'], label:{ show:false },
    data:props.items.map(x => ({ name:names[x.metric], value:x.count })) }],
}))
</script>
<template>
  <div class="breakdown">
    <h3>{{ title }} · {{ total.toLocaleString() }}</h3>
    <div v-if="ring && total" class="ring">
      <DashboardChart :option="option" :label="title" @focus-item="hover=$event"/>
      <strong>{{ hover?.value ?? total }}<small>{{ hover?.name ?? '合计' }}</small></strong>
    </div>
    <div v-else-if="!bars" class="segments">
      <i v-for="(x,i) in items" :key="x.metric" :style="{flex:x.count+' 0 0',background:colors[i]}"/>
    </div>
    <div v-for="(x,i) in items" :key="x.metric" class="bucket">
      <i :style="{background:colors[i]}"/>{{ names[x.metric] }}
      <b>{{ x.count.toLocaleString() }}</b><small>{{ percent(x.count) }}</small>
      <div v-if="bars" class="scale"><i :style="{width:total ? percent(x.count) : 0, background:colors[i]}"/></div>
    </div>
  </div>
</template>
