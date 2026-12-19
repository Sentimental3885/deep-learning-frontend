# Deep Learning 教学辅助平台

Vue 3、Vue Router 和 Vite。使用与课设示例一致的开发端口 3000，页面通过哈希路由打开。

## 本地启动

```powershell
cd frontend
npm ci
npm run dev
```

主站使用 Node.js 20.19+ 的 20.x 或 22.12+，推荐 24.x。打开 http://127.0.0.1:3000，选择学校后使用学工号登录。首次登录或被重置密码后须先改密，再重新登录。

| 身份 | 工作区 | 可用功能 |
| --- | --- | --- |
| 超级管理员 | `/#/super-admin` | 学校创建、更名、查看和创建学校管理员 |
| 学校管理员 | `/#/admin` | 专业、班级、师生账号、学期、课程、开课、名单、排课及论坛 |
| 教师 | `/#/teacher` | 授课课程、课程码、名单、排课、资料、分组、作业、批改及答疑 |
| 学生 | `/#/` | 学习乐园、课程、学习中心、学习论坛和 AI 学习助手 |

校管的批量导入接受 UTF-8 JSON 数组，每次 1–100 人。每条记录提供字符串 stid、name、temporaryPassword 和数字 role、clazzId。教师 role 为 2，clazzId 填 null。学生 role 为 3，clazzId 填班级管理页显示的编号。预览通过后确认整批导入。联调账号 CSV 用于测试登录，密码列由 Windows DPAPI 加密。

主站开发和生产构建均会生成论坛静态资源 `/deepblog/`，首次运行需安装论坛依赖。单独修改论坛后执行 `npm run build:blog`。学生访问 `/#/forum` 或 `/#/forum?post=帖子编号`，原学习中心链接仍可用。详见 [论坛集成](blog/INTEGRATION.md)。外刊阅读器仍按需启用。

如需本地演示，在 `.env.local` 写入 `VITE_ENABLE_DEMO=true` 并重启开发服务，在登录页点击「进入学生端演示」。演示数据与附件保存在当前浏览器，刷新后仍可访问新上传的演示附件。AI 回复为示例文本。加入演示课程可用课程码 `DEMO2026`。

### 联调账号快速登录

在演示电脑的 `frontend/.env.local` 配置以下五项，替换占位值后运行 `npm run dev`。访问 `http://127.0.0.1:3000/#/login`，在登录按钮下方选择账号。快捷登录使用真实联调数据，退出后可以重新选择。启用后会取代上述本地学生演示入口。

```dotenv
SHOWCASE_ORIGIN=https://your-test-server.example
SHOWCASE_STUDENT='{"schoolId":1,"stid":"学号","password":"测试密码","label":"学生姓名"}'
SHOWCASE_TEACHER='{"schoolId":1,"stid":"工号","password":"测试密码","label":"教师姓名"}'
SHOWCASE_ADMIN='{"schoolId":1,"stid":"校管账号","password":"测试密码","label":"学校名称"}'
SHOWCASE_SUPER_ADMIN='{"schoolId":1,"stid":"超管账号","password":"测试密码","label":"平台管理"}'
```

`SHOWCASE_ORIGIN` 填后端源地址，不带 `/api`。开发服务通过同源 `/api` 访问该后端，只接受本机浏览器发起的快捷登录。请仅在受信任的演示电脑上启用，勿给密码变量加 `VITE_` 前缀或提交本地配置。移除 `SHOWCASE_ORIGIN` 并重启即可关闭。

### 部署课程演示版

1. 在已配置上述四个账号的 `frontend` 目录执行 `npm run build:showcase`。普通 `npm run build` 默认关闭快捷入口。
2. 把生成的 `dist/` 内容部署到 HTTPS 站点或课程 JAR 的静态目录，确保同源 `/api` 指向联调后端。无需部署 Vite 或修改后端。可用 `npm run preview -- --mode showcase` 在本机预览。
3. 打开 `frontend/.env.showcase-link.local`，将 `SHOWCASE_LINK=` 后面的完整路径拼到站点地址后，私下发给验收人员。每次演示构建都会生成新路径。用该链接打开登录页后，直接点选账号即可。退出后同一标签页可继续点选。

