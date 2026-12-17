# DeepSleep Blog 集成

源码来自 [zzy9898/DeepSleep-Blog](https://github.com/zzy9898/DeepSleep-Blog) 的 ffa8f53 版本。学生端在 `/#/forum` 在学生端顶栏下方载入原版 React 应用，用独立的 HashRouter 和样式。论坛内采用横向导航，主导航和学生账号由学生端提供。

从 `frontend` 执行 `npm run dev` 或 `npm run build` 时，脚本会准备博客依赖并生成 `public/deepblog`。仅修改博客时可执行 `npm run build:blog` 后刷新页面。部署时需提供站点根路径下的 `/deepblog/`。

## 课程论坛

默认复用主站登录，仅读取分类、帖子列表和详情。搜索按标题和可见作者筛选。管理员在主站教务管理中发布帖子。学生端不提供写入、评论、点赞或独立账号管理。

独立博客使用不同的账号和数据。如需单独连接原博客服务，在 blog/.env.local 配置 VITE_API_BASE_URL 并重新构建。主站的 API 地址无需写入这个文件。
