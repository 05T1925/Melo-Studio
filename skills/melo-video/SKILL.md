---
name: melo-video
description: 用于本地程序化动画、连号 PNG 帧或受控项目时间轴的 MP4 导出、配音配乐合成与成片检查。只按明确交付需求渲染；不发往网络，不用于通用音视频下载。
agent_created: true
---

# 视频工坊 · 逐帧交付

在含有 `studio.mjs` 的套件目录运行；宿主项目内通常为 `.workbuddy/creative-skills/`。

- `node studio.mjs movie examples/winter.json`：将设计帧直接送入本地编码器，默认无声；先用 `--count 12` 作试片。`--from` 从零开始计数，不改变原时间轴。需要用户已授权的 WAV 音轨时加 `--audio 文件.wav`。按整段成片长度裁切或补静音；不自动调整声音内容或发布。不要把成片时间与动画原点混淆。
- `node studio.mjs encode 帧目录 --fps 24`：只取同一系列连续编号 PNG，尺寸与编号不合规先停；不要借缩放或跳帧掩盖问题。透明作品用 `frames` 保存母版，普通 H.264 只交付不透明背景。
- 站点适配器另存于使用方项目。圣诞树仅在已接入的宿主根运行 `node .workbuddy/aurora-lab/cli.mjs render --from 0 --count 48 --fps 24 --width 720 --height 1280`；不要把该项目的签名、海报和授权字体放进通用库。
- 输出 H.264、yuv420p、恒定帧率、快速起播 MP4。再用 `node studio.mjs probe 文件.mp4` 解码复核宽高、帧数、时长、帧率与音轨。空白、误裁、节奏错位需要肉眼复核，成功编码不是成片质量保证。使用本地锁定工具；不修改全局 PATH 或系统依赖。
