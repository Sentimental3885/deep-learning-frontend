<template>
  <footer class="site-footer">
    <span>© 2026 Deep Learning · Web 技术实验课程设计</span>
    <nav aria-label="关于本站">
      <RouterLink to="/about">项目介绍</RouterLink>
      <RouterLink to="/team">开发团队</RouterLink>
    </nav>
  </footer>
</template>

<style scoped>
.site-footer, nav { display:flex; align-items:center; gap:18px; }
.site-footer {
  justify-content:space-between; flex-wrap:wrap; gap:8px;
  border-top:1px solid var(--line); padding:20px 0;
  color:var(--muted); font-size:13px;
}
a { padding:6px 0; }
a:hover, a.router-link-active { color:var(--blue); text-decoration:underline; text-underline-offset:4px; }
.login-page .site-footer { margin-top:28px; justify-content:center; text-align:center; }
.app-shell > .site-footer { margin:auto; width:min(94%,1344px); padding:18px 78px 30px 0; }
@media(max-width:650px) {
  .site-footer, .app-shell > .site-footer { justify-content:center; padding:16px 0 80px; text-align:center; }
  .login-page .site-footer { padding-bottom:0; }
}
</style>
