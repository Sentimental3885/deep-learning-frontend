<script setup>
import { computed } from 'vue'
const props = defineProps({ kind:String, label:String, count:[Number,String] })
const digits = computed(() => String(props.count))
const unit = computed(() => props.kind === 'incompleteTodo' ? '项' : '份')
const red = 'url(#dots-' + props.kind + ')'
// Cut-corner numerals on a 28 × 44 grid, independent of installed fonts.
const glyphs = [
  'M6 0H22L28 6V38L22 44H6L0 38V6Z M10 9V35H18V9Z',
  'M2 6L14 0H21V35H27V44H1V35H10V13L2 16Z',
  'M0 6L6 0H22L28 6V20L10 33V35H28V44H0V29L18 16V9H10V15H0Z',
  'M0 6L6 0H22L28 6V18L24 22L28 26V38L22 44H6L0 38V30H10V35H18V26H9V18H18V9H10V14H0Z',
  'M12 0H25V25H28V34H25V44H15V34H0V25Z M15 13L9 25H15Z',
  'M0 0H28V9H10V17H22L28 23V38L22 44H6L0 38V31H10V35H18V26H0Z',
  'M6 0H22L28 6V13H18V9H10V17H22L28 23V38L22 44H6L0 38V6Z M10 26V35H18V26Z',
  'M0 0H28V9L15 44H4L17 9H0Z',
  'M6 0H22L28 6V18L24 22L28 26V38L22 44H6L0 38V26L4 22L0 18V6Z M10 9V18H18V9Z M10 26V35H18V26Z',
  'M6 0H22L28 6V38L22 44H6L0 38V31H10V35H18V27H6L0 21V6Z M10 9V18H18V9Z',
]
</script>

<template>
  <button type="button" class="stat" aria-haspopup="dialog" :aria-label="label + ' ' + digits + unit">
    <span class="text">{{ label }}
      <strong aria-hidden="true">
        <svg :viewBox="'-3 0 ' + (digits.length * 32 + 3) + ' 44'" :style="{width: (digits.length*32+3)/44+'em'}">
          <path v-for="(digit,i) in digits" :key="i" :d="glyphs[digit]" fill="currentColor" fill-rule="evenodd" :transform="'translate('+ (32*i+2) +' 0) skewX(-5)'"/>
        </svg>
        <small>{{ unit }}</small>
        <svg v-if="kind==='nearDeadline' && Number(count)" class="rays" viewBox="0 0 24 24"><path d="M3 11L5 1M9 15L18 6M13 21L23 18" stroke="#ee3625" stroke-width="3.5"/></svg>
      </strong>
    </span>
    <svg class="print" aria-hidden="true" viewBox="0 0 100 100" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" fill="#fffefa">
      <defs>
        <pattern :id="'dots-'+kind" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <circle cx="2" cy="2" r="1.05" fill="#f03528" stroke="none"/>
        </pattern>
        <pattern v-if="kind==='graded'" id="blue-print" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <circle cx="2" cy="2" r="1.1" fill="currentColor" stroke="none"/>
        </pattern>
      </defs>
      <g v-if="kind==='pendingSubmission'">
        <path d="M1 91Q34 87 26 63C18 44 -3 69 18 74Q33 77 39 54" stroke="#eb3626" stroke-dasharray="4 5" stroke-width="2" fill="none"/>
        <path d="M6 31L95 10L72 62L47 48L35 64L31 42Z"/>
        <path d="M6 31L95 10L31 42ZM35 64L40 44L95 10L72 62L47 48Z" :fill="red"/>
        <path d="M31 42L35 64L40 44L95 10Z M40 44L47 48"/>
      </g>
      <g v-else-if="kind==='nearDeadline'" transform="rotate(10 50 54)">
        <path d="M45 21V12H55V21M68 26L75 17L81 23L74 31"/>
        <rect x="40" y="3" width="20" height="10" rx="2" :fill="red"/>
        <circle cx="50" cy="56" r="37"/>
        <circle cx="50" cy="56" r="31" stroke-width="1.6"/>
        <path d="M50 26A30 30 0 1 1 49.9 26Z" :fill="red" stroke="none"/>
        <path d="M50 26A30 30 0 0 1 69 33L50 56Z" fill="white" stroke="none"/>
        <path v-for="n in 12" :key="n" d="M50 26V29" :transform="'rotate('+n*30+' 50 56)'" stroke-width="1.5"/>
        <path d="M50 56L67 36" stroke="#ef3425" stroke-width="4"/>
        <circle cx="50" cy="56" r="3"/>
      </g>
      <g v-else-if="kind==='graded'">
        <path d="M28 21L95 18L81 94L13 91Z" fill="url(#blue-print)" stroke="none"/>
        <path d="M22 12L87 10L75 85L8 83Z"/>
        <path d="M31 26L74 25M29 34L66 33M27 42H43M25 50H39M23 58H34M21 66H33" stroke-width="1.6"/>
        <g transform="rotate(-13 55 60)" stroke="#ed2d22">
          <rect x="40" y="49" width="28" height="22" rx="2" :fill="red"/>
          <path d="M46 59L51 65L63 54" stroke-width="4" fill="none"/>
        </g>
      </g>
      <g v-else transform="translate(6 0) skewX(-6)">
        <rect x="26" y="23" width="63" height="73" rx="5" :fill="red" stroke="none"/>
        <rect x="17" y="16" width="63" height="73" rx="5"/>
        <path d="M33 25V13H42C42 2 56 2 56 13H65V25Z"/>
        <circle cx="49" cy="13" r="1.8" fill="currentColor"/>
        <g v-for="n in 3" :key="n" :transform="'translate(0 '+(n-1)*17+')'" stroke-width="2">
          <rect x="28" y="35" width="10" height="10"/>
          <path d="M46 39H69"/>
          <path v-if="n<3" d="M29 38L33 43L41 33" fill="none" stroke="#ed2d22" stroke-width="3"/>
        </g>
      </g>
    </svg>
  </button>
