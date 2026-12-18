# DeepSeek Harness 不在项目中工作插件

打开新会话输入框上方的工作区下拉菜单，选择 **不在项目中工作**（No workspace）即可开始聊天。即使工作区列表为空，菜单也会提供这个选项。选中后，工作区名称会变为“不在项目中工作”。每个会话有独立、持久的工作目录，可正常使用文件和命令工具。

**插件 → dsh-plugin-projectless** 的详情页可以更改保存位置、目录布局，也可以打开侧栏快捷按钮。点击 **保存** 后立即生效。已有会话继续使用原目录，插件不会搬动或删除文件。

## 安装与版本

插件 **0.3.3** 适用于 DSH `>=0.3.0-rc.2 <0.4.0-0`。已在 **0.3.0-rc.2** 和 **0.3.0-rc.4** 的 Web 环境验证。仍使用 DSH 0.2.x 的用户请保留兼容的插件 **0.2.4**。

1. 从 [GitHub Releases](https://github.com/solstice621/dsh-plugin-projectless/releases) 选择匹配版本的安装包，或按下方步骤自行构建。
2. 打开 Harness 的 **插件 → 添加插件 → 安装第三方插件**，填入 `dsh-plugin-projectless-0.3.3.tgz` 的绝对路径，安装后启用。
3. 在新会话里点击当前项目名称或 **选择工作区**，再选择 **不在项目中工作**。切回项目时，在同一菜单中选择已有工作区或点击 **添加工作区…**。目录选择沿用 Harness 提供的系统选择器或网页目录浏览器。

Web 用户也可以用命令行安装，然后启动对应的 profile。

```sh
dsh plugin --profile web add /absolute/path/dsh-plugin-projectless-0.3.3.tgz
dsh web
```

## 两种新建方式

- **从工作区选择处切换**会复制未发送的文字草稿，附件留在原会话。已选中时再次选择不会重复创建。切回项目由 Harness 原生切换流程处理。
- **侧栏快捷按钮**默认关闭。启用后，点击原生“新会话”旁的对话气泡即可新建独立空白会话，不带入当前草稿。原生新建按钮的行为保持不变。

发出消息后，在侧栏 **未分组** 中可重新打开会话。聊天记录仍由 Harness 管理。每个会话的工作目录独立，权限、模型及工具沿用 Harness 的设置。

## 目录与设置

默认布局与旧版相同，日期使用运行 Harness 的主机本地时间。Web 模式下文件保存在服务端。

```text
~/Documents/DeepSeek Harness/Chats/
└── YYYY-MM-DD/
    └── chat-<随机后缀>/
        ├── work/
        └── outputs/
```

| 详情页选项 | 配置名 | 默认值 |
| --- | --- | --- |
| 聊天保存位置 | `workspaceRoot` | `~/Documents/DeepSeek Harness/Chats` |
| 按日期创建子目录 | `dateFolders` | `true` |
| 会话目录前缀 | `namePrefix` | `chat-` |
| 侧栏快捷按钮 | `showSidebarShortcut` | `false` |

保存位置支持绝对路径或以 `~/` 开头的主机用户目录路径。前缀可以留空，随机后缀始终保留。前缀不能包含路径分隔符、`..`、控制字符或 Windows 文件名保留字符。设置页会预览生成路径。点击 **恢复默认** 后也需要保存。

旧配置可继续使用。需要手工管理配置时，在对应 profile 的 `cordis.patch.yml` 中编辑同一条 `projectless-chat` 记录。例如，以下配置会在 `~/Chats` 下平铺 `note-<随机后缀>` 目录。

```yaml
- id: projectless-chat
  config:
    workspaceRoot: ~/Chats
    dateFolders: false
    namePrefix: note-
    showSidebarShortcut: true
```

插件只接受主机所有者发起的创建请求。并发点击会合并，连接中断后点击 **重试** 会复用请求标识。成功请求仅在当前 Host 进程内缓存，默认最多 128 条，可用 `maxCachedRequests` 配置。Host 重启或旧缓存被淘汰后重试可能创建另一个会话。创建失败时也会保留已分配的目录。

## 开发与验证

开发依赖固定在 DSH 0.3.0-rc.4。建议使用 DSH CLI 支持的 Node.js 24.22.3 或以上的 24.x 版本，或 26.13.1 及以上版本。

```sh
npm ci --ignore-scripts
npm run typecheck
npm run build
npm test
npm pack --ignore-scripts
npm run test:smoke
```

集成测试默认使用 macOS 已安装的 DeepSeek Harness 内置 CLI 和 Google Chrome。其他环境可用 `DSH_SMOKE_BIN`、`DSH_SMOKE_CHROME` 指定可执行文件。测试会安装刚打包的插件，使用临时 profile 和本地模拟模型，覆盖工作区为空时的入口、草稿切换、目录选择、设置保存与重置、快捷按钮、请求重试、流式回复和重启后相对路径写文件。结果位于 `test-results/<DSH 版本>/smoke.json`。

插件通过 `conversation.hero.workspace` 扩展工作区菜单，使用 `directory.browser` 选择目录。设置页使用 `plugins.bundle.config` 和 `configForms`。侧栏的 `sidebar.session.action` 保留宿主提供的原生按钮。创建会话使用公开 Session Controller 和 Connection Fetch route，空白页通过 `conversation.hero.frame` 复用原生会话页面。已有独立工作目录的无项目会话会显示「不在项目中工作」，可直接输入。模型不可用时仍会显示原生限制。额度等底部信息与项目内会话一样，在开始对话后由相应插件显示。

DSH 0.3 没有单独提供无项目标签和输入开关。插件依赖空白页内工作区按钮和输入框的 React 属性。若宿主更新后无法同时识别这两处，插件保留宿主原有的工作区选择提示。

[插件源码](https://github.com/solstice621/dsh-plugin-projectless) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · MIT 许可
