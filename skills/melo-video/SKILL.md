---
name: melo-video
description: 用于本地程序化动画、连号 PNG 帧或受控项目时间轴的 MP4 导出、配音配乐合成与成片检查。只按明确交付需求渲染；不发往网络，不用于通用音视频下载。
agent_created: true
---

# 视频工坊 · 逐帧交付

在含有 `studio.mjs` 的套件目录运行；宿主项目内通常为 `.workbuddy/creative-skills/`。

## 输出与审片交接（v1.9）

向审片方交接同一次 `movie` 的成片、`render.json`、帧段和对应原稿。有合成声时同时保留同目录 `mix.wav`，静音则注明 `--mute`。独立海报记录源帧号。用 `deliver` 建立关联后再用 `screen --pack` 交付。脚本素材、外部替换音轨和透明母版不在自动重建范围，不应强行标为通过。`--credit` 记录不代表授权已核验。

## 字幕输出（v1.14）

选择 `caption render 原剪辑.json --track 字幕轨.json --pack` 同时生成烧录三版、SRT、WebVTT 与逐句检查。用 `--layout` 传入已经确认的画幅计划。从 `caption plan` 的各版带字幕配方先 `movie --from N --count 12` 试片。技术归档仅封装成片及其证据，另留外置字幕、时钟和制作回执；向播放端提供旁挂时配套未烧录原片，避免重影。

## 多画幅输出（v1.13）

从同一 `@reel` 及其画幅计划开始。`aspect plan` 检查分镜与混音，先对每个导出的配方 `movie --from N --count 12` 试片。`aspect render 原稿.json --layout layout.json --pack` 通过几何检查后才逐版编码。每版保存独立配方、成片、联系表及交件，`renders.json` 绑定混音、帧时钟和三版摘要。不同画幅不能以拉伸旧片代替输出；跨画幅请按同一总片时间核对，不假定素材摘要相同。

## 多镜输出（v1.8）

`node studio.mjs cut examples/voyage.json --pack --mix` 可输出内嵌清单与总片混音。单镜头声音用 source、mute、auto、ink 或 winter，增益 0–1。转场按采样位置交叉淡化，硬切两端使用防爆音短窗。试听不改变导出。剪辑中循环素材也只截取一次源区间。用 `movie examples/voyage.json --from 150 --count 12` 试片，再输出整片。`--mute` 保留画面但移除音轨。`sound` 可按总片帧号导出一段原混音，不允许对整片套用单场景预设。

核对时运行 `probe 影片.mp4 --against 剪辑.json`；试片带相同 `--from`，主动静音加 `--mute`。确认 joins 的交接采样与 sync 的音轨检查分别通过；外部替换配乐不应直接与原混音比较。

## 声音设计与交付（v1.7）

1. 原稿不带 `sound` 时不自动加配乐。需要配音可用 `node studio.mjs sound examples/flight.json --preset ink`，粒子和雪景可用 `winter`，`auto` 根据当前母版选择。输出 48 kHz 立体声 WAV、事件和逐帧能量报告、声音配置；内置母版还返回可直接渲染的 `scene`。选择原稿中的关键帧生成快照，改动作后再核对。可以用 `node studio.mjs new evening --template chimes` 创建原创循环铃声模板。
2. 在放映室点「有声试听」启动，普通播放初始静音。选轨调量、选事件修改帧号或生成新预设后导出配方。`sound.master`、轨道和事件增益均为 0–1，`pan` 取 −1 至 1，`at` 和 `len` 使用帧，`attack` 与 `release` 是事件长度占比。非循环事件不能延伸至片外；循环自动接回尾音。`bell`、`pluck`、`wind`、`brush`、`spark`、`pad` 都是合成音，不需要第三方录音。没有音频设备时仍可下载 WAV。
3. 用 `movie` 渲染新配方，`--from` 加 `--count` 会按绝对帧裁切合成声音，不从片头重新起音。`--mute` 强制无音轨，和把总音量改为 0 不同。`--audio` 使用已授权的本地 WAV 替换而非叠加，从外部音轨起点开始；可加 `--credit` 记录作者、来源和授权依据。没有授权时只用程序音或保持静音。不要把用户的外部文件、个人地址和私有记录放进公开包。
4. 先检查试片，再验整片。`probe 成片.mp4 --against 对应配方.json` 仅用于合成声轨，片段要再带上与导出相同的 `--from`。`sheet` 查解码画面。报告峰值、RMS、音轨时长和实际验证范围，勿以元数据替代耳听或替代实际声轨比较。

## 视频输出

- `node studio.mjs movie examples/winter.json`：将设计帧直接送入本地编码器，默认无声；先用 `--count 12` 作试片。`--from` 从零开始计数，不改变原时间轴。需要用户已授权的 WAV 音轨时加 `--audio 文件.wav`。按整段成片长度裁切或补静音；不自动调整声音内容或发布。不要把成片时间与动画原点混淆。
- `node studio.mjs encode 帧目录 --fps 24`：只取同一系列连续编号 PNG，尺寸与编号不合规先停；不要借缩放或跳帧掩盖问题。透明作品用 `frames` 保存母版，普通 H.264 只交付不透明背景。
- 站点适配器另存于使用方项目。圣诞树仅在已接入的宿主根运行 `node .workbuddy/aurora-lab/cli.mjs render --from 0 --count 48 --fps 24 --width 720 --height 1280`；不要把该项目的签名、海报和授权字体放进通用库。
- 输出 H.264、yuv420p、恒定帧率、快速起播 MP4。再用 `node studio.mjs probe 文件.mp4` 解码复核宽高、帧数、时长、帧率与音轨。空白、误裁、节奏错位需要肉眼复核，成功编码不是成片质量保证。使用本地锁定工具；不修改全局 PATH 或系统依赖。
