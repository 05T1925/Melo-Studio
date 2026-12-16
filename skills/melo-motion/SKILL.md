---
name: melo-motion
description: 用于动态中文、逐字排版、多层关键帧、贝塞尔缓动、遮罩揭幕、SVG 路径生长、手绘笔序、Logo 揭示、粒子循环、固定帧采样及无缝衔接。适合多画幅动效和从项目中提炼可复用片段；已有 Three.js 站点单纯卡顿应优先用专项排查技能。
agent_created: true
---

# 时间设计 · 固定帧

## 词句节拍（v1.14）

从 `caption edit examples/voyage.json --track examples/captions.json` 开始。句段使用总片绝对帧，首字或首词的起帧等于句首，右端不含。`word` 按词组、`glyph` 按单个字符移动强调色，`line` 整句保持，均不逐字改变版面。词句和主题跨画幅共享，字号、行长、停靠分别调整。一个转场只在总片合成后绘制一次。保留导出轨道和未烧录母版。

## 分镜多画幅（v1.13）

在内嵌水墨、风铃或粒子剪辑上运行 `aspect edit examples/voyage.json`，分开设置横、方、竖每个镜头的取景与标题位置。用同一帧号对照，重叠时两镜都要检查。先调主体再调文字，只让环境铺满画布，不缩放整条成片。切换画幅不改入出点和混音；共享素材只有在设置不同的镜头间才会拆分。导出计划后对同一原稿运行 `aspect plan examples/voyage.json --layout layout.json --strict`。本页可逐镜预览，整段结论以扫描报告为准。

## 同拓扑形变（v1.6）

在非循环 `@ink` 场景中配置 `morph`。一个目标 ID 只对应一笔，子路径数量、开闭类型、抬笔顺序须一致；目标只能给 d 或 points。`align: auto` 编译时比较方向和闭环起点，`order` 保留给定点序。最多 32 个目标、128 个抬笔段、源和目标合计 16000 个采样区间。起始帧不能早于所选笔画完成帧，结束帧须在片内；ease 选择 smooth 或 linear，dust 为 0–1。节拍编辑不改文字和装饰层，需分别审查交接。过渡的宽度信号取自源笔画，目标 width 可改变基准宽度；未配笔锋时仍可单独形变。

先用 `node studio.mjs trace examples/flight.json --frame 97` 看形变进度、笔尖和线宽，再查起止两侧及反向跳转。`morph` 命令只另存完整中心线，不代表合成静帧。形变不是任意图像的自动语义匹配，遇到拓扑变化请先分笔，不任意补桥。

## 自然环境（v1.5）

在套件根运行 `node studio.mjs new harbour --template fjord`，用 `preview work/harbour/scene.json` 进入放映室。实底粒子模板可选极光初雪、静湖薄雾、逆风飞雪。`environment` 的 wind 是 −1 至 1 的横向漂移，aurora、mist、snow、water 是 0–1 的极光、雾、雪量与水波。切换预设会替换五个参数；关闭环境回到原星网背景，重置恢复原配方。导出时保存当前状态，切换画幅后用导出的文件重新生成成片。透明底先移除环境。

用 `node studio.mjs field examples/fjord.json --scan` 复核基础场周期，用 `lens examples/fjord.json --scan` 复核点阵和焦点。雪花按稳定编号取相位，在画面外换行；相同种子不要用帧间状态补算。只改变雪量时不应重抽旧雪花。风力为零不等于冻结，保持帆形时湖面和极光仍然可以动。任意帧可回访，最终以实际导出与接缝验收为准。

## 取景与追光（v1.4）

在套件根用 `node studio.mjs new firefly --template halo` 建独立配方。先定构图，再调光。`@particles` 可加 `lens`；用 2–32 个递增的 `keys`。每键含 frame、pan 两维、zoom（0.2–4）、roll（±180 度）和 focus 三维；可加 bend（±1）改变到下一站的弧高。取景与焦点 XY 用短边单位，范围 ±2，焦深 Z 为 ±0.8。循环最后一键为 frames，姿态与第一键相同；非循环为 frames−1。`smooth` 到站减速，`linear` 段内近似等弧长。不要用第二个时钟追赶焦点。

在预览中选择机位调整取景，点「应用机位」；点选画面以已应用的焦深定位，也可键盘填数。聚光强度与离焦柔化为 0–1，光域半径是短边的 0.04–0.5。光影对照会影响导出，结束对照再保存。横、竖、方只改取景，不拉伸点阵；含文字图层的作品保留原画幅。用 `node studio.mjs lens examples/halo.json --scan` 检查，复看最紧帧和接缝。新参数仅作用于镜头母版，不影响已有模板。

## 空间粒子（v1.3）

