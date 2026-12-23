# QQ 群通知转发

基于 Node.js 24 与 NapCat / OneBot 11 的本机 QQ 群消息转发工具：把指定源群的新消息按原消息 ID 转到指定目标群。

[![Tests](https://github.com/yuanquanlink/qq-notice-relay/actions/workflows/test.yml/badge.svg)](https://github.com/yuanquanlink/qq-notice-relay/actions/workflows/test.yml)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-339933)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[用途](#用途) · [架构](#架构) · [仓库结构](#仓库结构) · [环境要求](#环境要求) · [配置](#配置) · [启动与停止](#启动与停止) · [测试](#测试) · [已知限制与验证范围](#已知限制与验证范围) · [开发历程](#开发历程) · [文档](#文档)

---

## 用途

这个仓库做一件事：在一台已登录 QQ 的 Windows 电脑上，监听**一个**源群，把符合条件的新群消息转发到**一个**目标群。

- 转发走 NapCat 的 `forward_group_single_msg`，按 `message_id` 做原生单条转发，不重建消息段，也不经过 AI 总结或改写。
- 默认不发送。只有本地 `app/config.json` 里 `enabled` 为 `true`，并且源群、目标群都已明确填写时，才会处理消息。
- OneBot 与 WebUI 都按本机回环地址使用。`app/relay.mjs` 和 `app/list-groups.mjs` 会拒绝非 `127.0.0.1` 的接口。
- 发送失败或超时后，对应消息记为 `pending_review` 并停止后续发送，避免漏序或重复。

它适合已经能在本机跑 NapCat、并且只需要单向转发的场景。它不是多群路由、不是聊天机器人，也不提供掉线补拉。

公开仓库默认示例配置为未启用。真实群号、令牌、NapCat 安装目录和运行日志都只应留在本机。

## 架构

```mermaid
flowchart LR
  sourceGroup["源群新消息"] --> napcat["NapCat / OneBot 11<br/>本机 127.0.0.1:3001"]
  napcat --> relay["app/relay.mjs<br/>过滤源群并按 message_id 转发"]
  relay --> targetGroup["目标群"]
  supervisor["supervisor.mjs<br/>检查登录并拉起进程"] --> napcat
  supervisor --> relay
  supervisor --> alert["Login-Alert.ps1<br/>本机扫码提醒"]
  relay --> delivery["app/delivery.json<br/>投递状态"]
```

数据流：

1. NapCat 在本机提供 WebUI（示例端口 `6099`）和正向 WebSocket（示例端口 `3001`）。
2. `app/relay.mjs` 连接该 WebSocket，只接受已配置源群的群消息事件。
3. 对每条尚未处理的 `message_id`，按接收顺序调用 `forward_group_single_msg` 发到目标群。
4. 结果写入本地 `app/delivery.json`。状态不是 `sent` 的记录会阻止下次启动，直到人工核实。
5. 可选的 `supervisor.mjs` 每 10 秒检查 NapCat 登录、OneBot 端口和转发进程；需要扫码或接口异常时，弹出本机提醒窗口。

## 仓库结构

```text
qq-notice-relay/
├── README.md
├── LICENSE
├── docs/
│   └── operations-log.md      早期运维记录（已脱敏）
├── app/
│   ├── relay.mjs              转发主程序
│   ├── list-groups.mjs        只读列出当前账号可见的群
│   ├── relay.test.mjs         不连接 QQ 的过滤条件单元测试
│   ├── config.example.json    本地配置示例
│   ├── onebot11.template.json OneBot 正向 WebSocket 示例
│   ├── webui.template.json    NapCat WebUI 示例
│   ├── relay.test.before-native.mjs  旧测试草稿，当前会失败
│   └── relay.test.updated.mjs        旧测试草稿，不是 npm test 入口
├── supervisor.mjs             登录 Windows 后的本机守护
├── Login-Alert.ps1            本机扫码 / 状态提醒窗口
├── Start-NapCat.cmd
├── Start-Relay.cmd
├── Stop-Relay.cmd
├── Stop-Relay.ps1
├── List-Groups.cmd
├── Start-Automatic.ps1        当前使用的开机启动入口
└── Start-Automatic.vbs        旧入口，启动说明见下文
```

本地才会出现、且已被 `.gitignore` 排除的内容包括：`napcat/`、`logs/`、`app/config.json`、`app/delivery.json`、`*.log`。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| 操作系统 | Windows。启动、停止、提醒和守护脚本按 Windows 编写。 |
| Node.js | 24。程序使用运行时自带的 `WebSocket`，没有额外 npm 依赖。 |
| NapCat | 作者记录使用 NapCat 官方 v4.18.38 Windows OneKey，独立 QQ 放在仓库内 `napcat` 目录。其他版本未在本仓库验证。 |
| 网络 | WebUI 与 OneBot 仅本机访问。示例地址为 `127.0.0.1:6099` 与 `127.0.0.1:3001`。 |
| QQ 账号 | 需要能登录 NapCat，并且能访问你自己选择的源群和目标群。目标群需要允许该账号发消息。 |

NapCat 安装与配置见官方文档：

- [Shell 安装](https://napneko.icu/guide/boot/Shell.html)
- [WebUI 与 OneBot 配置](https://napcat.napneko.icu/config/basic.html)

`Start-NapCat.cmd`、`supervisor.mjs` 和 `Login-Alert.ps1` 写死了作者当时的目录名：`napcat/NapCat.52230.Shell`，二维码路径还包含 `versions/9.9.33-52230`。如果你的 NapCat 目录或版本不同，需要先改这些路径，或按你的安装方式手动启动 NapCat。

## 配置

1. 复制示例配置，只在本机修改：

```powershell
Copy-Item app\config.example.json app\config.json
```

2. 按实际环境填写 `app/config.json`。字段必须与当前程序一致：

```json
{
  "endpoint": "ws://127.0.0.1:3001",
  "token": "replace-with-your-local-onebot-token",
  "sourceGroup": "SOURCE_GROUP_ID",
  "targetGroup": "TARGET_GROUP_ID",
  "enabled": false
}
```

| 字段 | 含义 |
| --- | --- |
| `endpoint` | 本机 OneBot WebSocket 地址，必须是 `ws://127.0.0.1:...`。 |
| `token` | 与 NapCat OneBot 配置中的 token 相同。 |
| `sourceGroup` | 源群号，纯数字。 |
| `targetGroup` | 目标群号，纯数字，且不能与源群相同。 |
| `enabled` | `true` 才会转发。示例保持 `false`。 |

把 `SOURCE_GROUP_ID` 和 `TARGET_GROUP_ID` 换成你自己的群号。不要把填好的 `app/config.json` 提交到 Git。

3. 把 NapCat 配成本机服务。可参考：

- `app/webui.template.json`：WebUI 监听 `127.0.0.1:6099`
- `app/onebot11.template.json`：正向 WebSocket 监听 `127.0.0.1:3001`，消息格式为 array，并上报自身消息

这两个模板里的 token 都是占位符。复制到 NapCat 配置目录后，换成你自己生成的随机值，并让 `app/config.json` 的 `token` 与 OneBot token 保持一致。NapCat 实际读取的文件名可能带账号后缀，例如 `onebot11_<账号>.json`，以你安装的 NapCat 版本为准。

4. 如需 NapCat 快速登录，只在本机设置环境变量 `NAPCAT_QUICK_ACCOUNT`。公开仓库不再保存任何 QQ 号。

准备顺序建议为：安装 NapCat → 写入本机 WebUI / OneBot 配置 → 扫码登录 → 用 `List-Groups.cmd` 只读查看群列表 → 确认源群和目标群 → 先保持 `enabled: false` 做检查 → 再改为 `true` 并启动转发。

## 启动与停止

在仓库根目录操作。

**启动 NapCat**

```bat
Start-NapCat.cmd
```

该脚本进入 `napcat\NapCat.52230.Shell` 并运行 `NapCatWinBootMain.exe`。目录不存在时会失败。

**只读查看群列表**

先确认 NapCat 已登录，且 `app/config.json` 已存在：

```bat
List-Groups.cmd
```

它只调用 `get_group_list`，在终端打印群号和群名，不发送消息。

**启动转发**

```bat
Start-Relay.cmd
```

- `enabled` 为 `false` 时，程序打印“转发已禁用”并退出。
- `delivery.json` 里只要还有状态不是 `sent` 的记录，程序会拒绝启动。先检查这些记录，不要直接清空该文件后重发。
- 本机端口 `39871` 被占用时，程序认为转发已在运行或端口冲突，并退出。

**停止转发**

```bat
Stop-Relay.cmd
```

它会把本地配置的 `enabled` 设为 `false`，并结束命令行中包含 `QQNoticeRelay` 与 `relay.mjs` 的 `node.exe` 进程。NapCat 登录会保留。如果你把仓库放到了不含 `QQNoticeRelay` 的目录名下，自动结束进程这一步可能找不到目标进程，需要自行结束对应的 `node` 进程。

**登录 Windows 后自动检查**

作者机器上曾用当前用户的 Startup 文件夹调用 `Start-Automatic.ps1`。该脚本使用 `C:\Program Files\nodejs\node.exe` 启动 `supervisor.mjs`。公开仓库不会替你注册启动项。

`supervisor.mjs` 在 `enabled` 为 `true` 时才会拉起 NapCat 或转发进程。它每 10 秒检查一次；启动后约 20 秒内不弹提醒。状态不是 `online`、`disabled` 或 `initializing` 时，会打开 `Login-Alert.ps1`。提醒只出现在本机，不发邮件，也不向 QQ 群发消息。

`Start-Automatic.vbs` 是旧入口。作者记录里它曾因当时机器缺少 `.vbs` 引擎而失败，后来改用 PowerShell。

守护状态写在 `logs/supervisor-status.json`，日志写在 `logs/supervisor.log`。这些文件不会进入公开仓库。

## 测试

单元测试不连接 NapCat，也不需要真实 QQ：

```bat
cd app
npm test
```

当前 `npm test` 运行 `app/relay.test.mjs`，覆盖：

- 只接受已启用、源群匹配、源群和目标群不同的群消息
- 接受自身消息事件 `message_sent`
- 不因消息段类型是文件就直接拒绝
- 缺少 `message_id` 时拒绝处理

`app/relay.test.before-native.mjs` 和 `app/relay.test.updated.mjs` 是留在仓库里的旧草稿，不是 `npm test` 的入口。

GitHub Actions 会在 Node.js 24 上做语法检查并运行上述单元测试。它不启动 NapCat，也不验证真实群消息能否送达。

## 已知限制与验证范围

下面区分“这次改文档时实际跑过的检查”和“只来自早期运维记录、这次没有复测的内容”。

**这次实际跑过**

- 在 Node.js 24 上执行 `npm test`：`app/relay.test.mjs` 的 2 个测试通过。
- 同一环境下，`app/relay.test.before-native.mjs` 的 2 个测试失败；`app/relay.test.updated.mjs` 的 1 个测试通过。
- 没有启动 NapCat，没有登录 QQ，没有向任何群发送消息。

**早期记录里写过、这次没有复测**

- 启动过滤、自身消息、文件消息事件的单元测试通过。
- 防重复启动检查通过，在线检测通过。
- 只读查询曾确认当时选择的两个群可访问。

**明确还没验证，或已知做不到**

- 图片、语音、视频、文件、合并转发等类型没有完整的端到端实测，不能声称所有类型都能转发。
- QQ 群文件需要单独的下载 / 上传流程，当前程序没有做这件事。
- 接口掉线期间的新消息没有可靠补拉。
- 发送超时或失败后会停止，并留下 `pending_review`；需要人工判断是否已经发出。
- 未实际重启电脑，因此重启后的完整恢复、以及真实登录失效时的提醒，都还没有验证记录。
- 没有跨机器、跨 NapCat 版本的兼容性测试。
- 仓库里没有运行截图。

其他使用限制：

- 只支持一组源群到目标群，不是多对多转发。
- 不读取、不补发历史消息。
- 关闭电脑、退出 NapCat 或结束转发进程后，转发会中断。
- `Stop-Relay.ps1` 按命令行是否包含 `QQNoticeRelay` 查找进程，目录改名后可能停不掉转发进程。
- 旧示例配置使用过 `onebotUrl`、`sourceGroupIds`、`targetGroupIds`。当前程序不读这些字段。

## 开发历程

- 2026-10-15：初版安装，转发尚未启用。
- 2026-10-17：改为 NapCat 原生单条转发并启用；同日加入登录后自动启动、守护进程和本机登录提醒。
- 2026-12-22：公开发布。

- [开发历程](docs/development-history.md)

**设计文档**

- [转发设计整理](docs/design/relay-design.md)

**验证记录**

- [验证记录摘要](docs/verification/verification-summary.md)

**有意思的小部分**

- [本机登录提醒与自动启动](docs/parts/login-alert.md)
- [发送失败后的「待核实」机制](docs/parts/pending-review.md)

## 文档

- [早期运维记录（已脱敏）](docs/operations-log.md)
- [MIT License](LICENSE)

反馈问题时请附上 Node.js 版本、NapCat 版本和脱敏后的报错。不要粘贴真实群号、QQ 号、token、二维码或本机用户目录。

## 许可证

本项目基于 [MIT 许可证](LICENSE) 开源。
