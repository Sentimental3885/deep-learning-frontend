<script setup>
defineProps({ illustration: Boolean, pose: String, length: Number })
</script>

<template>
  <div class="poster" :class="{ illustration }">
    <div v-if="!illustration" class="wordmark"><img src="/deep-learning-azhu.png" alt="Deep Learning"></div>
    <svg viewBox="0 0 824 700" aria-hidden="true" :class="pose" fill="#251124" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <radialGradient id="desk-halo">
          <stop stop-color="#fff7bf" stop-opacity=".94"/>
          <stop offset=".35" stop-color="#ffb939" stop-opacity=".42"/>
          <stop offset="1" stop-color="#ffb334" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="desk-light" x1="625" y1="146" x2="344" y2="583" gradientUnits="userSpaceOnUse">
          <stop stop-color="#fff7c5" stop-opacity=".86"/>
          <stop offset=".34" stop-color="#ffcc72" stop-opacity=".43"/>
          <stop offset=".72" stop-color="#ffa642" stop-opacity=".16"/>
          <stop offset="1" stop-color="#ffb146" stop-opacity="0"/>
        </linearGradient>
        <filter id="desk-soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="13"/>
        </filter>
      </defs>
      <g class="night">
        <circle cx="619" cy="151" r="242" fill="url(#desk-halo)"/>
        <g stroke="#171725" stroke-width="26" fill="none">
          <path d="M760 677L796 271L663 80"/>
          <path d="M760 677L796 271L663 80" stroke="#8491ad" stroke-width="14"/>
          <path d="M754 677L790 271L658 82" stroke="#ffe0a3" stroke-width="4"/>
        </g>
        <circle cx="796" cy="271" r="21" fill="#ffbd4c" stroke="#181824" stroke-width="7"/>
        <circle cx="796" cy="271" r="6"/>
        <path d="M116 586Q132 474 306 478Q482 462 536 587Z"/>
      </g>
      <g class="tail">
        <path d="M480 687Q562 692 577 654T642 611L692 548" fill="none" stroke="#bfd900" stroke-width="49"/>
        <path fill="#c5df00" d="M660 600C680 520 607 505 635 453Q670 400 747 447L728 497L767 466Q810 489 813 555C812 607 751 537 660 600"/>
        <path fill="none" stroke="#94b900" stroke-width="6" d="M687 560Q705 521 693 481M687 560Q724 521 755 527"/>
      </g>
      <g class="head">
        <path d="M-40 381C31 197 161 164 260 167C409 125 551 201 601 357Q663 544 514 646L478 736H114Q-67 621-40 381"/>
        <path d="M125 268Q158 213 226 179" stroke="#42273e" stroke-width="13" fill="none"/>
        <g stroke="#251124" stroke-width="13" fill="#fffaef">
          <path d="M161 208C69 199 20 138 47 113Q59 101 101 116C73 31 129-30 177 72C205-22 276 11 254 111L220 184Z"/>
          <path d="M101 116Q151 128 167 191M177 72Q208 130 199 169" fill="none"/>
          <path fill="#0746ed" stroke="none" d="M52 280C-5 250 94 162 163 194C192 86 319 103 302 182C291 224 214 209 177 229Q104 314 52 280"/>
        </g>
        <path fill="#fff9ed" d="M181 491C170 407 274 403 338 356C409 304 424 242 497 298C582 362 612 506 523 569C413 647 201 627 181 491Z"/>
        <g class="gaze" :style="{ '--shift': Math.min(length*1.5,20)-8+'px' }">
          <g class="blink">
            <ellipse cx="332" cy="491" rx="26" ry="40" transform="rotate(-20 332 491)"/>
            <ellipse cx="491" cy="413" rx="25" ry="39" transform="rotate(-21 491 413)"/>
          </g>
        </g>
        <path d="M408 481Q429 493 442 467" stroke="#251124" stroke-width="12" fill="none"/>
        <path class="marks" d="M601 244l19-32m8 58 28-15" stroke="#251124" stroke-width="15"/>
      </g>
      <g class="day-hands" stroke="#fff9ed" stroke-width="7" fill="#30192e">
        <g class="arm left">
          <path d="M-48 425 Q-63 192 -58 63 C-58 36 -75 2 -54 -25 Q-45 -36 -31 -33 C-24 -58 8 -60 19 -40 C44 -47 61 -25 59 2 Q57 31 41 57 Q46 200 61 425Z"/>
          <path d="M-31 -33l-2 12M19 -40l2 12" stroke="#59364e" stroke-width="5"/>
        </g>
        <g class="arm right">
          <path d="M-53 425 Q-46 191 -42 57 C-55 39 -71 -5 -49 -29 Q-40 -40 -20 -39 C-10 -62 24 -57 31 -34 C56 -35 70 -9 60 25 Q54 49 57 78 Q66 222 51 425Z"/>
          <path d="M-20 -39l-2 12M31 -34l2 12" stroke="#59364e" stroke-width="5"/>
        </g>
      </g>
      <g class="night homework">
        <path fill="#9d664b" d="M-5000 565H2400V700H-5000Z"/>
        <path fill="#e6ac6d" d="M-5000 565H2400V670H-5000Z"/>
        <path d="M752 565L748 600H770L774 565" fill="#8491ad" stroke="#171725" stroke-width="7"/>
        <path d="M691 627Q690 592 725 592H789Q825 592 828 627Z" fill="#f5ad3a" stroke="#181824" stroke-width="7"/>
        <path fill="#193eab" stroke="#231c39" stroke-width="6" d="M105 549H617L690 674Q538 656 394 686L359 686Q204 658 28 674Z"/>
        <path fill="#eac999" stroke="#794f40" stroke-width="4" d="M111 546H607L672 657Q528 638 376 676Q230 641 44 660Z"/>
        <path fill="#fff8db" stroke="#b98555" stroke-width="4" d="M52 642L116 534Q255 511 367 548Q475 512 600 533L665 639Q516 619 376 665Q230 622 52 642Z"/>
        <path stroke="#dcb37b" stroke-width="5" d="M367 548L376 665"/>
        <path stroke="#b6bdd1" stroke-width="3" fill="none" d="M139 551Q232 541 334 563M123 584Q225 573 337 595M107 615Q230 604 342 627M406 564Q481 542 585 549M410 595Q505 572 602 580M415 627Q518 600 620 611"/>
        <path fill="#2050cd" d="M451 647L470 689L486 675L509 680L490 638Z"/>
        <path fill="#30192e" stroke="#fff5dc" stroke-width="6" d="M499 509C541 499 593 540 564 576Q551 594 533 582Q512 601 493 585C465 598 449 575 457 555Q465 528 499 509Z"/>
        <path class="ink" pathLength="1" stroke="#25469c" stroke-width="5" fill="none"/>
        <g class="writer">
          <g transform="rotate(-36)" stroke="#29192d" stroke-width="5">
            <path fill="#ffbf29" d="M-15 -27V-207Q-15 -217 -5 -217H5Q15 -217 15 -207V-27L0 0Z"/>
            <path fill="#ff8280" d="M-15 -189V-207Q-15 -217 -5 -217H5Q15 -217 15 -207V-189Z"/>
            <path stroke="#fff1ac" d="M-6 -178V-36"/>
            <path fill="#ffdfac" d="M-15 -27H15L0 0Z"/>
            <path d="M-5 -9H5L0 0Z"/>
          </g>
          <path fill="#30192e" stroke="#fff5dc" stroke-width="6" d="M-124 -86C-101 -112 -56 -94 -46 -76Q-18 -71 -25 -50Q-10 -29 -32 -21C-56 -4 -113 -14 -129 -40Q-143 -63 -124 -86Z"/>
          <path d="M-25 -50l-16 4" stroke="#67445a" stroke-width="5"/>
        </g>
      </g>
      <g class="night">
        <path d="M562 102L681 186L565 724L-35 412Z" fill="url(#desk-light)" filter="url(#desk-soft)"/>
        <g transform="translate(620 148) rotate(34)">
          <rect x="-24" y="-107" width="48" height="47" rx="15" fill="#ffb339" stroke="#211829" stroke-width="7"/>
          <path d="M-83 0Q-60 -90 0 -84Q60 -90 83 0Z" fill="#ffbd43" stroke="#211829" stroke-width="7"/>
          <path d="M-52 -32Q-40 -54 -22 -60" stroke="#ffea99" stroke-width="9" fill="none"/>
          <ellipse rx="84" ry="17" fill="#fff2a8" stroke="#ac591f" stroke-width="5"/>
          <circle r="110" fill="url(#desk-halo)"/>
          <path d="M-27 0Q-26 27 0 27Q26 27 27 0Q0 -6 -27 0" fill="#ffffea"/>
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.poster {position:relative;overflow:hidden;border-radius:clamp(18px,2vw,36px);background:#ffe173;container-type:size}
.wordmark {position:absolute;left:8%;top:6%;width:min(75%,78cqh);aspect-ratio:5;overflow:hidden}
.wordmark img {position:absolute;width:148%;max-width:none;right:0;top:-98%}
svg {position:absolute;bottom:0;left:0;width:min(100%,88cqh);overflow:visible}
.head,.gaze {transition:transform .4s cubic-bezier(.2,.85,.32,1.08)}
.head {transform-origin:310px 602px}
.look .head {transform:rotate(4deg)}
.look .gaze {transform:translate(var(--shift),9px)}
.arm {transform-origin:0 290px;transition:transform .42s cubic-bezier(.42,0,.26,1)}
.left {transform:translate(149px,657px) rotate(-11deg);transition-delay:55ms}
.right {transform:translate(428px,658px) rotate(8deg)}
.cover .head {transform:translateY(12px) rotate(2deg)}
.cover .arm {transition:transform .48s cubic-bezier(.31,.02,.2,1.09) 65ms}
.cover .left {transform:translate(132px,424px) rotate(44deg)}
.cover .right {transform:translate(548px,424px) rotate(-10deg);transition-delay:130ms}
.blink ellipse {transition:ry .14s ease .23s}
.cover .blink ellipse {ry:4px;transition-delay:0s}
.marks {transition:opacity .18s}
.cover .marks {opacity:0}
.success .head {transform:translateY(-28px) rotate(-4deg)}
.night {display:none;pointer-events:none}
html[data-theme=dark] .night {display:inline}
html[data-theme=dark] .marks,html[data-theme=dark] .day-hands {display:none}
html[data-theme=dark] .head {transform-origin:310px 350px;transform:translate(-35px,-48px) rotate(15deg) scale(.83)}
html[data-theme=dark] .gaze {transform:translate(-7px,24px)}
html[data-theme=dark] .blink ellipse {ry:36px}
.homework {
  --line:path("M222 568q12 -20 12 -4t13 -1q9 -11 8 5t16 -1q14 -21 12 2t15 -1q6 -9 9 4t18 1");
}
.ink {d:var(--line);stroke-dasharray:1}
.writer {offset-path:var(--line);offset-rotate:0deg;offset-anchor:0 0;offset-distance:100%}
html[data-theme=dark] .poster {background:#b6c6e0}
html[data-theme=dark] .poster svg {filter:invert(1) hue-rotate(180deg) drop-shadow(0 0 1px #fff9)}
html[data-theme=dark] .poster .wordmark img {filter:none}
@media(prefers-reduced-motion:no-preference){
 .tail{transform-origin:500px 688px;animation:sway 3s ease-in-out infinite alternate}
 svg:not(.cover) .blink ellipse{animation:blink 5.5s infinite}
 html[data-theme=dark] .writer {animation:write 4s linear infinite}
 html[data-theme=dark] .ink {animation:draw 4s linear infinite}
 html[data-theme=dark] .head {animation:nod 4s ease-in-out infinite}
}
@keyframes write {
  0%,10% {offset-distance:0%;transform:translateY(0)}
  76% {offset-distance:100%;transform:translateY(0)}
  86% {offset-distance:75%;transform:translateY(-23px)}
  97%,100% {offset-distance:0%;transform:translateY(0)}
}
@keyframes draw {
  0%,10% {stroke-dashoffset:1;opacity:1}
  76%,82% {stroke-dashoffset:0;opacity:1}
  95%,100% {stroke-dashoffset:0;opacity:0}
}
@keyframes nod {36%{translate:3px 6px}76%{translate:11px 3px}87%{translate:4px -4px}}
@keyframes sway{to{transform:rotate(-6deg)}}
@keyframes blink{92%,96%{ry:40px}94%{ry:4px}}
@media(max-width:760px){
 .wordmark{top:33%;left:5%;width:46%}
 svg{left:auto;right:0;width:min(47%,107cqh)}
}
@media(prefers-reduced-motion:reduce){.head,.arm,.cover .arm,.blink ellipse,.gaze,.marks{transition:none}}
.illustration svg { width:min(100%,116cqh); left:50%; transform:translateX(-50%); }
</style>
