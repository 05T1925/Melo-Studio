# Melo Studio

**把一份画稿做成插画、动画和短片。** Melo Studio 是一套在本地运行的创作 Skill 与命令行工具。你可以从一组 SVG 路径开始，安排每一笔何时落下、怎样转弯、在哪里停顿，再从同一份场景导出可编辑的 SVG、无损 PNG、离线预览或 MP4。

项目起源于一棵交互式圣诞树。为了让飘雪、聚散和落款能在指定时刻重现，我们把分镜、固定帧采样、路径绘制和成片检查从网站里分离出来。**使用本仓库不需要圣诞树项目，也不需要先安装 AI 助手。**

[快速开始](#快速开始) · [选择示例](#选择示例) · [创作流程](#创作流程) · [技能索引](#技能索引) · [开发路线](#开发路线) · [开发与版本交接规范](AGENTS.md)

> 以下示例以 [v1.2.0](https://github.com/05T1925/Melo-Studio/tree/v1.2.0) 为基准。先从放映室编辑文字、时间和色板；要做多种交付，用导演台编排，再选择实际要执行的导出。

## 快速开始

需要 **Node.js 20 或更高版本**、npm 和 Git。初次安装会下载锁定的依赖，包括适配本机平台的渲染和编码组件。后续示例均在仓库根目录运行。

```sh
git clone https://github.com/05T1925/Melo-Studio.git
cd Melo-Studio
npm ci --ignore-scripts --no-audit --no-fund --cache .cache/npm
node studio.mjs check
node studio.mjs preview
```

打开最后一条命令返回的 `file`，即 `outputs/studio-*/Melo-Studio.html`。这个文件可直接在浏览器里离线打开，不需要启动服务器。选《冬夜邮戳》，拖动时间轴，看月亮、树枝和星星按笔序出现；也可以切到手绘板，画几笔后点「回放笔迹」。

**想留住整段手绘动画，请导出 JSON 配方。** 导出 SVG 或 PNG 只会保留当前画面。手绘回放按路径长度分配时间，不会还原真实书写速度或压感。

## 选择示例

五套示例均为 24 fps。单击作品名可查看原始场景配置。

| 示例 | 画幅与时长 | 适合从这里开始 |
| --- | --- | --- |
| [冬日有光](examples/letter.json) | 1280 × 720 · 7 秒 | 改中文文案、拖动缓动控制点，安排题记、标题、寄语和落款 |
| [冬夜邮戳](examples/seal.json) | 1280 × 720 · 6 秒 | 将逐笔线稿叠加在程序化背景上，最后停在完整构图 |
| [折光 M](examples/mark.json) | 1080 × 1080 · 4 秒 | 只改 JSON 就能调整标志的笔序、颜色和缓动 |
| [远山有信](examples/winter.json) | 1280 × 720 · 6 秒 | 让远山、帘幕和灯火在多个节拍间循环 |
| [潮汐唱片](examples/orbit.json) | 1080 × 1080 · 4 秒 | 用同一周期控制几何图形的转动和回位 |

## 创作流程

### 动态中文与导演编排

```sh
node studio.mjs route scene still preview movie
node studio.mjs new winter-card --template letter
node studio.mjs timeline work/winter-card/scene.json --frame 104
node studio.mjs preview work/winter-card/scene.json
```

`route` 只读简报并返回计划；`plan` 只校验场景。`@letter` 和 `@ink` 使用内置画面，不需要另写脚本。文字层的四个关键帧是入场起点、全部就位、退场起点和消失帧。非循环作品可在放映室选择「渐入彩色」。保存 JSON 配方可复现；SVG 和 PNG 仅保存一帧。文字按字库转轮廓，缺字时明确报错，字库与许可只随需要文字的离线播放器载入。

### 从笔画得到空间点阵

在粒子开发分支可用 `node studio.mjs cloud examples/seal.json --stroke crown --points 256 --frame 72`。选择一笔，按弧长把采样点映射到三维球面；输出仅为可复现的单帧 `cloud.json`，不是视频。`positions[i]` 与 `anchors` 的同索引目标点对应。画面原点在中心，短边为 1，Y 向上，Z 向观察者。邻接在初始球面固定，禁止跨抬笔段。`edges` 是拓扑，不代表每条边每帧都可见。

编译时用 [KDBush](https://github.com/mourner/kdbush) 查询候选邻居，再按三维距离限制每个点最多三条边。球面布点参考 [Spherical Fibonacci Mapping](https://doi.org/10.1145/2816795.2818131) 的正向点集思想；不依赖上一帧积分。Vibe Motion 的鱼群与克拉尼工程用于方法对照，未分发其素材和实现。

### 查上游与审片

```sh
node studio.mjs sources org:vibe-motion
node studio.mjs preview --sources
node studio.mjs frames examples/letter.json --from 68 --count 13
```

将最后一条命令返回的 `out` 目录传给 `node studio.mjs blink` 检查短时亮度反转。`node studio.mjs diff before.png after.png --exact` 要求两张同尺寸 PNG 解码后完全相同；不传预算时只报告，不判合格。运动、压缩和抗锯齿都可能造成差异。参考库的许可索引只指向上游代码，不等于授权使用演示媒体。`tools/pin-sources.py` 仅供维护者主动联网复查，不参与日常渲染。

### 用《冬夜邮戳》同时做海报和短片

```sh
# 先核对场景规格，再看全片的九个采样画面
node studio.mjs plan examples/seal.json
node studio.mjs board examples/seal.json

# 第 132 帧已收笔，适合作为海报；第 0 帧还没有完整图案
node studio.mjs still examples/seal.json --frame 132

# 先试导半秒，再按原帧率导出完整的 144 帧
node studio.mjs movie examples/seal.json --from 0 --count 12
node studio.mjs movie examples/seal.json
```

每次生成文件都会在 `outputs/` 下新建独立目录。`still` 返回的 `out` 里有同尺寸 SVG、PNG 和 `frames.json`；`movie` 返回的 `file` 指向 MP4，同目录的 `render.json` 记录帧数、时长、画幅和文件摘要。

把下面的路径替换成**完整成片**返回的 `file`，不要用试片路径：

```sh
node studio.mjs probe "你的成片路径.mp4"
node studio.mjs sheet "你的成片路径.mp4"
```

完整示例应为 **1280 × 720、24 fps、144 帧、6 秒、无音轨**。`board` 从源场景取样，`sheet` 从编码后的成片解码取样。两者对照能发现构图或压制差异；转场是否突兀、循环是否自然，仍要播放检查。

### 改一份自己的线稿

```sh
node studio.mjs new my-mark --template mark
node studio.mjs trace work/my-mark/scene.json --frame 48
node studio.mjs preview work/my-mark/scene.json
```

`new` 会建立独立的 `work/my-mark/`，同名目录已存在时请换名。编辑生成的 `scene.json`，再运行 `trace` 和 `preview`：

- `art: "@ink"` 使用内置画笔。每笔在 `strokes` 中以 `d` 路径或 `points` 点列定义，两者选一。`start` 为尚未出墨的帧，`end` 为恰好完成的帧。
- `shots` 用左闭右开区间 `[from, to)` 覆盖整条时间轴。帧从 0 开始，第 `i` 帧的时间是 `i / fps` 秒；循环不额外复制首帧。
- 选择 `seal`、`winter` 或 `orbit` 模板时，保留同目录的 `art.mjs`。它负责绘图，JSON 负责场景参数。`plan` 不执行绘图模块，预览和渲染会执行，因此只运行可信的本地代码。

### 已有素材时，从中途开始

| 手里的素材或目标 | 操作 |
| --- | --- |
| 透明动画母版 | 让场景输出透明背景，再用 `node studio.mjs frames work/my-mark/scene.json` 保留连号 PNG。`@ink` 可设置 `transparent: true`。 |
| 已有连号 PNG | `node studio.mjs encode "帧目录" --fps 24`，将 `24` 换成素材的实际帧率。要求同一系列、连续编号、尺寸一致。 |
| 已授权的本地音轨 | 在 `movie` 或 `encode` 后加 `--audio "配乐.wav"`。音轨按输出时长裁切或补静音。 |
| 粒子系统需要路径坐标 | `node studio.mjs anchors examples/seal.json --stroke crown --points 24`。按 `subpaths` 分段读取 `positions`，不要把抬笔处连起来。 |

当前 MP4 使用 H.264 / yuv420p，要求宽高均为偶数、画面完全不透明。需要透明母版和视频时，保留 PNG 序列，另做一份实底合成再编码。

## 技能索引

Skill 说明如何做创作判断，CLI 负责可重复的计算。可以直接阅读对应的 `SKILL.md`，也可以用 `node studio.mjs list` 查看目录，或用 `node studio.mjs skill melo-motion` 查看某项说明。

例如，把下面的需求交给能读取项目技能的助手，先用矢量绘图和时间设计确定笔序，再决定是否导出视频：

> 参照《折光 M》的做法，把我提供的标志路径做成 4 秒的手绘动画。外轮廓先落笔，内部线条稍后跟上，结尾留出半秒静止。先给我看分镜九宫格和收笔后的 SVG，暂时不用做 MP4。

| Skill | 解决的问题 | 相关命令 |
| --- | --- | --- |
| [melo-director](skills/melo-director/SKILL.md) | 已有素材要交付哪些产物、共用哪些步骤？ | `route`、`sources` |
| [melo-storyboard](skills/melo-storyboard/SKILL.md) | 每个镜头的主动作是什么，何时交接？ | `new`、`plan` |
| [melo-vector](skills/melo-vector/SKILL.md) | 如何保留可编辑图层，选哪一帧做海报？ | `still` |
| [melo-motion](skills/melo-motion/SKILL.md) | 如何安排笔序、停顿、跟随和循环？ | `trace`、`anchors`、`board`、`preview` |
| [melo-video](skills/melo-video/SKILL.md) | 从场景还是已有帧编码，是否保留透明通道？ | `frames`、`movie`、`encode` |
| [melo-review](skills/melo-review/SKILL.md) | 实际成片是否符合交付规格？ | `probe`、`sheet`、`diff`、`blink` |

### 可选：在 WorkBuddy 项目中使用

仅使用 CLI 不需要部署。若希望在当前项目中使用这些技能，运行 `node studio.mjs deploy`。它将技能说明写入项目的 `.workbuddy/skills/`，并用 `.workbuddy/melo-skills.lock.json` 记录文件摘要，不做全局安装。

复用到其他项目时，把**完整套件**放在目标项目的 `.workbuddy/creative-skills/` 下，在套件目录安装依赖并运行 `deploy`。升级前先比较本地改动，用 `node studio.mjs deploy --update --dry-run` 预检，再按需运行 `node studio.mjs deploy --update`，最后执行 `node studio.mjs deploy --verify` 核验入口与资源指纹；与上次记录不符的私改不会直接被覆盖。只复制技能说明不能替代渲染工具。

## 仓库结构与验证

| 位置 | 用途 |
| --- | --- |
| [studio.mjs](studio.mjs) · [catalog.json](catalog.json) | 命令入口、技能登记、示例提示与技术来源 |
| [skills/](skills/) · [examples/](examples/) | 专业技能说明与可复用场景 |
| [lib/scene.mjs](lib/scene.mjs) · [lib/ink.mjs](lib/ink.mjs) | 场景校验、固定帧绘制、路径弧长采样 |
| [lib/preview.mjs](lib/preview.mjs) · [lib/sketch.mjs](lib/sketch.mjs) | 离线放映室与手绘板 |
| [lib/media.mjs](lib/media.mjs) · [lib/registry.mjs](lib/registry.mjs) | 编码与解码验证、环境检查、项目级部署 |
| `work/` · `outputs/` | 本地作品源文件与每次导出的结果，均不纳入 Git；重要作品请另行备份 |

```sh
node studio.mjs help       # 完整命令与参数
node studio.mjs sources    # 区分实际依赖和仅供研究的参考项目
npm test                   # 运行回归测试
python3 -B tools/bundle.py # 可选：用 Python 3 生成可迁移源码包
```

[打包脚本](tools/bundle.py)按白名单收集源码、依赖锁、技能、通用示例和离线放映室，并生成 `SHA256SUMS`。源码包不包含个人作品、宿主场景或平台二进制；换机器后需要重新安装依赖。使用第三方素材、字体和音轨前，请核实授权范围。

## 开发路线

**开始下一阶段前，先复检并优化上一轮。** 回归通过后提交、推送，读回远端主分支和相应版本标签，核验无误再开新一轮。仅在本地完成开发或部署，不代表已经发布。接手项目请先读 [AGENTS.md](AGENTS.md)，其中列出了验收清单、提交格式和遇到问题时的停止条件。

| 状态 | 方向 |
| --- | --- |
| 已发布 · [v1.0.0](https://github.com/05T1925/Melo-Studio/tree/v1.0.0) | 建立分镜、矢量绘图、固定帧动画、视频导出和成片验收流程。 |
| 已发布 · [v1.1.0](https://github.com/05T1925/Melo-Studio/tree/v1.1.0) | 加入手绘回放、逐笔描线、路径追踪与粒子锚点导出。 |
| 已发布 · [v1.2.0](https://github.com/05T1925/Melo-Studio/tree/v1.2.0) | 加入导演编排、多文件技能部署与核验、动态中文、参考库、渐入彩色与同帧和序列审片。 |
| 后续探索 | 从三维作品中提炼粒子、运镜与光影方法，逐步扩展字幕、声音设计和跨媒介审片。 |

长期的分工是：**创作方法写进技能，通用算法放进工具，风格保存为配方，项目特有的交互和素材留在原项目。**
