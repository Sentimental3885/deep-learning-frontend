<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowRight, BookOpen, CalendarDays, ClipboardCheck, Files, MessageSquare, PencilLine, School, UsersRound } from 'lucide-vue-next'
import { session } from '../api'
import { contributors } from '../contributors'
import ThemeSwitch from '../ThemeSwitch.vue'
import SiteFooter from '../SiteFooter.vue'
import AzhuMascot from '../AzhuMascot.vue'
import LoginPoster from './LoginPoster.vue'

const route = useRoute()
const team = computed(() => route.path === '/team')
const roles = [
  { name:'学生', icon:BookOpen, text:'查看课表和作业截止时间，整理课程笔记，提交个人或小组作业。' },
  { name:'教师', icon:PencilLine, text:'发布课件和作业，解答课程问题，查看学生提交的成果并给出评语。' },
  { name:'学校管理员', icon:CalendarDays, text:'管理本校学期和课程，安排授课教师及上课时间。' },
  { name:'超级管理员', icon:School, text:'添加学校、维护学校信息，为各校创建管理员账号。' },
]
const study = [
  { title:'安排本周复习', icon:CalendarDays, text:'在「本周课业」选中一天，查看当天要交的作业和个人待办。把复习计划拆成几件小事，设置提醒时间，到点就能在首页看到提示。' },
  { title:'把难点问明白', icon:MessageSquare, text:'遇到看不懂的代码，可以问 AI 学习助手阿竹：“这段递归为什么会停下来？”再请它用一个小例子逐步解释，把关键步骤记进课程笔记。' },
  { title:'和同学交换思路', icon:UsersRound, text:'对作业要求有疑问，可以在课程答疑里附上截图或文件。想看看同一道题还有哪些解法，就把自己的思路写成帖子，发到学习论坛。' },
]
const steps = [
  { title:'教务开课', icon:CalendarDays, headline:'先把课排进课表', text:'学校管理员安排学期、授课教师和上课时间。学生用课程码加入后，就能在自己的周课表里找到这门课。', line:'Web 技术实验', note:'周三 · 第 3–4 节', stamp:'已开课' },
  { title:'教师布置', icon:Files, headline:'把要求和资料一起发给学生', text:'教师发布小组作业，附上设计要求和参考资料。学生从学习乐园就能看到截止时间，点开即可查看详情。', line:'设计校园活动网站', note:'附件 · 设计要求.pdf', stamp:'已发布' },
  { title:'小组协作', icon:UsersRound, headline:'每个人都知道下一步做什么', text:'组长分配任务，成员更新进度，把各自的文件上传到共享空间。组长选好最终版本，代表全组提交。', line:'首页设计与开发', note:'共享成果 · 首页原型.pdf', stamp:'已提交' },
  { title:'批改反馈', icon:ClipboardCheck, headline:'带着反馈开始下一次练习', text:'教师查看提交记录、评分并发布评语。组员从课间信箱回到同一份作业，查看成绩和改进建议。', line:'小组作业反馈', note:'建议给移动端菜单加上文字提示。', stamp:'已评分' },
]
const index = ref(0)
const step = computed(() => steps[index.value])
const pose = ref('')
</script>