演示链接包含解密本次构建内四个账号的密钥。持有链接的人可以查看全部测试密码并操作真实数据，包括超级管理员权限。请勿公开链接、上传配置文件或将它们放入静态目录。验收结束后更换测试密码。普通网址仅显示常规登录表单。浏览器直接调用 `POST /api/auth/login`，不经过本机开发代理。

## 外刊学习助手

来源为 [world-read-helper](https://github.com/Sentimental3885/world-read-helper) 的 a0f734aa99aedad715cec5c91d16698e4d0f5a1d。源码、依赖锁和离线资源在 reader/，保留原项目的资源许可。集成版使用 Node.js 24.15 或更高的 24.x 版本。执行 npm run dev:reader 会自动安装阅读器依赖并构建。修改阅读器源码后执行 npm run build:reader，重启开发服务。

本机用 http://127.0.0.1:3000/#/reader 打开。reader 模式的 Vite 开发服务按需启动本机阅读器，自动分配端口。书架、词汇和打卡数据按本地用户标识分目录存放在 reader/data/，不和课设服务器同步。此分目录只用于本机区分数据，不提供服务器端鉴权。AI 功能需要在阅读器设置中配置并授权。

npm run build:all 会分别生成 dist/ 和 reader/dist/。仅将主站静态文件复制到 Spring Boot 无法启动阅读服务。独立部署可在主站构建前设置 VITE_ENABLE_READER=true 并指定 VITE_READER_URL 指向可嵌入的阅读器服务。原版服务仅支持本机，若部署到多人环境需额外实现服务端身份鉴别和数据隔离。

## 连接后端

### 课程资料和答疑

- 正式资料使用 MATERIAL 下载上下文。预览走同源文件代理，直连签名地址时需配置桶 CORS。PPTX 按需加载幻灯片渲染器，DOCX 提取正文，旧版 PPT、DOC 请下载查看。
- 在线练习读取资料详情的 questions 数组，每个元素示例为 {"prompt":"题干","options":["甲","乙"],"answer":0,"explanation":"解析"}。answer 是从 0 开始的正确选项下标。前端判分仅用于自测，记录保存在当前标签页，不计入课程成绩。
- 正式答疑需后端支持提问 POST 的 uploadIds 数组、问题详情的 attachments 数组及下载接口 contextType=QUESTION、contextId=问题 ID，并校验课程权限和文件归属。支持后在 .env.local 设置 VITE_QUESTION_ATTACHMENTS=true 并重启。演示模式默认支持，附件由 IndexedDB 保存。

Vite 开发和预览默认代理目标为 `https://deep-learning.sentiexception.com`。要修改目标，复制 `.env.example` 为 `.env.local`，设置 `VITE_PROXY_TARGET` 后重启开发服务。浏览器请求使用文档约定的 `/api` 路径。

主站请求基址 `VITE_API_BASE_URL` 默认为 `/api`，生产环境沿用同源路径。VITE_ 变量在构建时写入客户端，仅用于公开配置。AI 密钥由后端持有。

Vite 开发服务和 Compose 默认通过 `/_files/` 转发当前项目存储桶的签名 GET 和 PUT。换桶时，开发环境设置 `VITE_STORAGE_HOST`，Compose 设置 `STORAGE_HOST` 后重新构建。两项只填 S3 签名地址的主机名。外层网关须保留签名查询参数、允许 20 MiB 请求体，并在访问日志中省略签名查询参数。

## Docker 部署

前后端在同一台服务器、同一 Docker 引擎中分别运行 Compose。先按后端 `docs/deployment.md` 启动后端。在后端项目目录确认服务和网络名。

```sh
docker compose ps
docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' "$(docker compose ps -q backend)"
```

前端默认加入已有的 `deep-learning-backend_default` 网络。若上一步显示其他名称，在 `frontend/.env` 设置 `BACKEND_NETWORK=实际网络名`。前端通过 `http://backend:8080` 访问后端，宿主机的 `DL_BACKEND_PORT` 不影响容器间通信。无需复制后端密钥或对公网开放 8080。

在前端仓库的 `frontend` 目录执行以下命令。

```sh
docker compose up -d --build
docker compose ps
curl -f http://127.0.0.1:3000/api/auth/schools
```

学校列表应返回 JSON 且 `code` 为 0。宿主机 HTTPS 网关保留原域名和证书，将 `/` 转发到 `http://127.0.0.1:3000`，保留路径及查询参数。若已有单独的 `/api/` 规则，可继续直连宿主机后端端口，或统一交给前端容器转发。确保 `/_files/` 进入前端容器，允许 20 MiB 请求体，避免记录签名参数。AI 请求的上游超时建议至少 120 秒。

可在 `frontend/.env` 修改 `FRONTEND_PORT` 与 `API_ORIGIN`。后者只填协议、主机名和可选端口，省略末尾斜杠和 `/api`。当公网域名指向前端时，避免将该域名设为 API 上游，以免代理循环。修改运行配置后执行 `docker compose up -d`，更新源码或存储桶后加 `--build`。镜像构建排除本地环境文件和阅读器，默认关闭演示。

日常更新后端可直接在后端目录执行 `docker compose up -d --build`。若要用 `docker compose down` 移除后端网络，先在前端目录执行 `docker compose down` 释放网络连接。恢复时先启动后端，再启动前端。

## 静态文件部署

执行 `npm run build` 生成 `dist/`。按课设示例部署到 Spring Boot 时，将 `dist/` **里面的文件**复制到 `src/main/resources/public`，保留后端项目已有资源，并确认系统入口可提供主站的 `index.html` 和 `/api`。前端工程和构建过程不包含后端密码或 DeepSeek API Key。

正式上传使用申请、签名地址 PUT、确认三步流程。独立静态构建默认直连签名地址，桶 CORS 需要允许页面来源、GET、PUT 以及 Content-Type、x-amz-checksum-sha256、x-amz-sdk-checksum-algorithm 请求头。若使用与 Docker 相同的文件代理，构建前指定 `VITE_STORAGE_HOST`，并在静态站点配置对应的 `/_files/` 转发。试验要求中另有线上部署时附件和图片直接存 MySQL 的说明，需由后端团队和课程验收方确认最终方案。前端只向业务接口传已确认的上传 ID。

## 学生端入口

- 学习乐园包含本周截止、待交统计、临近截止、待办和最近反馈。搜索和通知可以直接跳到对应课程、作业、评分或问题。
- 我的课程可按学期切换、用课程码加入、查看周课表。课程内提供个人作业、小组作业、大纲、PPT、题库和答疑。
- 小组作业提供分工、共享空间、总提交。组员可上传自己的任务成果并修改本人进度，组长还可分工、移交和正式提交。组长由后端按首位入组成员设置。
- 个人学习中心提供一周计划、个人日容量、待办和课程笔记本。学习论坛从主导航独立进入。笔记本打开独立编辑页，切换笔记和返回时保存。
- 点击可拖动的阿竹入口进入 AI 学习助手。可新建对话、恢复历史聊天、查看数学公式。历史记录的置顶、重命名和隐藏只保存在本机。


## 回归验证

在 frontend 目录执行 `node --test regression.test.mjs` 检查四角色路由和强制改密。设置 `M3_ORIGIN` 为待验收的 Nginx 站点根地址后，测试还会检查主站与论坛的生产入口、学校列表接口和无签名文件请求拦截。部署检查只读，无需账号。Vite 开发服务使用源码入口，不适用这项检查。

```powershell
npm ci --prefix blog
npm --prefix blog run lint
npm run build
$env:M3_ORIGIN = 'http://127.0.0.1:3000'
node --test regression.test.mjs
```

测试账号登录受后端限流约束，联调时复用同一会话。真实存储桶和 AI 服务需在配置了对应后端服务的环境中另行验收。