</template>

<style scoped>
.stat { display:flex; justify-content:space-between; align-items:center; padding:12px 2vw; gap:5px; background:none; border:0; color:#111; text-align:left; min-width:0 }
.stat { position:relative; isolation:isolate }
.stat::before {
  content:"";
  position:absolute;
  inset:14% 4% 13%;
  z-index:-1;
  pointer-events:none;
  background:#dcef70a6;
  clip-path:polygon(2% 7%, 96% 2%, 99% 9%, 98% 32%, 100% 49%, 98% 68%, 99% 88%, 95% 93%, 1% 99%, 2% 84%, 0 64%, 1% 39%, 0 22%);
  transform:scaleX(0) rotate(-1deg);
  transform-origin:left center;
}
.stat:focus-visible::before { transform:scaleX(1) rotate(-1deg) }
@media (hover:hover) {
  .stat:hover::before { transform:scaleX(1) rotate(-1deg) }
}
.stat:focus-visible { outline-offset:-4px }
.text { font-size:clamp(16px,1.45vw,23px); font-weight:900; -webkit-text-stroke:.025em; white-space:nowrap }
strong { display:flex; align-items:end; margin-top:8px; position:relative; font-size:clamp(32px,2.9vw,48px); color:#083bb7 }
strong svg { height:1em }
small { color:#111; font-size:.39em; margin-left:.2em; font-weight:800 }
.rays { position:relative; width:.47em; height:.47em; top:-.6em; margin-left:-.35em }
.print { width:42%; max-width:98px; min-width:0; color:#0b318f }
@media(prefers-reduced-motion:no-preference) {
  .stat::before { transition:transform .24s cubic-bezier(.22,.7,.3,1) }
  .print { transition:transform .23s ease }
  .stat:hover .print { transform:translate(2px,-3px) rotate(5deg) }
}
@media(max-width:760px) {
  .stat { padding:11px 2vw }
  .print { max-width:70px }
}
@media(max-width:480px) {
  .text { font-size:14px }
  strong { font-size:26px }
}
</style>
