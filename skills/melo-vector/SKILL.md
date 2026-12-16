---
name: melo-vector
description: 用于原创 SVG 矢量插画、自有 Logo 分笔描线、手绘笔迹、邮戳、海报、几何纹样、透明底素材和程序化绘图。需要可编辑路径或从同一设计导出 SVG、PNG 时使用；不是照片修复或图形性能诊断。
agent_created: true
---

# 矢量画室 · 可编辑母版

## 变宽笔锋与可编辑轮廓（v1.6）

`node studio.mjs new cloudbird --template flight` 创建独立线稿。`pen.brush` 的 mode 为 auto、pressure、speed 或 uniform；taper 取 0–0.5，amount 和 smooth 取 0–1。pressure 与 time 是每笔与 points 等长的可选数组；压力范围 0–1，相对毫秒从 0 开始、非递减。自动模式优先压力，缺失时根据速度估宽，再退回等宽基底，不给鼠标伪造笔压。闭合笔迹不收锋，开放路径每次提笔单独起收。`trace` 检查 widthSource 和 widthRange。抬笔后以上述设置渲染最终轮廓，回放帧数仍按路径长度分配。

`node studio.mjs outline examples/flight.json --layer title --join` 提取完整排版的字形外缘，不是文字书写中心线。`node studio.mjs morph examples/flight.json --frame 126 --join` 只提取参与形变的设计线。如果需要粒子，把返回的 `file` 送给 `particleize`，使用 `--stroke subject --points 900`。不合并则按返回的独立笔画 ID 处理。手绘板只恢复本板支持的笔迹，不用它重开带文字、形变或铺色的作品，改用 `preview 配方路径`。

## 路径标志与手绘（v1.1）

- 对独立线稿，执行 `node studio.mjs new my-mark --template mark`。此模板用 `art: "@ink"`，仅编辑 `scene.json` 就能出片。把已获授权的路径 `d` 放入 `strokes`，不是粘贴整个 XML。先将坐标变换烘焙为画布坐标；不要把粗线条外轮廓误当作中心线。支持 M/L/H/V/Q/T/C/S/A/Z 及对应小写。多次 M 是抬笔，不跨段连接。
- 每笔包含唯一 id、d 或 points 二选一、start、end、color（色板下标）、width。可选 reverse、ease、tip。纯绘图配方可用 `transparent: true` 输出透明 SVG 或 PNG；MP4 先合成实底。
- 从离线放映室选择手绘，逐笔作画，撤回或回放。在空白手绘板点「打开手绘配方」可重新编辑本版导出的手绘 JSON；不接受任意 SVG、标志模板或外部代码。导出配方 JSON 后执行 `node studio.mjs movie 配方.json`。不要把浏览器当前静帧的 SVG 当成完整笔序。示例 `seal` 为程序化环境与路径结合，下载的配方要和 seal.mjs 放在同一目录。

## 程序化插画

1. 在本地套件目录（通常 `.workbuddy/creative-skills/`）执行 `node studio.mjs new 作品短名`，除非已有工程。用 `scene.json` 保存尺寸、色板、随机种子和帧率。编辑同目录 `art.mjs` 的 `draw` 函数，输出 SVG 内部图形片段，不创建 HTML 或额外计时器。输入里有 width、height、palette、progress、frame、shotProgress、seed。使用统一坐标与命名图层，按背景、中景、主体、前景顺序堆叠。
2. 先看黑白轮廓；保留一个明度焦点，冷暖搭配只服务主次。用清晰的路径转折代替密集锚点。每层用 `g` 和独立 `id`；渐变、裁切、符号引用必须在该图内可解析。避免脚本、外链、网页字体、动态事件和远端图片。文字需转路径或核实字体环境，不能假设机器都有同一字体。需要透明底时省略实色背景。
3. 运行 `node studio.mjs still work/作品短名/scene.json --frame 0`，检查输出目录里的可编辑 SVG 与同尺寸 PNG。再抽中间帧、末帧和边缘点。PNG 由 resvg 生成，网页与离线滤镜存在差异时，以最终目标端复核，不能说两个引擎逐像素一致。
4. 输出透明动画优先 PNG 序列；H.264 不保留 alpha。仅用自有或有授权的资源。插画参考与成品分离，禁止覆盖输入文件。套件只运行已审阅的本地绘图代码，不运行来路不明的外部脚本。
