<script setup>
import { computed, useId } from 'vue'

const props = defineProps({ full: Boolean })
const maskId = useId()
const art = import.meta.env.BASE_URL + 'azhu-approved.png'

// Frame the two poses in the approved illustration without repainting the character.
const body = 'M455 168 C451 109 515 32 575 21 C608 15 634 55 633 78 Q633 90 615 94 C569 96 543 123 528 156 C635 140 758 194 806 264 C824 291 823 325 789 338 C841 392 886 489 876 589 L872 636 C894 611 922 629 926 652 C934 687 910 718 868 734 L839 738 C808 803 764 861 703 893 Q726 914 713 930 C700 945 656 969 629 972 Q604 981 568 926 Q491 939 425 928 C425 960 398 976 348 978 C303 984 281 968 279 939 Q280 912 294 896 C228 872 186 827 166 804 C111 760 91 674 95 595 C94 496 143 399 201 337 C177 329 178 306 190 282 C229 203 296 157 377 153 Q418 153 455 168 Z'
const head = 'M1214 239 C1221 211 1246 178 1274 177 Q1297 174 1306 201 Q1309 215 1293 219 Q1265 223 1254 247 C1314 230 1374 260 1395 286 C1407 299 1406 326 1386 339 C1411 358 1427 401 1428 444 C1434 542 1365 601 1250 611 C1134 623 1054 572 1028 501 C1007 444 1020 379 1069 328 C1054 320 1054 302 1064 287 C1094 245 1155 225 1214 239 Z'
const viewBox = computed(() => props.full ? '80 8 864 982' : '1003 160 440 470')
</script>

<template>
  <svg class="azhu-character" :viewBox="viewBox" aria-hidden="true" focusable="false">
    <defs>
      <clipPath :id="maskId"><path :d="full ? body : head"/></clipPath>
    </defs>
    <image :href="art" width="1536" height="1024" :clip-path="'url(#' + maskId + ')'"/>
  </svg>
</template>
