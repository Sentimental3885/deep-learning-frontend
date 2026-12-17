<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { BookOpen, CalendarDays, GraduationCap, Library, MessagesSquare, School, Users } from 'lucide-vue-next'
import { session } from '../api'
import StaffNav from '../StaffNav.vue'
import Accounts from './Accounts.vue'
import Registry from './Registry.vue'

const route = useRoute()
const sections = [
  ['offerings', '开课管理', Library],
  ['terms', '学期管理', CalendarDays],
  ['courses', '课程目录', BookOpen],
  ['majors', '专业管理', GraduationCap],
  ['classes', '班级管理', School],
  ['accounts', '师生账号', Users],
  ['forum', '学习论坛', MessagesSquare],
]
const section = computed(() => sections.find(([id]) => id === route.params.section) ?? sections[0])
const school = '/system/schools/' + session.account.user.schoolId
</script>

<template>
  <div class="staff-layout">
    <StaffNav title="教务管理" :sections="sections" :active="section[0]" :link="key => '/admin/' + key" mascot/>
    <section class="staff-content">
      <Accounts v-if="section[0] === 'accounts'" :school="school"/>
      <Registry v-else :key="section[0]" :kind="section[0]" :title="section[1]" :school="school"/>
    </section>
  </div>
</template>
