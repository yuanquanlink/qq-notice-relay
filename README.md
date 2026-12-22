# QQNoticeRelay

> A lightweight, **zero-dependency Node.js 24** QQ group notice relay built around OneBot 11 / NapCat.
> **Privacy & Security**: `napcat/`, `logs/`, `app/config.json`, `app/delivery.json`, and real group IDs/tokens are strictly excluded from this public repository. Copy `app/config.example.json` to `app/config.json` locally.

---

# QQNoticeRelay

当前：未启用，未选择源群和目标群，不会发送消息。

程序：app/relay.mjs（Node.js 24，无额外 npm 依赖）。配置：app/config.json。
随机令牌保存在本地配置中，不要分享此文件。

安装方式：NapCat 官方 v4.18.38 Windows OneKey；独立 QQ 下载到 napcat 目录。
官方文档：https://doc.napneko.icu/guide/boot/Shell
配置文档：https://doc.napneko.icu/config/basic

准备流程：安装完成 -> 预配置 WebUI 127.0.0.1:6099 和 OneBot 127.0.0.1:3001 + token -> 扫码 -> 只读获取群列表 -> 用户明确选择源目标 -> 验证消息类型 -> 启用。

消息处理不经过 AI，不总结、不改写，按接收顺序提交原始 message 数组。
当前为程序初版，图片/语音/视频/文件/合并转发等尚未实测，不能声称所有类型无损转发。
QQ 群文件需要专门下载/上传流程，原始事件并非可直接发送的消息；尚待完成。
接口掉线期间的新消息尚无可靠补拉，发送超时记为 pending_review 并停止，避免盲目重试造成重复。
重启时存在未完成队列会拒绝启动，等待核实；不要直接清空 delivery.json。

尚未创建开机启动或计划任务。未读取密码，未修改现有 QQ 安装目录。

## 2026-10-17 更新

用户已明确选择源群 887542025，目标群 1060328682。只读查询确认登录成功、两个群均可访问，目标群内账号为 owner，禁言时间为 0。
转发程序已改为 NapCat forward_group_single_msg 原生单条转发（按 message_id），不再重建消息段。未读取或补发历史消息。
已启用后台进程；当前进程记录见 logs/relay-current.json。仅本机连接 127.0.0.1:3001，39871 为防重复启动本机占位端口。
停止：双击 Stop-Relay.cmd。启动：Start-Relay.cmd（如配置 enabled=false，程序不会发送，需重新明确启用）。
启动过滤与自身消息、文件消息事件单元测试通过。实际消息类型的端到端投递尚待新消息验证，不保证 QQ 不允许转发的内容可转发。
发送失败/超时会停止处理，delivery.json 中保留 pending_review；不要清空该文件或盲目重发。断线期间尚无自动补拉。
开机自启未配置；关闭电脑、NapCat 或转发进程会中断转发。

## 登录 Windows 后自动启动与本机提醒

启动项已注册到当前用户 Startup 文件夹，入口为 PowerShell Start-Automatic.ps1，不依赖 VBScript。
启动后每 10 秒检查一次 NapCat 登录状态，异常约 10-20 秒内检测；启动阶段保留约 20 秒等待时间。
扫码提醒窗口读取 NapCat 本地二维码，每 3 秒更新。二维码过期或未生成时请点击窗口按钮打开 NapCat 刷新。
窗口关闭按钮会将正式提醒隐藏至托盘；双击托盘图标重新显示。登录恢复后窗口自动关闭。
这是本机弹窗，不发送邮件，也不向 QQ 群发送提醒。锁屏或未登录 Windows 时，需解锁后查看。
守护状态：logs/supervisor-status.json；日志：logs/supervisor.log。
防重复启动验证通过；当前在线检测通过。未实际重启电脑，重启后的完整恢复和真实登录失效提醒尚待验证。
首次 VBScript 入口因本机缺失 .vbs 引擎而失败，已用 PowerShell 替换启动项；旧 vbs 文件保留但不再使用。
停止转发使用 Stop-Relay.cmd，守护程序检测 enabled=false 后不会重新启动转发。