- 在套件根用 `node studio.mjs new starlight --template nova` 创建独立母版。或用 `node studio.mjs particleize examples/mark.json --stroke m-outer --points 320` 取一笔，按返回路径重新预览；仅使用设计线，不读取外部绘图函数的位移、笔刷和背景。保留每个抬笔段及开闭状态，核对原画布与色板。
- 使用 `@particles`、一笔同名 strokes 和 particles。count 为 2–4096（每段开放线至少 2 点、闭环至少 3 点）。四个 keys 为开始聚拢、到达、离开、归球，必须在片内递增。radius 为短边比 0.08–0.44，turns 为有符号旋转圈数 −2 至 2，depth 为 0–1，size 为 0.25–4，links 为布尔值。点数和种子改动后重新加载；滑杆不重建近邻。透明输出用 PNG 序列，不送 H.264。
- 用 `node studio.mjs cloud examples/nova.json --frame 100` 读取含 XYZ、边和段表的快照；对照 anchors 同编号目标，确认点序、端点、停留及循环接缝。缩小画幅先等比变换路径，不是只改 width、height。乱序回访，检查动线与高亮。该模板是三维坐标投影到 SVG，不是 GPU 物理仿真。

## 从银灰渐入彩色

在非循环配方中加入 `"reveal":{"start":12,"end":84}`，或在放映室点「渐入彩色」并设置帧号。`start` 及之前将色板转成等亮度灰阶，`end` 及之后完全恢复原色。中段在线性 sRGB 中按绝对帧缓动，图层、笔迹与正文共用色板。只处理来自 palette 的颜色，不改变透明度、自定义图形的硬编码颜色或原素材。不要直接套在循环末尾。

用 `node studio.mjs sources 渐入彩色` 查方法来源。比较处理前后同一帧：片头有色差，结束后原始 RGBA 应完全一致；用 `diff` 而不是只查文件体积。仅在作品副本上试验。

## 文字分层与时间轴（v1.2）

- 在套件根执行 `node studio.mjs new winter-card --template letter`，直接编辑 `work/winter-card/scene.json` 的 layers。用 `node studio.mjs timeline work/winter-card/scene.json --frame 104` 看实际字号与可读时间；`preview` 的时间轴编辑器可改文案、位置、四个关键帧、字号与节奏。导出配方后用 `movie` 生成 MP4。
- `keys` 严格递增，分别是入场前、末字就位、开始退场及完全消失帧；`stagger` 是字间延迟帧数，长句将受入场长度限制。`rise` 逐字上浮、`drift` 轻移、`gather` 聚拢、`wipe` 整行遮罩。`curve` 是归一化贝塞尔控制点 [x1,y1,x2,y2]，按时间反解。0 帧不一定适合当海报，检查 poster。
- 文字用马善政简体字库转路径。仅支持字库覆盖的独立字形，不绕过缺字提示；不保证复杂文字连写。每层一行；适配宽度可能缩字，应检查最终尺寸。可在旧模板顶层加 layers，不用覆盖原绘图函数。字体和引擎只在含文字的离线预览内嵌。保存作品时连同来源许可保留。

## 描线与采样

对于画线、手签与标志显现，优先 `node studio.mjs trace examples/mark.json --frame 48` 检查笔长、完成度与笔尖位置，再运行 `preview`。

- `start` 为尚未出墨的帧，`end` 为恰好完成的帧，二者都在有效帧内。动画按近似弧长裁切，抬笔距离不计。`reverse` 反向走笔，`linear` 匀速，`smooth` 首尾缓动，`out` 减速。需要同时起笔可用相同起始帧。
- `pen.weight` 控制线宽倍数，`pen.noise` 为纸面固定的手绘起伏量，`pen.tip` 统一开关笔尖，`pen.ease` 选择 original 保留分笔设置。不要逐帧重抽扰动。在 0、交接帧、中点和尾帧复测：无提前残点、没有跨笔连接、终态不残留笔尖。默认非循环标志应留足静止时间。
- 为粒子动画导出 `node studio.mjs anchors examples/seal.json --stroke crown --points 24`。先检查 `subpaths` 的 offset、count、closed，再逐段读取 positions；禁止把不同笔段连接起来。坐标以画布中心为原点，短边长度为 1，向上为正，z 为 0。采样取原始设计线，不含笔触噪声、镜头或绘图模块额外变换。先在副本中测试身份映射，禁止自动替换已有项目的锚点。
- 用手绘页采集的是几何笔序而非实时速度与压感，回放时长按长度分配。雪景印记示例是可独立导出的素材，不会注入圣诞树网站。


1. 按 `frame / fps` 求秒数，`progress = frame / frames` 驱动全局运动。镜头内使用 `shotProgress`，只让与叙事有关的通道重置。每帧从固定种子重新生成同一批形体，禁止使用当前日期、上一帧余量或无种子随机决定构图。
2. 保持主体身份，错开主动作与跟随动作。想让小物件更轻，缩短启动、延后跟随，不要给所有对象相同弹性曲线。循环用整数倍的正弦周期或可平铺场，输出区间 `[0,frames)`；给非循环动作预留末帧停顿。
3. 进入本地套件根（宿主项目内通常 `.workbuddy/creative-skills/`）。执行 `node studio.mjs board examples/winter.json` 抽帧看构图，`node studio.mjs frames examples/winter.json --from 0 --count 12` 检查相邻帧。`node studio.mjs preview` 生成独立示例播放器，项目单独预览用 `node studio.mjs preview work/作品短名/scene.json`。只对可信作品执行，预览与成片应共用绘图函数。
4. 重点检查起止速度、缩放边缘、瞬时亮度和镜头交接。离线采样与交互播放分开验收，减少动态偏好下默认停在静帧。WebGL 站点用适配器在固定时间读取，不替换现有动画循环、摄影机或生产配置。
