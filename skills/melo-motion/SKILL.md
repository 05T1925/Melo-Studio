---
name: melo-motion
description: 用于 SVG 路径生长、手绘笔序、Logo 揭示、生成艺术、动画分层、缓动节拍、粒子循环、固定帧采样及无缝衔接。适合多画幅动效和从项目中提炼可复用片段；已有 Three.js 站点单纯卡顿应优先用专项排查技能。
agent_created: true
---

# 时间设计 · 固定帧

对于画线、手签与标志显现，优先 `node studio.mjs trace examples/mark.json --frame 48` 检查笔长、完成度与笔尖位置，再运行 `preview`。

- `start` 为尚未出墨的帧，`end` 为恰好完成的帧，二者都在有效帧内。动画按近似弧长裁切，抬笔距离不计。`reverse` 反向走笔，`linear` 匀速，`smooth` 首尾缓动，`out` 减速。需要同时起笔可用相同起始帧。
- `pen.weight` 控制线宽倍数，`pen.noise` 为纸面固定的手绘起伏量，`pen.tip` 统一开关笔尖，`pen.ease` 选择 original 保留分笔设置。不要逐帧重抽扰动。在 0、交接帧、中点和尾帧复测：无提前残点、没有跨笔连接、终态不残留笔尖。默认非循环标志应留足静止时间。
- 为粒子动画导出 `node studio.mjs anchors examples/seal.json --stroke crown --points 24`。先检查 `subpaths` 的 offset、count、closed，再逐段读取 positions；禁止把不同笔段连接起来。坐标以画布中心为原点，短边长度为 1，向上为正，z 为 0。采样取原始设计线，不含笔触噪声、镜头或绘图模块额外变换。先在副本中测试身份映射，禁止自动替换已有项目的锚点。
- 用手绘页采集的是几何笔序而非实时速度与压感，回放时长按长度分配。雪景印记示例是可独立导出的素材，不会注入圣诞树网站。


1. 按 `frame / fps` 求秒数，`progress = frame / frames` 驱动全局运动。镜头内使用 `shotProgress`，只让与叙事有关的通道重置。每帧从固定种子重新生成同一批形体，禁止使用当前日期、上一帧余量或无种子随机决定构图。
2. 保持主体身份，错开主动作与跟随动作。想让小物件更轻，缩短启动、延后跟随，不要给所有对象相同弹性曲线。循环用整数倍的正弦周期或可平铺场，输出区间 `[0,frames)`；给非循环动作预留末帧停顿。
3. 进入本地套件根（宿主项目内通常 `.workbuddy/creative-skills/`）。执行 `node studio.mjs board examples/winter.json` 抽帧看构图，`node studio.mjs frames examples/winter.json --from 0 --count 12` 检查相邻帧。`node studio.mjs preview` 生成独立示例播放器，项目单独预览用 `node studio.mjs preview work/作品短名/scene.json`。只对可信作品执行，预览与成片应共用绘图函数。
4. 重点检查起止速度、缩放边缘、瞬时亮度和镜头交接。离线采样与交互播放分开验收，减少动态偏好下默认停在静帧。WebGL 站点用适配器在固定时间读取，不替换现有动画循环、摄影机或生产配置。