<template>
  <div class="showcase">
    <header>
      <RouterLink to="/about" class="brand"><img src="/deep-learning-azhu.png" alt="Deep Learning"></RouterLink>
      <nav aria-label="项目导航">
        <RouterLink to="/about">项目介绍</RouterLink>
        <RouterLink to="/team">开发团队</RouterLink>
      </nav>
      <ThemeSwitch/>
    </header>
    <main>
      <section class="cover" :class="{ team }">
        <div class="intro">
          <h1 v-if="team">认识开发团队</h1>
          <h1 v-else>Deep Learning<br>AI 辅助学习平台</h1>
          <p v-if="team">我们是开发 Deep Learning 的课程设计小组。从梳理师生需求、设计阿竹，到编写前后端代码、准备测试数据和部署系统，{{ contributors.length }} 位成员共同完成了这个项目。</p>
          <p v-else>Deep Learning 把课表、课程资料、作业和反馈放在一起。学生可以按周安排学习，遇到难题时向 AI 助手阿竹提问。教师可以查看小组提交的成果，给出具体的改进建议。</p>
          <RouterLink class="enter" :to="session.account ? '/' : '/login'" @mouseenter="pose='success'" @mouseleave="pose=''">
            {{ session.account ? '回到工作区' : '登录系统' }} <ArrowRight :size="18"/>
          </RouterLink>
        </div>
        <AzhuMascot v-if="team" full pose="success" class="friend"/>
        <LoginPoster v-else illustration :pose="pose" :length="0" @pointerenter="pose='cover'" @pointerleave="pose=''"/>
      </section>
      <section v-if="team" class="people">
        <h2>小组成员介绍</h2>
        <div class="members">
          <article v-for="person in contributors" :key="person.name">
            <div class="portrait" aria-hidden="true">{{ person.name[0].toUpperCase() }}</div>
            <div>
              <h3>{{ person.name }}</h3>
              <strong>{{ person.role }}</strong>
              <p>{{ person.bio }}</p>
              <ul><li v-for="task in person.work" :key="task">{{ task }}</li></ul>
            </div>
          </article>
        </div>
      </section>
      <template v-else>
      <section class="story">
        <h2>一份小组作业的旅程</h2>
        <div class="steps" role="group" aria-label="切换业务流程">
          <button v-for="(item,i) in steps" :key="item.title" :aria-pressed="i === index" @click="index = i">
            <component :is="item.icon" :size="18"/>{{ item.title }}
          </button>
        </div>
        <div class="folder" aria-live="polite">
          <div>
            <h3>{{ step.headline }}</h3>
            <p>{{ step.text }}</p>
            <button class="next" @click="index = (index + 1) % steps.length">
              {{ index === steps.length - 1 ? '重新演示' : steps[index + 1].title }} <ArrowRight :size="16"/>
            </button>
          </div>
          <div class="paper" :key="index">
            <small><PencilLine :size="15"/> 课堂示例</small>
            <b>{{ step.line }}</b>
            <span>{{ step.note }}</span>
            <strong>{{ step.stamp }}</strong>
          </div>
        </div>
      </section>
      <section>
        <h2>课后，怎么用好学习平台？</h2>
        <div class="study">
          <div v-for="item in study" :key="item.title">
            <h3><component :is="item.icon" :size="20" aria-hidden="true"/>{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </div>
        </div>
      </section>
      <section>
        <h2>不同角色可以做什么？</h2>
        <dl class="roles">
          <div v-for="role in roles" :key="role.name">
            <dt><component :is="role.icon" :size="19" aria-hidden="true"/>{{ role.name }}</dt>
            <dd>{{ role.text }}</dd>
          </div>
        </dl>
        <RouterLink class="next meet" to="/team">认识开发团队 <ArrowRight :size="16"/></RouterLink>
      </section>
      </template>
    </main>
    <SiteFooter/>
  </div>
</template>

<style scoped>
.showcase { width:min(1120px,92%); margin:auto; display:flex; flex-direction:column; min-height:100svh; }
main { flex:1; padding-bottom:48px; }
header, nav, .enter, button, small, ul { display:flex; align-items:center; }
header { justify-content:space-between; padding:4px 0; gap:clamp(10px,3vw,40px); }
nav { margin-left:auto; gap:26px; font-weight:600; font-size:15px; }
nav a { padding:10px 0; border-bottom:3px solid transparent; }
nav a:hover, nav .router-link-active { color:var(--blue); border-color:#f4c431; }
.cover { display:grid; grid-template-columns:56% 44%; background:#ffe173; border-radius:26px; overflow:hidden; }
html[data-theme=dark] .cover { background:#b6c6e0; }
.intro { padding:clamp(36px,5vw,72px) 0 clamp(36px,5vw,72px) 10%; color:#251124; }
h1 { font-size:clamp(30px,4.2vw,56px); max-width:8em; text-wrap:balance; }
p { margin-top:16px; line-height:1.85; color:var(--muted); }
.intro p { max-width:29em; color:inherit; }
.enter { width:fit-content; margin-top:24px; background:#251124; color:white; padding:13px 23px; gap:18px; border-radius:12px; font-weight:bold; }
.cover.team { background:#dce9ff; }
.friend { width:75%; align-self:end; justify-self:center; }
h2 { margin:36px 0 20px; font-size:clamp(22px,2vw,28px); }
h3 { font-size:21px; }
.steps { display:flex; gap:5px; }
button { border:0; gap:8px; font-weight:600; }
.steps button { background:#e2e8f2; color:#495c77; padding:14px 24px; border-radius:14px 14px 0 0; }
.steps button:hover { background:#d4def3; }
.steps button[aria-pressed=true] { color:var(--blue); background:white; box-shadow:inset 0 4px var(--blue); }
.folder, .members { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
.folder { align-items:center; padding:36px 5%; background:white; gap:7%; border-radius:0 18px 18px 18px; }
.next { padding:10px 0; margin-top:12px; color:var(--blue); background:none; }
.paper {
  position:relative; padding:16px 24px 40px 48px; transform:rotate(-2deg);
  border:1px solid #e7e3d9; box-shadow:2px 5px 12px #16264312;
  background:linear-gradient(90deg,transparent 33px,#fac2bb 33px 34px,transparent 34px),
    repeating-linear-gradient(#fffefa 0 31px,#dbe4f1 31px 32px);
  line-height:32px;
}
.paper::before, .portrait::before {
  content:''; position:absolute; top:-9px; left:38%; width:24%; height:20px;
  background:#ffde6caa; transform:rotate(6deg);
}
small { gap:6px; color:var(--muted); }
.paper b { display:block; font-size:19px; }
.paper strong { position:absolute; bottom:10px; right:16px; transform:rotate(-10deg); padding:0 10px; border:2px solid; border-radius:6px; color:#c63932; }
.members { gap:22px; }
.study,.roles { background:white; border-radius:18px; padding:28px 4%; }
.study { display:grid; grid-template-columns:repeat(3,1fr); gap:4%; }
.study h3,.roles dt,.meet { display:flex; align-items:center; gap:10px; font-weight:700; }
.study h3 { font-size:18px; }
.study svg,.roles svg { color:var(--blue); }
.study p,.roles dd { font-size:15px; color:var(--muted); line-height:1.8; margin:10px 0 0; }
.roles { margin:0; padding-block:8px; }
.roles div { display:grid; grid-template-columns:11em 1fr; align-items:center; padding:16px 0; }
.roles div + div { border-top:1px dashed #dbe4f1; }
.roles dd { margin:0; }
.meet { width:fit-content; }
article { display:flex; gap:24px; background:white; border-radius:18px; padding:32px; }
.portrait { position:relative; flex:none; width:84px; height:92px; text-align:center; font:bold 46px/84px Georgia; background:#dce9ff; border:5px solid white; box-shadow:0 3px 12px #23324b26; transform:rotate(-6deg); }
.portrait::before { width:65%; left:17%; top:-12px; }
article:nth-child(even) .portrait { background:#ddeb9f; transform:rotate(5deg); }
article strong { display:block; margin-top:6px; color:var(--blue); font-size:14px; }
ul { list-style:none; margin:20px 0 0; padding:0; gap:10px; flex-wrap:wrap; }
li { font-size:13px; box-shadow:inset 0 -8px #ffe17385; }
@media(max-width:900px) {
  .members { grid-template-columns:1fr; }
  .steps button { flex:1; justify-content:center; padding:12px 4px; }
}
@media(max-width:760px) {
  .study,.roles div { grid-template-columns:1fr; gap:8px; }
  .study,.roles { padding-inline:20px; }
  .study { gap:24px; }
  header { min-height:68px; }
  header .brand { width:clamp(74px,29vw,160px); }
  nav { gap:10px; font-size:13px; white-space:nowrap; }
  .cover, .folder { grid-template-columns:1fr; }
  .intro { padding:26px 24px 0; }
  .intro p { font-size:14px; margin-top:10px; }
  .enter { margin-top:14px; padding:10px 18px; }
  .cover .poster, .friend { height:clamp(165px,45vw,245px); }
  .steps button { flex-direction:column; font-size:13px; }
  .folder { gap:24px; padding:24px 18px; border-radius:0 0 18px 18px; }
  .paper { padding:16px 10px 48px 40px; font-size:14px; }
  article { padding:24px; flex-wrap:wrap; gap:16px; }
  .portrait { width:60px; height:66px; font-size:34px; line-height:56px; }
}
@media(prefers-reduced-motion:no-preference) {
  .paper { animation:place .36s ease-out; }
  @keyframes place { from { opacity:0; transform:translateY(-12px) rotate(3deg); } }
  .portrait, .enter svg, .next svg { transition:transform .25s; }
  article:hover .portrait { transform:rotate(0) scale(1.06); }
  .enter:hover svg, .next:hover svg { transform:translateX(5px); }
}
</style>
