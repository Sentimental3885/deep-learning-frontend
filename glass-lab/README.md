# 学习乐园 · Liquid Glass 实验

**建议保留独立入口，暂缓在学生端全局加载。** 十项原版组件能在独立 React 页面中配合工作。当前有三个投产障碍，分别是 Vue 与 React 的运行时边界、首次绘制前的长任务，以及关闭 WebGL 后 Switch 的视觉缺失。

[桌面截图](evidence/desktop.webp) · [移动深色截图](evidence/mobile.webp) · [交互分帧](evidence/interaction.webp) · [原始许可](public/LICENSE.liquid-glass.txt)

## 运行和体验

在仓库根目录执行，建议使用与主站一致的 Node 22.12+。本次使用 Node 24.14.0、npm 11.11.0。

```powershell
Set-Location glass-lab
npm ci
npm run dev
```

打开 [本地实验页](http://127.0.0.1:5176/)。若当前使用构建预览，开发服务应先释放同一端口，或在其他端口运行。用相同的主机名和端口复查保存结果，浏览器存储按来源隔离。

1. 聚焦空搜索框约两秒，观察「作业」「课程」两个液滴。输入「链表」，用方向键和 Enter 定位任务。选中课程结果会筛选列表。右侧选课框也可单独使用。
2. 切换「待完成」「已完成」，使用任务详情右上角的上一项、下一项。点击页头铃铛查看提醒，按 Esc 关闭。按住主题按钮向外拖动再释放，观察牵拉与回弹。
3. 写入学习计划并保存，观察液滴融合和通知。刷新确认计划仍在，修改内容会重新启用保存。切换完成状态后，列表、提醒和总进度同步更新。
4. 切换深浅色或缩小窗口，在手机布局点选任务会聚焦下方详情。

[示例数据](src/tasks.ts)沿用学生端 [demo.js](../frontend/src/demo.js) 的作业 ID、课程、标题、相对截止日和初始已完成项，要求简述为实验文案。日期是相对示例，不作为真实教务提醒。手动标记只表示学习进度。实验不登录、不请求生产 API、不提交作业。完成状态使用 localStorage 的 `dl-glass-lab:completed`，计划按作业 ID 保存在 IndexedDB 的 `dl-glass-lab/plans`。[保存逻辑](src/plans.ts)等事务完成才 resolve，失败时拒绝并提示重试。业务代码没有计时器模拟加载。

## 技术兼容性与来源

| 检查项 | 学生端现状 | 本轮处理 |
| --- | --- | --- |
| 框架 | [package.json](../frontend/package.json) 为 Vue 3.5 + Vue Router 4，无 React | 单独的 React / React DOM 19.3.1，使用 TSX。原组件依赖 React Hooks 和 UI SDK，不能直接用作 Vue SFC |
| 样式 | 自有 [styles.css](../frontend/src/styles.css)，无 Tailwind | Tailwind 4.3.5 和同版本 Vite 插件仅用于实验。保留 #254bb1 主色、#182437 正文、#f4f5f7 画布、14px 面板圆角、70px 顶栏、原字体栈和 Lucide 图标 |
| 构建与别名 | [Vite 7 配置](../frontend/vite.config.js) 启用 Vue 插件，无 @ 别名，主站开发端口 3000 | 独立 Vite 7.3.8、React 插件、TypeScript 5.9.3，Vite 和 tsconfig 同时映射 @ 到实验 src。独立 lockfile、端口、dist，主站无构建依赖 |
| 深色 | [theme.css](../frontend/src/theme.css) 对根节点反色，并单独处理 canvas | 实验沿用 data-theme，使用真实深色变量和 Tailwind dark 变体，避免根滤镜二次改变 WebGL 输出。跟随启动时系统主题，可手动切换 |
| 素材 | 主站 deep-learning-azhu.png | 品牌图和页签图标取自主站，校园横幅为本次生成的示意插画。玻璃后使用本地图片和普通渐变，列表及详情保持实色面板 |
| 依赖风险 | 未引入 UI SDK | @ui-sdk/core 和 @ui-sdk/react 精确锁定 0.1.0-beta.13。按实际 Registry 和源码导入安装，本版 Switch 自带 WebGL2 runtime，无 three 导入 |

安装依据为[官方仓库](https://github.com/bilalgursen/liquid-glass)、[AI 文档](https://liquidglass.onemorethink.dev/llms.txt)与[布局指南](https://liquidglass.onemorethink.dev/docs/layout.md)。使用本机已安装的 liquid-glass 技能，按下列命令从 Registry 取得依赖和组件。命令供重建空项目参考，已有源码无需重装。

```powershell
$items = 'button','action-button','tabs','button-group','popover','search','select','card','toast','switch'
$urls = $items | ForEach-Object { "https://liquidglass.onemorethink.dev/r/$_.json" }
npx --yes shadcn@4.24.1 add @urls -y
```

CLI 会省略部分文件头注释。最终使用[官方完整 Registry](https://liquidglass.onemorethink.dev/r/liquid-glass.json)中对应 path 的 content 原文，按 UTF-8 字节比较，26/26 一致。组件目录通过 .gitattributes 保持字节，按单项安装的文件名直接导入。未修改 Shader、物理常量、动画曲线、渲染生命周期或官方降级逻辑。适配集中在 [main.tsx](src/main.tsx) 和 [styles.css](src/styles.css)。第三方版权为 Copyright (c) 2026 Bilal Abdullah Gürşen，MIT 原文随构建复制到 /LICENSE.liquid-glass.txt。

## 与学生端的映射

| 原版组件 | 本页体验 | 主站候选位置与边界 |
| --- | --- | --- |
| GlassButton | 主题切换 | ThemeSwitch.vue 或独立 .icon-button，避免每行都放玻璃按钮 |
| GlassActionButton | 保存本机计划 | Learning.vue 的计划保存。一个页面一个主动作，真实提交还需处理幂等和失败 |
| GlassTabs | 全部、待完成、已完成 | Learning.vue 的局部 .segment 筛选，保留跨页 RouterLink 的导航语义 |
| GlassButtonGroup | 上一项、下一项 | WeekButtons.vue 翻周操作，保留工具栏单一 Tab 停靠和方向键 |
| GlassPopover | 学习提醒 | App.vue 通知摘要或 Home.vue 短提示，长列表和确认对话仍用现有页面或 Modal.vue |
| GlassSearch | 作业与课程双层搜索 | App.vue 的 .searchbox，联网时接入搜索 Promise 和取消信号 |
| GlassSelect | 按课程筛选 | Learning.vue 学期或课程短列表，长名单优先搜索 |
| GlassCard | 插画上的学习进度 | Home.vue 概要统计，避免承载课程正文、长列表和整个页面 |
| GlassToaster | 保存、完成、失败通知 | TodoBoard.vue 非阻断反馈。重要错误仍需内联保留并允许重试 |
| Switch | 切换个人完成状态 | 适合能立即生效的偏好。当前降级存在缺口，保留主站原生控件 |

## 浏览器与性能报告

本机 Windows 于 2026-12-18 运行构建产物，使用 Playwright 驱动真实浏览器的无头模式。测试脚本只在本机启动预览，性能探针也只注入测试页面。

```powershell
npm run build
npm test
npm run profile
$env:BROWSER_CHANNEL = 'msedge'
npm test
Remove-Item Env:BROWSER_CHANNEL
```

| 项目 | 观察与结果 |
| --- | --- |
| Chrome 159.0.8154.59、Edge 159.0.4402.55 | 各 4 组通过。两个浏览器都使用 Chromium。Firefox、Safari、iOS 和安卓真机未验证 |
| 浅深色与布局 | 1366×940、1024×768、820×1024、390×844、320×700，两个主题下均无文档横向溢出。390px 下曾有 28px 画布外延，现仅在页面根容器裁剪横向溢出。Chrome 390px 触控模拟可选课程、切换完成状态 |
| 键盘与业务 | Tab 顺序、Enter 打开、Esc 关闭及焦点恢复、搜索选中、方向键选课与切换分段、工具栏方向键、空格切换、保存通知及刷新回读通过 |
| prefers-reduced-motion | 分段选中直接更新，未进入旅行态，开关和筛选仍可操作。原版保留部分淡入等反馈，未强制全局停用动画 |
| 禁用 WebGL | 使用 --disable-webgl 并确认 webgl2 上下文不可用。无 glass-ready，选课、保存、通知和键盘切换可用。**Switch 轨道与滑块消失**，仅标签文字与语义状态可辨。此测试验证功能，不能视为视觉验收通过 |
| 官方对照 | Chrome 访问[按钮](https://liquidglass.onemorethink.dev/docs/button)、[操作按钮](https://liquidglass.onemorethink.dev/docs/action-button)、[搜索](https://liquidglass.onemorethink.dev/docs/search)、[选择](https://liquidglass.onemorethink.dev/docs/select)、[分段](https://liquidglass.onemorethink.dev/docs/tabs)。对照可见按压放大和回弹、分离箭头融合、空搜索框分出液滴、列表拉伸分离。实验页可见分段透镜滑动、校园景物在卡片和选框边缘折射。结合源码逐字节校验确认保留原实现，未做逐像素或同一时间轴的数值比对 |

下图从上至下为保存、按压、搜索、选课和分段。每行记录本地交互的三个采样时刻，动效时长以原组件为准。

![实验页交互分帧](evidence/interaction.webp)

### 加载与绘制成本

- 构建主 JS 760.19 kB，gzip 264.92 kB，触发 Vite 默认 500 kB 告警。另有 Switch runtime 21.53 kB、sheet-presentation 37.32 kB、CSS 52.62 kB，校园 WebP 375.58 kB。这是整个独立页面的构建大小，不能作为主站净增量。
- [采样脚本](tests/profile.mjs)使用本地预览与 Chrome，1366×940，DPR 1，ANGLE / D3D11，RTX 5070 Laptop。两轮从导航起点至首次 WebGL drawArrays 为 3043 / 3036 ms，启动最长主线程任务 2216 / 2238 ms。首个绘制调用与首次可见内容是不同指标，尚未隔离驱动、编译和初始化的各自占比。
- 每轮依次开关选课和提醒、切换分段，共五次循环。两轮分别采到 3006 / 3015 个 requestAnimationFrame 间隔，P95 均为 5.3 ms，超过 33.4 ms 各 3 个，交互阶段未记录到 50 ms 以上主线程长任务。采样包括动作之间的等待，高刷桌面回调间隔无法反映真实手机帧率和功耗。
- 观察到两个活跃 WebGL2 上下文，主引擎和 Switch 分开。DOM canvas 初始 9 个，首次打开后 10 个，额外一个属于 select-content。纹理创建减显式删除从 19 变为 24、25、24、23、22，最后保留 22。停止操作 3 秒后继续观察 2 秒，新增 drawArrays 为 0。五轮内画布没有持续增长，资源也未全部回到初始值。该计数不能证明无泄漏，未测显存字节数。
- 源码中主引擎 remove 会注销视图并清理对应纹理，Switch dispose 会取消观察和删除纹理。共享实例与部分监听器随文档长期存在。生产前应补测反复挂载卸载、长时间切路由、后台恢复及 WebGL 上下文丢失，记录堆快照和 GPU 内存。

## 分批接入建议

1. **保留实验入口。** 主站继续使用 Vue 实现。先定位首次绘制长任务，在低端设备与非 Chromium 浏览器做对照，并跟进上游 Switch 无 WebGL 显示问题。根滤镜、全局样式、弹层层级和焦点回归须单独验证。
2. **单场景小范围试点。** 优先选个人学习中心的只读进度摘要和分段筛选，按路由异步加载一个 React 挂载点。由 Vue 持有业务状态，显式传值与事件，卸载时调用 root.unmount()。避免全局注入 Tailwind 重置，验证 Portal 弹层样式覆盖范围。功能开关关闭时回到原 Vue 入口。
3. **扩展到工具栏和轻反馈。** 以原 Vue 页的启动时间、交互延迟、内存和任务完成率为基准，比较后再放开翻周、短提醒、搜索和筛选。出现首次卡顿、焦点丢失、弹层溢出或资源持续增长时停止放量。
4. **最后评估写操作。** 真实计划保存需要接口失败、权限、离线与并发测试。暂不用于不可逆作业提交、评分、删除、登录、密集表格、长文阅读或高频滚动列表。Switch 在上游降级问题解决并通过复测前不投产。若维护双框架的成本高于实测收益，保留独立实验即可。

