---
name: melo-motion
description: 用于可复现的 SVG 动画、生成艺术、动画分层、缓动节拍、粒子循环、固定帧采样及无缝衔接。适合多画幅动效和从项目中提炼可复用片段；已有 Three.js 站点单纯卡顿应优先用专项排查技能。
agent_created: true
---

# 时间设计 · 固定帧

1. 按 `frame / fps` 求秒数，`progress = frame / frames` 驱动全局运动。镜头内使用 `shotProgress`，只让与叙事有关的通道重置。每帧从固定种子重新生成同一批形体，禁止使用当前日期、上一帧余量或无种子随机决定构图。
2. 保持主体身份，错开主动作与跟随动作。想让小物件更轻，缩短启动、延后跟随，不要给所有对象相同弹性曲线。循环用整数倍的正弦周期或可平铺场，输出区间 `[0,frames)`；给非循环动作预留末帧停顿。
3. 进入本地套件根（宿主项目内通常 `.workbuddy/creative-skills/`）。执行 `node studio.mjs board examples/winter.json` 抽帧看构图，`node studio.mjs frames examples/winter.json --from 0 --count 12` 检查相邻帧。`node studio.mjs preview` 生成独立示例播放器，项目单独预览用 `node studio.mjs preview work/作品短名/scene.json`。只对可信作品执行，预览与成片应共用绘图函数。
4. 重点检查起止速度、缩放边缘、瞬时亮度和镜头交接。离线采样与交互播放分开验收，减少动态偏好下默认停在静帧。WebGL 站点用适配器在固定时间读取，不替换现有动画循环、摄影机或生产配置。
