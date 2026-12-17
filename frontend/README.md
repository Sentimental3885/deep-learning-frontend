# Deep Sleep Study 学生端

Vue 3、Vue Router 和 Vite。默认使用开发端口 5173，端口被占用时自动尝试 5174 等后续端口。以下网址请以终端显示的 Local 地址为准，页面通过哈希路由打开。

## 本地启动

```powershell
cd frontend
npm ci
npm run dev
```

打开 http://127.0.0.1:5173。学生账号通过后端登录。若后端尚未启动，可在登录页点击「进入学生端演示」体验页面和主要操作。演示数据与附件保存在当前浏览器，刷新后仍可访问新上传的演示附件。AI 回复为示例文本。加入演示课程可用课程码 `DEMO2026`。

## 外刊学习助手

来源为 [world-read-helper](https://github.com/Sentimental3885/world-read-helper) 的 a0f734aa99aedad715cec5c91d16698e4d0f5a1d。源码、依赖锁和离线资源在 reader/，保留原项目的资源许可。集成版使用 Node.js 24.15 或更高的 24.x 版本。首次 npm run dev 会自动安装阅读器依赖并构建。修改阅读器源码后执行 npm run build:reader，重启开发服务。

本机用 http://127.0.0.1:5173/#/reader 打开。Vite 开发或预览服务按需启动本机阅读器，自动分配端口。书架、词汇和打卡数据按本地用户标识分目录存放在 reader/data/，不和课设服务器同步。此分目录只用于本机区分数据，不提供服务器端鉴权。AI 功能需要在阅读器设置中配置并授权。

npm run build 会分别生成 dist/ 和 reader/dist/。仅将主站静态文件复制到 Spring Boot 无法启动阅读服务。独立部署可在主站构建前指定 VITE_READER_URL 指向可嵌入的阅读器服务。原版服务仅支持本机，若部署到多人环境需额外实现服务端身份鉴别和数据隔离。

## 连接后端

### 课程资料和答疑

- 正式资料使用 MATERIAL 下载上下文。PPTX 在浏览器中按幻灯片渲染，支持按钮和左右方向键翻页，默认禁止加载外部媒体。特殊字体、动画和复杂效果以 PowerPoint 为准。DOCX 提取正文，旧版 PPT、DOC 请下载查看。
- 本地开发通过 Vite 的 /__material 读取指定 S3 存储桶的签名课件。生产环境直接读取签名地址，存储桶须允许正式站点跨域 GET，或由部署端提供同源文件服务。
- 在线练习读取资料详情的 questions 数组，每个元素示例为 {"prompt":"题干","options":["甲","乙"],"answer":0,"explanation":"解析"}。answer 是从 0 开始的正确选项下标。前端判分仅用于自测，记录保存在当前标签页，不计入课程成绩。
- 正式答疑需后端支持提问 POST 的 uploadIds 数组、问题详情的 attachments 数组及下载接口 contextType=QUESTION、contextId=问题 ID，并校验课程权限和文件归属。支持后在 .env.local 设置 VITE_QUESTION_ATTACHMENTS=true 并重启。演示模式默认支持，附件由 IndexedDB 保存。

默认后端为 `https://deep-learning.sentiexception.com`。开发时 Vite 代理 `/api` 请求，正式构建直接访问该域名下的 `/api`。如需切换，复制 `.env.example` 为 `.env.local`，将 `VITE_PROXY_TARGET` 设为后端源地址（不含 `/api`），重启开发服务或重新构建。跨域部署时后端需允许前端来源以及 Authorization 和 Content-Type 请求头。联调请使用学校账号登录，演示模式仍使用本地数据。

执行 `npm run build` 生成 `dist/`。按课设示例部署到 Spring Boot 时，将 `dist/` **里面的文件**复制到 `src/main/resources/public`，保留后端项目已有资源，并确认系统入口可提供学生端的 `index.html` 和 `/api`。前端工程和构建过程不包含后端密码或 DeepSeek API Key。

正式上传接现有接口的申请、签名地址 PUT、确认三步流程。附件处理需后端和对象存储支持跨域 PUT。试验要求中另有线上部署时附件和图片直接存 MySQL 的说明，需由后端团队和课程验收方确认最终方案。前端只向业务接口传已确认的上传 ID。

## 学生端入口

- 学习乐园包含本周截止、待交统计、临近截止、待办和最近反馈。搜索和通知可以直接跳到对应课程、作业、评分或问题。
- 我的课程可按学期切换、用课程码加入、查看周课表。课程内提供个人作业、小组作业、大纲、PPT、题库和答疑。
- 小组作业提供分工、共享空间、总提交。组员可上传自己的任务成果并修改本人进度，组长还可分工、移交和正式提交。组长由后端按首位入组成员设置。
- 个人学习中心提供一周计划、个人日容量、待办、课程笔记本和只读论坛。笔记本打开独立编辑页，切换笔记和返回时保存。
- 侧栏底部进入 AI 学习助手。右上角可新建对话、恢复历史聊天。

