# dsh-html-artifact

把 DSH Web 聊天里的 ` ```html ` 围栏渲染成**可交互的沙箱 HTML artifact**，类似 ChatGPT Canvas，但留在对话里。

- 回答结束（settle）后，`html` 围栏变成 iframe 预览，内联脚本可运行、表单可渲染。
- iframe 使用 `sandbox="allow-scripts allow-forms"`，**绝不加** `allow-same-origin`：artifact 是不透明源（opaque origin），碰不到 DSH 页面、Cookie 或 `localStorage`。
- iframe 文档带严格 CSP：`default-src 'none'`；允许内联/eval 脚本；**资源仅限 `data:` 与 `blob:`**；禁止网络（`connect-src 'none'`）、禁止表单提交、禁止 `<base>`；捕获阶段拦截锚点跳转。
- 通过 `postMessage` 自动测高。工具条：源码/预览、展开/收起、复制。
- 流式输出期间仍显示普通代码块，围栏 settle 后才挂载 iframe。

## 兼容性

**已支持 DSH `0.3.0-rc.3` Web profile**（2026-12-18 服务层与界面端到端均复测通过，见下方截图；`0.2.2-rc.5` 为最初开发验证版本，同样通过）。

挂载官方 Chat 插槽 `conversation.chat.markdown.fence`（hoc，key `html`），由 `@deepseek-ai/dsh-client-ui-chat` 声明；不改官方 bundle，也不用 MutationObserver 外挂。

## 截图

![dsh-html-artifact 在 DSH 聊天中渲染沙箱 iframe](docs/screenshot.png)

## 安装

### 方式 A：包 bundle（推荐，持久）

（以下路径按你本机的 DSH 安装位置调整）

```powershell
cd "$env:USERPROFILE\Documents\Codex\.dsh\profiles\web"
pnpm add link:"$env:USERPROFILE\Documents\Codex\tools\dsh-html-artifact"
```

然后把 `"dsh-html-artifact"` 加进该 profile `package.json` 的 `dsh.profile.bundles`，重启 profile。

### 方式 B：热插入（无需重启）

先执行上面的 `pnpm add link:`，再在 profile 的 `cordis.patch.yml` 末尾追加：

```yaml
- insert:
    - id: dsh-html-artifact
      name: 'dsh-html-artifact'
```

`patchReload: live` 会激活 Loader 行，客户端图通过 HMR 把 bundle 送进已打开的页面；若 HMR 未生效，刷新一次标签页。方式 A 与 B **只选其一**：既加进 `dsh.profile.bundles` 又保留插入行会导致重复加载。

卸载：删掉插入行（或 bundles 条目），再 `pnpm remove dsh-html-artifact`。

## 用法

任意 assistant 消息里写：

````markdown
```html
<button id="b">点我</button>
<output id="o">0</output>
<script>
  let n = 0
  b.onclick = () => { o.textContent = ++n }
</script>
```
````

info string 选项：

| 写法 | 效果 |
|---|---|
| ` ```html ` | settle 后渲染交互沙箱预览 |
| ` ```html no-render ` | 保留普通代码块（也可用 `plain`、`code-only`） |
| ` ```html height=520 ` | 内容上报高度前的初始高度 |

## 安全模型

| 层 | 设置 |
|---|---|
| iframe sandbox | `allow-scripts allow-forms`（无 `allow-same-origin`，无弹窗/顶层跳转/下载/modal） |
| CSP | `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; worker-src blob:; form-action 'none'; base-uri 'none'` |
| 源 | 不透明源：父子都读不到对方 DOM |
| 网络 | CSP 封死（`connect-src 'none'`），锚点在捕获阶段拦截 |
| 父页面信任 | 只接受 `event.source === iframe.contentWindow` 的高度消息，并夹在合理区间 |

artifact 里的 JS 仍可空转 CPU（死循环会卡住该 frame），`alert`/`confirm`/`window.open` 因缺少 sandbox token 被禁。模型生成的 HTML 一律视为不可信输入。

## 开发

浏览器半边是单个 classic script（`window.__ModuleLoader__.load` 工厂），只 require 平台 `react` 模块，不导入其他插件。`node --check lib/client.js` 负责语法；端到端验证要在 Web UI 里发一条真实 ` ```html ` 消息。
