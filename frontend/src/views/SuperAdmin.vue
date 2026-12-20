<script setup>
import { useRoute } from 'vue-router'
import { LayoutDashboard, Building2, Activity } from 'lucide-vue-next'
import StaffNav from '../StaffNav.vue'

const route = useRoute()
const sections = [
  ['overview', '系统总览', LayoutDashboard],
  ['schools', '学校管理', Building2],
  ['runtime', '运行监控', Activity],
]
const link = key => key === 'overview' ? '/super-admin' : '/super-admin/' + key
</script>

<template>
  <div class="staff-layout">
    <StaffNav title="平台管理" :sections="sections" :active="route.meta.section" :link="link" mascot/>
    <section class="staff-content"><RouterView/></section>
  </div>
</template>
