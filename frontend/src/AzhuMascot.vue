<script setup>
defineProps({ full: Boolean, mail: Boolean, timer: Boolean, pose: String })
</script>

<template>
  <svg class="azhu-character" :viewBox="timer ? '7 8 282 184' : mail ? '76 8 166 180' : full ? '7 8 250 188' : '81 6 153 153'"
    :data-pose="pose || undefined" aria-hidden="true" focusable="false" fill="#200e20" stroke-linecap="round" stroke-linejoin="round">
    <g v-if="full || mail || timer">
      <g v-if="!mail" class="ginkgo">
        <path d="M133 162l-16 3q-5 2-9-4l-14-17q-3-4-9-2l-18 6q-7 2-10-5l-6-11"
          fill="none" stroke="#d2f51e" stroke-width="11"/>
        <path fill="#d8fa20" d="M56 143Q46 135 23 142C8 145 12 129 32 113L39 120L37 110Q58 97 65 106C70 112 54 119 56 143Z"/>
        <path d="M53 140Q44 130 28 126M52 138Q46 124 50 115" stroke="#b3d914" stroke-width="2.8" fill="none"/>
      </g>
      <path d="M119 129C130 110 206 99 211 135Q217 155 199 172C220 165 228 177 207 186Q193 192 181 182L170 171L152 173Q147 194 125 186C111 181 120 172 128 169Q116 155 119 129Z"/>
      <g v-if="full && !mail && !timer" class="wave">
        <path d="M197 132Q209 128 219 118C235 103 247 128 226 140Q215 147 202 148Z"/>
        <path d="M235 104l4-6m2 14 8-6" fill="none" stroke="#200e20" stroke-width="4.5"/>
      </g>
    </g>
    <g v-if="timer">
      <path d="M193 139Q214 128 225 104Q232 92 242 98Q253 108 238 126Q222 145 204 150Z"/>
      <g transform="translate(254 84) rotate(12)" stroke="#163f98" stroke-width="4">
        <circle r="24" fill="#fff5dc"/>
        <circle r="18" fill="none" stroke="#d74532" stroke-width="2" stroke-dasharray="1 4"/>
        <path d="M-5-24v-8H5v8M-9-32H9M17-18l5-6M0 0l10-11" fill="none"/>
        <circle r="2.5" fill="#163f98"/>
      </g>
      <ellipse cx="236" cy="106" rx="10" ry="8"/>
    </g>
    <g v-if="mail" transform="rotate(-8 170 146)">
      <rect x="131" y="121" width="81" height="54" rx="8" fill="#ffe0a0" stroke="#482735" stroke-width="5"/>
      <path d="M135 127l37 26 36-26" fill="none" stroke="#86532e" stroke-width="4"/>
      <circle cx="172" cy="152" r="7" fill="#b74641"/>
      <ellipse cx="131" cy="151" rx="12" ry="9" transform="rotate(22 131 151)"/>
      <ellipse cx="211" cy="151" rx="12" ry="9" transform="rotate(-24 211 151)"/>
    </g>
    <path d="M132 136C99 141 79 115 86 88Q92 62 126 53C146 28 188 24 211 48C242 81 233 117 194 129Q160 140 132 136Z"/>
    <path d="M124 130C103 110 112 66 141 52M147 51Q173 39 192 57M210 118Q205 123 193 126"
      fill="none" stroke="#382039" stroke-width="2.6"/>
    <path fill="#fff9ed" d="M141 111C135 96 146 88 162 83C181 77 186 54 204 61C219 67 229 94 216 106C202 120 150 132 141 111Z"/>
    <g transform="rotate(-21 188 94)">
      <g class="eyes">
        <ellipse cx="172" cy="94" rx="5" ry="8"/>
        <ellipse cx="206" cy="93" rx="5" ry="8"/>
      </g>
      <path d="M185 99q3 4 7 0" stroke="#200e20" stroke-width="3" fill="none"/>
    </g>
    <g stroke="#200e20" stroke-width="1.8" fill="#fff9ed">
      <path d="M130 50C110 42 111 25 125 36C118 11 134 12 139 26C144 8 153 25 148 36L139 49Z"/>
      <path d="M125 36Q128 42 136 46M139 26Q142 31 142 40" fill="none"/>
      <path fill="#123cea" d="M115 61Q104 43 134 46Q151 17 160 43Q150 44 141 53Q125 49 115 61Z"/>
    </g>
    <path v-if="full" d="M153 139C143 121 114 133 108 146Q103 158 121 156Q136 155 145 148" stroke="#352035" stroke-width="2"/>
    <g v-if="pose === 'cover'" class="privacy-leaf">
      <path d="M163 94Q154 117 138 136" stroke="#a8c727" stroke-width="5" fill="none"/>
      <path d="M163 99C153 94 144 80 149 73Q155 66 168 72Q182 62 196 68Q212 65 220 77Q223 88 207 95Q182 105 163 99Z" fill="#d8fa20" stroke="#8ca822" stroke-width="2"/>
      <path d="M163 98q12-17 25-23m-25 23q1-15-8-22m8 22q25-9 47-17" fill="none" stroke="#9ebb27" stroke-width="2"/>
      <ellipse cx="141" cy="134" rx="13" ry="9" transform="rotate(-38 141 134)"/>
    </g>
  </svg>
</template>

<style scoped>
[data-pose="look"] .eyes { translate: 4px 0; }
@media (prefers-reduced-motion: no-preference) {
  .eyes { transform-origin: 189px 94px; animation: blink 5.6s infinite; }
  .ginkgo { transform-origin: 132px 162px; animation: sway 3.8s ease-in-out infinite alternate; }
  .azhu-speaking .wave, .assistant-entry:hover .wave, .azhu-greet:hover .wave {
    transform-origin: 202px 141px; animation: hello .42s ease-in-out 3;
  }
  [data-pose="success"] .wave { transform-origin:202px 141px; animation:hello .38s ease-in-out; }
  .privacy-leaf { transform-origin:141px 134px; animation:raise-leaf .25s ease-out both; }
}
@keyframes raise-leaf { from { transform:rotate(34deg); opacity:0; } }
@keyframes blink { 0%, 92%, 96%, 100% { transform: scaleY(1) } 94% { transform: scaleY(.1) } }
@keyframes sway { from { transform: rotate(-3deg) } to { transform: rotate(6deg) } }
@keyframes hello { 50% { transform: rotate(-15deg) } }
</style>
