# Melo Studio

**把一份画稿做成插画、动画和短片。** Melo Studio 是一套在本地运行的创作 Skill 与命令行工具。你可以从一组 SVG 路径开始，安排每一笔何时落下、怎样转弯、在哪里停顿，再从同一份场景导出可编辑的 SVG、无损 PNG、离线预览或 MP4。

项目起源于一棵交互式圣诞树。为了让飘雪、聚散和落款能在指定时刻重现，我们把分镜、固定帧采样、路径绘制和成片检查从网站里分离出来。**使用本仓库不需要圣诞树项目，也不需要先安装 AI 助手。**

[快速开始](#快速开始) · [选择示例](#选择示例) · [创作流程](#创作流程) · [技能索引](#技能索引) · [开发路线](#开发路线) · [开发与版本交接规范](AGENTS.md)

> 以下示例以 [v1.14.0](https://github.com/05T1925/Melo-Studio/tree/v1.14.0) 为基准。默认展示《一纸入夜》剪辑台。可从[三画幅编排](#镜头级多画幅)、[字幕与阅读](#跨画幅字幕与阅读节奏)开始，或进入[成片交付](#跨媒介交付与复核)、[按帧批注](#帧级批注和修订记录)、[多人会审](#多轮会审与合并)和[试调候选](#创作修订与候选)。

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

**想留住整段手绘动画，请导出 JSON 配方。** 导出 SVG 或 PNG 只会保留当前画面。回放仍按弧长分配帧数。手绘板记录每点相对毫秒；触控笔有可用压力读数时另存 `pressure`，鼠标不伪造笔压。按下拖动时先显示中心线，抬笔后绘制变宽轮廓。采样时间用于估算笔宽，不等于实时回放原始书写节奏。

在 `pen` 中可选 `"brush":{"mode":"auto","taper":0.16,"amount":0.8,"smooth":0.45}`。`auto` 优先压感再看速度，`pressure` 和 `speed` 只用所选信号，没有数据时使用等宽基底，`uniform` 仅保留起收锋。`taper` 为每段两端各自的长度占比（0–0.5），闭环忽略；`amount` 与 `smooth` 分别控制宽度响应与信号平滑（0–1）。用 `trace` 查看实际来源与可见宽度范围。未启用 `brush` 的旧配方沿用原绘制逻辑。

## 选择示例

十一套示例均为 24 fps。单击作品名可查看原始场景配置。

| 示例 | 画幅与时长 | 适合从这里开始 |
| --- | --- | --- |
| [一纸入夜](examples/voyage.json) | 1280 × 720 · 21 秒 | 四个镜头依次圆形揭幕、交叉溶解和擦除；可改裁切、次序、转场与声音 |
| [月下听铃](examples/chimes.json) | 1280 × 720 · 8 秒 | 三只琉璃铃按左右声像响应，拨弦、和声与夜风共四轨，尾音跨循环衔接 |
| [云起成鹤](examples/flight.json) | 1280 × 720 · 8 秒 | 四笔写云，再舒翼成鹤。调整起收锋、变形起止帧和飞墨，导出中间姿态 |
| [极光归帆](examples/fjord.json) | 1280 × 720 · 8 秒 | 切换风、雪、极光和湖雾，观察星帆倒影与镜头衔接 |
| [流萤蝶影](examples/halo.json) | 1280 × 720 · 9 秒 | 粒子聚成蝴蝶，追光从左翼越过蝶身移至右翼。可编辑机位、焦点与横竖画幅 |
| [星潮鲸歌](examples/nova.json) | 1280 × 720 · 8 秒 | 从球面聚合为 18 段鲸形星图，编辑纵深、圈数和关键帧，再回到起点 |
| [冬日有光](examples/letter.json) | 1280 × 720 · 7 秒 | 改中文文案、拖动缓动控制点，安排题记、标题、寄语和落款 |
| [冬夜邮戳](examples/seal.json) | 1280 × 720 · 6 秒 | 将逐笔线稿叠加在程序化背景上，最后停在完整构图 |
| [折光 M](examples/mark.json) | 1080 × 1080 · 4 秒 | 只改 JSON 就能调整标志的笔序、颜色和缓动 |
| [远山有信](examples/winter.json) | 1280 × 720 · 6 秒 | 让远山、帘幕和灯火在多个节拍间循环 |
| [潮汐唱片](examples/orbit.json) | 1080 × 1080 · 4 秒 | 用同一周期控制几何图形的转动和回位 |

## 创作流程

### 跨媒介交付与复核

先运行 `node studio.mjs movie examples/voyage.json`。使用返回的 `file` 和同目录的 `render.json`，不要将不同次输出拼到一起。以下命令中将中文路径换成实际文件名：

```sh
node studio.mjs deliver examples/voyage.json --film 影片.mp4 --receipt 渲染记录.json
node studio.mjs verify 验收目录 --digest 清单摘要 --deep
```

`deliver` 接收实底内置数据配方或剪辑清单和本地 H.264 / yuv420p MP4（最多 512 MiB、120 秒），不执行外部绘图脚本。剪辑保存展开的素材，单场景保留源文件字节。片段须加原始 `--from` 和 `--count`；`--frame` 是源时间轴海报帧号。主动静音带 `--mute`，非静音只核对合成音源，不检查外部替换音乐。可选 `--png` 与 `--wav` 对照已有文件的**字节**；未指定则从母版重建，不能当成核验过已有海报或 WAV。可选 `--receipt` 比对原始渲染记录的配方、片段、首尾源帧、成片和混音摘要，只保留核对字段，不抄录私人备注。没有渲染记录时只做内容对照，不能证明渲染来源。

报告包含每帧实际时间戳、全尺寸 RGB 平均绝对误差、12 × 8 分区的最大平均颜色偏差、源片帧号和声轨残差。RGB 均差大于 8、分区偏差大于 32、时间偏差大于 0.05 帧、声音 RMS 差达到 0.04 或残差大于 0.045 会定位到帧。另核对整段声音相关性。暗场、亮场、停留、短时亮度回返只提示复看。`proof.png` 每行依次为母版、实际解码、六倍色差示意。错误配对返回 2，保留对照结果；无法读入或规格不兼容返回 1。输入文件不会被覆盖。

`verify` 核对固定文件清单、摘要及依赖关系；`--deep` 重算所有源帧、海报、声音和实际成片对照，要求报告与证据逐字节相符。请用相同版本与运行依赖，跨平台差异要复查。把 `digest` 通过可信渠道单独保存，再用 `--digest` 比对；没有外部摘要时只验证内部一致性，不是数字签名、作者证明、授权审核或人工审片。

### 跨画幅字幕与阅读节奏

```sh
node studio.mjs caption edit examples/voyage.json --track examples/captions.json
node studio.mjs caption plan examples/voyage.json --track examples/captions.json --strict
node studio.mjs caption render examples/voyage.json --track examples/captions.json --pack
```

在字幕页选画幅、点句子定位。逐行填入「起帧 空格 文字」，调整到达时刻、结束帧、强调模式、全局配色或该画幅的字号与行长，点击「应用修改」。导出轨道保存，以上命令的 `--track` 改为导出路径。页面不会持久保存；有超限可导出轨道继续修订，未通过的版本不提供成片配方下载。修改画面或剪辑请回到原母版重新编排。

`render` 在帧段、原画幅和字幕检查全部通过后才编码。带 `--pack` 的技术包包含三版可重建的烧录配方与成片；制作目录另存独立的 SRT、WebVTT、字幕轨、逐句报告和 `renders.json` 摘要，外置文件不在 `verify-set` 的核验范围内。要复现无字幕版本请用 `aspect render`。

从未烧录的剪辑开始，可选 `--layout layout.json` 或 `--short 720`。轨道使用总片绝对帧 `[from,to)`，每个 `beats` 项是 `[起帧,文本]`，首项与句首同帧，每项持续到下项或句尾。`line` 整句显示、`word` 逐词强调、`glyph` 按单字强调，全句在这段时间始终可读。字词时刻由作者提供，不是语音转写。每条以小写字母开头的唯一编号最多 32 位，可含数字、连字符。时长、帧率必须与剪辑相同，首次自建可将 `clock` 设为 `null`，随后使用输出的 `captions.json` 锁定剪辑时钟。

每版单独设置字号（以短边 720 为基准）、单行最大码位数和 `auto`、`top` 或 `bottom` 停靠。优先使用一行，最多两行；按字形测量，避开常见中文禁断位置、拉丁串和小数，兼顾词界与行宽。每句保留同一位置，对照转场两侧被测主体的外框，另保护云鹤样例的小舟、印章与日轮。不会识别画面中所有装饰。默认 `maxCps:9` 表示每秒最多 9 个非空白码位，含标点；`minSeconds:1` 是单条最短显示秒数。两者可调，无法代替人工阅读。字库不支持的字符会报错，不自动替换。

`*-reading.json` 记录逐句字数、秒数、读速、断行与冲突帧。`short`、`speed`、`overflow`、`collision` 分别指时长不足、读速过快、放不下、遮挡；严格模式返回 2。可排版时同时另存各版带字幕配方和 SRT、WebVTT，时间从绝对帧换算到毫秒；旁挂只保留文本和分行，不保留强调、底色或位置。不要把旁挂轨和已烧录版本叠加播放。

### 镜头级多画幅

```sh
node studio.mjs aspect edit examples/voyage.json --short 720
node studio.mjs aspect plan examples/voyage.json --layout layout.json --strict
node studio.mjs aspect render examples/voyage.json --layout layout.json --pack
```

第一条命令生成离线三联页。选画幅和镜头，逐帧调整位置、缩放和留白。页面下方可检索参考和导出来源。更改只在本页内存中；点击「导出画幅计划」，将后两条命令中的 `layout.json` 换成得到的文件。单独导出的本版配方可用 `still`、`movie` 再制，不能替代整套计划。也可不传计划直接使用默认值。

`render` 在三版几何检查通过后才编码，任何未测或越界均返回 2 并保留诊断。分别生成三版影片、解码联系表和技术交件；`renders.json` 保存时钟、混音、原稿、各版配方与影片摘要。加 `--pack` 生成可供 `verify-set --deep` 重建的成片集，画幅计划和制作记录另存，勿混入已封装的技术交件。横方竖视图按总片帧对齐，不用不同画幅的像素差度量创作质量。

支持从原始 `@reel` 中的 `@ink`、`@chimes`、`@particles` 镜头生成独立配方。短边取 180–2160 间 18 的倍数，默认分别生成 1280×720、720×720、720×1280。输出 `layout.json` 绑定内嵌原稿摘要，提供 `wide`、`square`、`tall` 三套设置，`safe` 是左、上、右、下四边留白占比，文字边距各再加 3%。`clips` 按镜头 ID 设置 `x/y` 偏移（画幅比例）、`zoom` 主体倍率、`textX/textY` 和 `type` 字号倍率。重新编排从同一原稿开始，不在改版之上反复缩放。

云鹤示例分开处理题款、印章、日轮、主笔与地景；其他墨稿默认整组等比容纳，文字单独排。铃体、月亮与水线按纵横比布局，粒子保持设计空间采样，环境按目标画布重绘。同源镜头使用不同取景会拆分素材，最多 12 份。时钟、入出点、转场和音轨不改。

`*-bounds.json` 按两镜各自的完整入出区间检查重叠帧，给出图层、总片帧、本地帧及最紧余量。测量可见字形框、主笔采样线加笔宽估计、铃体和纸签外框、粒子点心；不包含全部笔锋、泛光和装饰，不做语义识别，也不保证任一客户端无遮挡。未测得主体或检测越界时应复看；`--strict` 用退出码 2 表示应修订，原始数据不覆盖。

### 字幕与阅读参考库

`node studio.mjs sources --area 字幕与阅读 --pinned` 列出固定文件、版本、许可提示、适用边界。离线参考库可组合检索 `字幕与阅读 Skill`、`字幕与阅读 SDK`、`禁则`、`读速`、`避让`。不安装外部技能或运行其脚本。

| 关注点 | 参考路径 | 本库的取舍 |
|---|---|---|
| 时间与分页 | Remotion、iArt、音频转字幕技能 | 区分词时间和页面；无声画外题词用作者节拍，不假造识别时刻。 |
| 中文换行 | [中文排版需求](https://www.w3.org/TR/clreq/)、ICU、Linebreak、OpenType.js | 先排除禁断点，再按实际字形和短语边界评估。仅覆盖本地字库支持的简体中文与简单拉丁文字。 |
| 遮挡和读速 | Vidstack、libass、Subtitle Edit、[简体中文定时文本指南](https://partnerhelp.netflixstudios.com/hc/en-us/articles/215986007-Chinese-Simplified-Timed-Text-Style-Guide) | 同句固定位置；按项目需求明确计数与读速预算。参考指南不等于通过该平台认证。 |
| 格式与今后扩展 | SRT、Shaka Player、WhisperX、faster-whisper | 时间码按绝对帧换算；模型接入与素材授权需另行评估。 |

### 多画幅参考库

用 `node studio.mjs sources --area 多画幅编排 --pinned` 查看固定提交、引用文件、许可提示与使用边界。也可 `node studio.mjs preview --sources` 离线筛选，按 `Skill`、`SDK`、`安全区` 或 `AutoFlip` 缩小范围。固定版本是为了复查方法，不是源码或素材授权。新增参考时先在可信主库 `python3 -B tools/pin-sources.py --propose`，逐条复查文件、署名和授权；确认后用 `--accept-new 候选路径 候选SHA256` 只接收新增的参考路径。它重新联网核实全部固定对象，不跟随旧条目的最新分支，不接受改名删除、运行依赖或试装。

| 开发问题 | 先看哪些资料 | 如何取舍 |
|---|---|---|
| 同片不同构图 | Remotion Skills、ShotCraft、Motion Canvas、Rive | 分镜与时钟固定，画幅只改变画面布局。沿用本地 SVG 和混音，不引入另一套运行时。 |
| 适配文字和主体 | W3C SVG、Lottie、Yoga、HyperFrames、Blender | 字形和主体等比容纳，背景延展；区分动作边界和阅读边界。第三方遮挡数据不作为平台承诺。 |
| 复查与后续扩展 | 花叔动效、iArt、AutoFlip、Shotstack、FFmpeg | 先验分镜、边界和实际成片。未来仅在缺少源图层时研究自动跟踪；不将私有素材发往外部服务。 |

### 创作修订与候选

从 `deliver` 生成的内嵌 `@reel` 验收目录开始（不是裸视频或 `screen.html`）。用 `takes list` 对照镜头 ID、素材本地帧以及本片允许的字段。以下示例中镜头和组号须按实际输出替换。若给出 `--ledger`，后续沿用同一份会审；不带会审也可调参。

```sh
node studio.mjs takes list 原版目录 --ledger 会审.json
node studio.mjs takes add 原版目录 --ledger 会审.json --id soft --link g2 --set moon.gain=0.45 --reason "比较风铃尾音"
node studio.mjs takes add 原版目录 --ledger 会审.json --history 第一次.json --id bright --parent soft --set shore.environment.snow=0.24 --reason "增加雪粒参照"
node studio.mjs takes use 原版目录 --ledger 会审.json --history 第二次.json --id bright --reason "送审前先选用"
node studio.mjs takes undo 原版目录 --ledger 会审.json --history 选用后.json --reason "回到上次选择"
node studio.mjs takes check 原版目录 --ledger 会审.json --history 回退后.json
```

每次操作另存 `takes.json`（下一步的 `--history`）与完整 `recipe.json`。`add` 输出新候选但不改变选择，默认从 `base` 分支；`use` 和 `undo` 输出当前选用版本。回退只退选择，不删分支。可用 `check --digest` 校验独立保存的历史文件 SHA-256；记录不是签名。每份历史上限 24 个候选、128 次操作、4 MiB。只接受列出的可调字段，保留时长、机位轨迹、种子和转场；同源复用只拆分被改画面的镜头，超过素材上限会停止。`--link` 和 `--set` 可重复，未定位组须显式指定 `--link g6:148` 并写明依据。这只建立试调参照，不重写审阅者的定位、处置或复核结论。

#### 离线对照与送审

在候选台上选择左右参考版，拖动画面分界线。点击意见或跳帧在相同时间点试听两侧；右侧可试调当前镜头，可切换镜头继续。新建分支前选择要关联的意见，填写编号与修改依据。编辑只在内存中，导出历史才能重新打开；导出右侧配方可以独立渲染。预览是本地母版绘制，不是解码验收。包含署名和原文的文件仅发送给有权接收的审阅者。

```sh
node studio.mjs takes edit 原版目录 --ledger 会审.json --history 第二次.json
node studio.mjs takes render 原版目录 --ledger 会审.json --history 第二次.json --id soft --id bright
node studio.mjs takes send 原版目录 --ledger 会审.json --history 第二次.json --id soft --delivery 新版目录 --pack
```

`render` 不指定编号时用已选候选，原稿不自动替代。一次 1–4 版，共用至多 64 MiB 的相同源帧缓存；按原验收区间和音轨模式编码，返回 `results[].delivery.dir`。所有输出仍逐帧复核。`send` 只在本地生成审片页，不上传；若原会审引用更早的版本，用 `--prior 早期目录` 按时间顺序逐个补齐（最多两个）。`--pack` 会重新深验并生成独立会审包。`submission.json` 及 `takes.json` 在包外，供制作端留存；包内保持原投稿，原素材已换时请重新定位。带上新交件的版本是新目标，不沿用上一版处置。无会审时省略 `--ledger`，使用普通技术对照页。

### 多轮会审与合并

```sh
node studio.mjs screen 原版目录 修订目录 --meeting
node studio.mjs screen 原版目录 修订目录 --rounds rounds.json
node studio.mjs screen 原版目录 修订目录 --rounds rounds.json --pack --require-reviewed
```

`--meeting` 从空白会审开始；`--rounds` 读既有记录。两者和个人模式 `--notes` 互斥。编号和轮次在「填写身份」设置。用「合并文件」一次导入多个独立投稿或会审文件，旧格式 `notes.json` 需按各自作者分开导入。「提交意见」记录当前帧，区域可填 0–1 的四个数；需要在画面上拖框时可先从个人批注页导出。离线页计算摘要需要浏览器支持本地 Web Crypto；也可改用下方命令。没有服务器、自动同步或账号认证。**关闭前导出会审 JSON**，原文件不会被改写。

「会审进度」按目标版本显示分组、待处置、已复核及每人的原始意见。「技术验收」独立显示声画结论。选中成员，填写依据后可以采纳、分别保留或重新讨论。更新个人意见时使用原作者的编号和更高的轮次。已有稿件的意见和处置历史保留在页面下方。不同人对同一处有不同表述，仅提示需要确认，不自动推断赞成或反对。

会审归档另存原始 `rounds.json` 和可复算 `progress.json`。`notes.json` 和 `revision.json` 是对当前有效意见的逐条投影与差异，不是处置后的签收结论。技术包允许带未结事项，`--require-reviewed` 才强制最后一个输入版本无未决分歧，且每组保留意见都已复核。用 `verify-set 解包目录 --deep --digest 总清单摘要` 重新核对。分享前应检查所有登记姓名、历史意见、未采纳分支和源素材是否允许移交。

每位审阅者从自己的 `notes.json` 提交；这份文件里的每条意见都会归到指定编号名下。不要把别人的整份历史当作自己的投稿。编号为小写字母开头的 1–32 位小写字母、数字或连字符，名称可用中文，同一编号保持同名。轮次为 1–9999，编号是自报的本地标识，不是登录身份、签名或访问控制。

```sh
node studio.mjs rounds submit 画面批注.json --reviewer picture --name 画面席 --round 1
node studio.mjs rounds submit 声音批注.json --reviewer sound --name 声音席 --round 1
node studio.mjs rounds merge 画面投稿.json 声音投稿.json
node studio.mjs rounds check 目标验收目录 --ledger 会审.json
node studio.mjs rounds check 目标验收目录 --ledger 会审.json --through 1
node studio.mjs rounds decide 目标验收目录 --ledger 会审.json --group g1 --action keep --by lead --round 2 --reason "两条建议分开跟进"
```

每次写入都返回新的 `file`。同一投稿的摘要相同，重复导入只保留一份。归并的单位是审阅者编号和原批注编号；新一轮完整延续旧历史时，旧记录移入历史，缺项不等于撤销，倒退或分支全部保留。不同人的相同编号互不覆盖。只把同一目标帧、类别和区域的意见放在一起，全帧和局部不混同；文字只规范空白和 Unicode，不推测同义或立场。

「截至 R…」和 `--through N` 只回看截至该轮的累计投稿与处置；历史快照只读。轮次按自报数字排序，不是可信时间戳。导入没有署名的批注时一次只接收一份。

分组以本次 `check` 的目标版本和文件为准，合入新稿后请重新查看编号与成员顺序。`keep` 表示分别保留，`choose --pick 1` 选中该组从 1 开始的成员，`reopen` 重新讨论。旧决定只属于该版本和当时的成员，成员变动不沿用；并行处置需要再次确认。选择不删除其他投稿，不把待复核状态改成已复核。`rounds check 目录 --ledger 会审.json --strict` 只在有意见且各组无未决分歧、保留意见全部已复核时通过，否则返回 2。每份会审最多 48 份投稿、900 条原始记录、300 次处置；如需送入批注交付流程还要满足批注集容量限制。

### 帧级批注和修订记录

```sh
node studio.mjs screen 原版目录 修订版目录
node studio.mjs screen 原版目录 修订版目录 --notes notes.json --pack
node studio.mjs screen 原版目录 修订版目录 --notes notes.json --pack --require-reviewed
```

打开第一条命令生成的 `screen.html`，选版本和帧，点「新建批注」，按需在画面拖框，也可键入百分比。保存后点「导出批注」。**编辑只在当前页面的内存中生效**，不会覆盖离线页或交付包。导入 JSON 时按编号合并，只接受相同记录或同一历史的新后缀；发现分歧整次停止。不要将他人的意见当作自己已复核的记录。

选择意见查看状态和历史；点击版本按钮到对应位置。素材已变或原帧不在目标中时，先人工确认后点「绑定当前帧」。新位置仍待复看。对已定位的批注可在填写理由后依次标记修订、确认复核或退回。同一意见在不同版本的结论互不覆盖。跨版对照会区分完整的同源映射和明确标注的人工对齐。

`--notes` 才会将指定批注加入本地审片页或作品 ZIP。带批注的包在顶层另存 `notes.json` 和 `revision.json`，必须包含历史中提及的全部版本。实际解码差异取自对应帧缩小后的区域（最长 192 × 144 网格）及单帧音频 RMS；同一区域比较原锚点和前一输入版本，不按时长比例补位。亮度和 RMS 差异不能代替主观确认。改变绑定后应重新导出，再用 `screen --notes` 重算。

`--pack` 的技术验收通过不等于所有意见都已处理。`--require-reviewed` 要求最后一个输入版本有批注且全部已复核，未满足时不生成严格交付；旧版仍可保留待处理状态。`verify-set --deep` 会重新检查意见记录、版本范围、真实解码差值和页面，兼容原 v1.9.0 成套交件。共享前另行核实批注隐私与素材许可。

批注附在已生成的 `deliver` 验收目录之外，不改动成片、母版或原始验收记录。下列命令中的目录、帧号和文件名应替换为实际值；每次变更返回新的 `file`，下一步传入该文件，不覆盖旧记录。

```sh
node studio.mjs notes add 长版目录 --frame 120 --id wing --category picture --text "检查翼尖留白" --rect 0.25,0.18,0.24,0.3
node studio.mjs notes check 长版目录 短版目录 --notes 批注.json
node studio.mjs notes mark 短版目录 --notes 批注.json --id wing --state fixed --reason "说明具体修订"
node studio.mjs notes mark 短版目录 --notes 修订后.json --id wing --state verified --reason "填写实际复核依据"
node studio.mjs notes check 短版目录 --notes 复核后.json --strict
```

`--frame` 使用源时间轴绝对帧号，不是导出片段的局部序号。`--rect` 为相对实际画面左上角的 x、y、宽、高，各为 0–1，不计播放器黑边；省略表示整帧。分类为 `picture`、`sound`、`timing`、`transition`、`text` 或 `other`。添加多条时携带已有 `--notes`。每份清单独立记录状态：待处理或待复看 → `fixed` 已修订、待复核 → `verified` 已复核；修订后或复核后均可 `reopened` 退回。每一步都必须写原因。`--strict` 只在所选每个版本均有记录且所有批注已复核时返回 0，否则返回 2，不代替媒体技术验收。

跨版按素材内容摘要和素材本地帧号匹配，双镜转场须两侧同时对应。剪除、部分匹配、重复和替换不会继承通过状态；同素材剪短后仍能找到的记录也必须复看。可用 `notes bind 目标目录 --notes 批注.json --id wing --frame 60 --reason "说明人工定位依据"` 在另一个版本明确选帧，重新定位后回到待复看，不改原锚点。区域坐标只随画幅缩放，不跟踪画面物体。批注历史是人工填写的过程记录，不是自动判定或签名。

### 离线审片与打包

```sh
node studio.mjs screen 长版验收目录 短版验收目录 静音版验收目录
node studio.mjs screen 长版验收目录 短版验收目录 静音版验收目录 --pack
node studio.mjs verify-set 解包后的Melo-Delivery目录 --digest 总清单摘要 --deep
```

`screen` 输入 1–4 个 `deliver` 返回的独立目录。单文件 `screen.html` 内嵌成片与抽帧图，初始静音；点选帧号、波形或提示复看，方向键逐帧。浏览器定位仅供观察；逐帧数据来自解码器。三个抽帧格是母版、成片和 6 倍差异。多版本可按相同素材内容摘要与本地帧号定位，重复或缺失时不猜测。转场中若只对上一侧，会提示部分匹配。画面一致不代表声音一致。受内嵌体积限制，影片、取样图与帧表合计最多 96 MiB；超出时拆段核验。

默认仅核对清单并呈现原报告，允许查看内容不合格的诊断结果（退出码 2）。加 `--pack` 后逐个深验，任一失败都不会生成正式 ZIP。打包需要 Python 3 标准库，不增加运行包依赖。返回 `archive.sha256` 是压缩包的字节摘要，`digest` 是总清单摘要；不能混用。压缩包内 `index.json` 绑定审片页与各目录 `v1/`、`v2/` 等；目录编号为本次输入顺序，不是软件版本号。`verify-set` 读取解包目录而非 ZIP。`--deep` 还会从各版本内容重建页面核对，建议用同版本工具。

审片页和创作交付包都包含用户媒体，交付包还包含完整配方及其登记素材（包括时间轴未用到的素材）。审阅隐私和授权后再自行分享。通用源码包与具体作品交付包分开生成，不会把作品加入源码。技术通过不代表人工听审、版权许可或设备适配通过。

### 多镜头剪辑清单

```sh
node studio.mjs new my-cut --template voyage
node studio.mjs preview work/my-cut/scene.json
node studio.mjs cut examples/voyage.json --frame 156
node studio.mjs cut examples/voyage.json --pack --mix
node studio.mjs movie examples/voyage.json --from 150 --count 12
node studio.mjs movie examples/voyage.json
```

先定位到「铃响」，点「交接前 / 交接中 / 交接后」查看两侧源帧。上下两行只是错开显示，不是无限叠加的视频轨。填写素材、入出点、入场方式和音量后点「应用剪辑」；非法参数不生效。前后移动时保留转场所在的剪辑点；复制镜头后可另选素材，移出时间轴不会删除源文件。支持撤销最近 30 次已应用的编辑，点击「恢复初剪」回到打开时的状态。缩短后封面越界时自动取中间帧，也可以重新指定。

「导出剪辑」下载内嵌数据的 `reel.json`，将它的实际路径传给 `preview` 或 `movie` 即可重建。预览不会覆盖磁盘文件。`sound` 可导出整片或指定帧段；改变各段声音应使用剪辑台，外部 `--audio` 会替换整片混音。`movie --mute` 保留画面、移除整个音轨。

使用 `node studio.mjs probe 影片.mp4 --against examples/voyage.json` 对照实际成片。片段再指定原始 `--from`，主动静音版本加 `--mute`。`joins` 记录首尾、代表帧及镜头交接位置，并另存解码联系图和每个取样点的源帧映射；`sync` 仅核对声轨。画面检查以缩小 RGB 网格的平均绝对误差 8/255 为限，超出预算返回退出码 2。它不证明所有帧逐像素一致，也不能代替观看转场。

完整示例的源区间依次为 `[0,168)`、`[24,138)`、`[16,156)`、`[38,184)`。568 帧素材减去 24、22、18 帧重叠，共 504 帧。五种方式分别为硬切、交叉溶解、横向擦除、圆形揭幕和经黑场。工程是固定帧率的非循环剪辑；循环素材在源区间结束后不自动续播。

`@reel` 的 `sources` 保存素材字典，可用内置数据母版短名（flight、chimes、fjord、halo、nova、letter、mark）、完整的内嵌数据配方或 `{"file":"自己的画稿.json"}`。文件限同目录普通 JSON，不读取脚本和嵌套剪辑。`--pack` 会将所有已登记素材写入独立 `reel.json`，分享前检查素材与授权；不改写原稿。`--mix` 另存立体声 WAV 和逐帧能量表。

每段独立设置 `id`、`label`、`source`、`in` 和 `out`（含入点，不含出点）。入场 `transition` 包含 `type` 和 `frames`：硬切 `cut` 为 0，其他类型 `dissolve`、`iris`、`wipe`、`dip` 至少 2 帧；首镜只能硬切。前后交叠总和必须小于该段长度，至少留一帧独立画面。全片帧数等于各段长度之和减去所有入场重叠。`fade` 数组指定整片的入、出淡化帧数。支持 1–24 个镜头、最多 12 个素材、120 秒，同输出画幅、同帧率、实底；不静默拉伸或补帧。

`audio` 取 `source`（没有声轨时保持静音）、`mute`、`auto`、`ink` 或 `winter`，`gain` 为 0–1。声音按源片时间截取，保留已触发的尾音，在交叠中按采样位置做等功率交叉淡化，硬切有约 4 ms 防爆音短窗。完全静音的剪辑可以显式导出静默 WAV，但视频默认不写空轨。`cut --frame` 同时报告总片和两侧的本地帧号。

### 试听、输出与音画核对

```sh
node studio.mjs new evening --template chimes
node studio.mjs preview work/evening/scene.json
node studio.mjs sound work/evening/scene.json
node studio.mjs movie work/evening/scene.json
node studio.mjs movie work/evening/scene.json --mute
```

点击「有声试听」启动声音，普通播放初始为静音。选择事件会暂停并跳到对应画面；修改起始帧后点「应用并定位」。调节轨道音量后按「播放」继续。浏览器没有音频设备或禁止音频时退回静音，不影响 WAV 下载。**试听开关不是导出开关。** 总音量为零时仍保留静默音轨；`movie --mute` 无音轨，保留铃光的时序。移除声轨会同时去掉依赖铃声事件的光圈；用「恢复原声」撤回。切换预设或编辑声轨后先导出配方，重新渲染时使用新路径。

《月下听铃》以 `bell` 事件作为铃光触发点，声像小于 −0.25 对应左铃，大于 0.25 对应右铃，其余对应中铃。铃响不是用压缩成片的音量反推。其他模板可以按笔画、形变和粒子关键帧配音，原有无声配方直接导出仍然无声。

用 `node studio.mjs probe 成片.mp4 --against work/evening/scene.json` 解码 AAC，比较配方混音和实际音轨。若影片从第 91 帧开始截取，核对时也加 `--from 91`。报告给出起点差、尾部填充、零偏移双声道相关系数和最差逐帧 RMS 差异。音轨格式、长度或时钟不兼容时报错；相似性未达约定（非静音相关系数至少 0.95 且最大 RMS 差小于 0.04）退出码为 2。该检查不自动识别画面、不能代替听审，不用于外部配乐。

### 先做可复现的声轨

```sh
node studio.mjs sound examples/flight.json --preset ink
node studio.mjs sound examples/fjord.json --preset winter --from 20 --count 24
```

`sound` 为带声音的配方导出 48 kHz、16 位双声道 PCM WAV、逐帧 RMS 与事件报告、完整 `sound.json`。使用内置 `@` 母版时还会另存完整 `scene.json`；脚本类配方按原目录读取，不搬运脚本。预设 `auto`、`ink`、`winter` 按当前画面节拍生成一份声音快照，不改输入。改笔序或镜头后按需重新生成。帧切片只裁音频和报告，保留混音中的延音；不会对片段重新归一化。

`sound.master`、各轨 `gain`、各事件 `gain` 取 0–1。轨道需 `id`、`name` 和 `events`。每个事件指定 `at` 起始帧、`len` 长度帧数、`kind`（bell / pluck / pad / wind / brush / spark）、`hz`（40–3000）、`pan`（−1 至 1）、`attack` 和 `release`（时长占比，合计不超过 1）。循环可让尾音跨缝，非循环不得越过片尾。时长不超过 120 秒、8 轨、384 个事件和 300 声部秒。每帧边界由绝对帧号换算，避免逐帧舍入误差。报告中的 RMS 是能量指标，不是响度认证。

### 从变宽笔触到轮廓形变

```sh
node studio.mjs new cloudbird --template flight
node studio.mjs preview work/cloudbird/scene.json
node studio.mjs trace work/cloudbird/scene.json --frame 97
node studio.mjs morph work/cloudbird/scene.json --frame 126 --join
node studio.mjs outline work/cloudbird/scene.json --layer title --join
```

选「原笔迹」「中间态」「目标轮廓」定位；修改起止帧后点「应用节拍」。装饰笔画与文字的时间独立，改动后应复看点睛时刻。`morph` 输出选定时刻的**完整设计线**，即使该帧还没写完；不复制笔压、飞墨、文字或铺色。`outline` 使用完整排版位置生成字形外缘，不是书写笔序。两个命令都返回新 `file`，不会覆盖输入。

默认每笔或每字有一个独立 ID。`--join` 可把它们合为一条名为 `subject` 的复合路径，保留每一次抬笔。将返回的文件路径传给 `node studio.mjs particleize 路径 --stroke subject --points 900`，再用新的配方预览或编码。合并超过 32000 个路径字符时，改用逐笔或逐字导出。`anchors` 始终读取输入文件中的设计线，提取途中姿态须先运行 `morph`。

`@ink` 非循环配方可以设置 `morph`。例如，先为一笔 `id` 为 `wing` 的开放线段指定目标。`start` 不得早于该笔完成，`end` 必须小于总帧数：

```json
{"morph":{"start":60,"end":108,"ease":"smooth","dust":0.45,"targets":[{"id":"wing","d":"M200 160 Q390 90 540 335","align":"auto","width":12}]}}
```

`align: auto` 在编译时决定方向与闭环起点，不在播放时重新配对。`order` 保留作者给定的顺序。按 ID 配笔、按原顺序配子路径，不能跨抬笔、开放线配闭环或隐式拆并轮廓。两端的弧长节点合并采样，保留折角；不承诺任意形状都无自交。`dust` 为 0–1，飞墨只在过渡中出现。背景 `washes` 使用本地路径、色号及透明度，透明底仍保留显式铺色层。

### 动态中文与导演编排

```sh
node studio.mjs route scene still preview movie
node studio.mjs new winter-card --template letter
node studio.mjs timeline work/winter-card/scene.json --frame 104
node studio.mjs preview work/winter-card/scene.json
```

`route` 只读简报并返回计划；`plan` 只校验场景。`@letter` 和 `@ink` 使用内置画面，不需要另写脚本。文字层的四个关键帧是入场起点、全部就位、退场起点和消失帧。非循环作品可在放映室选择「渐入彩色」。保存 JSON 配方可复现；SVG 和 PNG 仅保存一帧。文字按字库转轮廓，缺字时明确报错，字库与许可只随需要文字的离线播放器载入。

### 从笔画得到空间点阵

```sh
node studio.mjs new whale --template nova
node studio.mjs preview work/whale/scene.json
node studio.mjs cloud work/whale/scene.json --frame 100
node studio.mjs movie work/whale/scene.json
node studio.mjs particleize examples/mark.json --stroke m-outer --points 320
```

`particleize` 只读作品的一笔，返回新 `scene.json` 的位置，不调用原绘图模块、不覆盖作品。新母版采用星空色板与循环节奏，不复刻旧画面的构图变换、笔刷或声音。可把返回的 `file` 传入 `preview`、`still`、`frames` 或 `movie`。使用透明 PNG 时设 `transparent: true`；H.264 需要不透明底。

`@particles` 通过三维坐标计算每个点，再透视投影成分层 SVG。`particles.keys` 为开始、到达、离开和归球帧。打开「初始球面」调整半径和纵深；在中途帧调整旋转圈数；修改节拍后点击「应用节拍」并导出配方。改点数或种子后重新生成预览。不是 WebGL 实时物理模拟。具体范围见 [动效技能](skills/melo-motion/SKILL.md)。

也可用 `node studio.mjs cloud examples/seal.json --stroke crown --points 256 --frame 72`。选择一笔，按弧长把采样点映射到三维球面；输出仅为可复现的单帧 `cloud.json`，不是视频。`positions[i]` 与 `anchors` 的同索引目标点对应。画面原点在中心，短边为 1，Y 向上，Z 向观察者。邻接在初始球面固定，禁止跨抬笔段。`edges` 是拓扑，不代表每条边每帧都可见。

编译时用 [KDBush](https://github.com/mourner/kdbush) 查询候选邻居，再按三维距离限制每个点最多三条边。球面布点参考 [Spherical Fibonacci Mapping](https://doi.org/10.1145/2816795.2818131) 的正向点集思想；不依赖上一帧积分。Vibe Motion 的鱼群与克拉尼工程用于方法对照，未分发其素材和实现。

### 按帧取景与局部追光

```sh
node studio.mjs new firefly --template halo
node studio.mjs preview work/firefly/scene.json
node studio.mjs lens work/firefly/scene.json --frame 108
node studio.mjs lens work/firefly/scene.json --scan
node studio.mjs movie work/firefly/scene.json
```

在「镜头与光影」选择 F 84、108 或 143，改变取景位置、倍率或旋角，按「应用机位」。用「在画面上选焦点」后单击画面，按当前机位和焦深反算位置，也可直接填 X/Y/Z。Esc 退出选点。点击光影对照按钮只关掉本次新增的追光、离焦，不关闭原粒子自发光。**导出按当时画面状态保存**，需要光效请先恢复，再将下载的新配方路径传给 `movie`。原作不会自动改写。

`lens.format` 可选 `native`、`landscape`、`portrait`、`square`，保留原始设计坐标，以短边为单位重新取景。方形用原短边；横竖互换长短边，不能把正方形原稿变成长方形。外部文字图层需单独排版，只接受原画幅。`lens.light` 的 `glow` 和 `aperture` 均为 0–1，`spread` 为短边的 0.04–0.5。离焦按点与焦平面的距离绘制柔斑，是矢量近似，不是光学景深或全屏 HDR Bloom。

`--scan` 按帧检查粒子中心和焦点，报告最小余量与最紧帧、焦点最大步长和循环接缝。负余量表示有点出框，不代表画面一定有误；该检查不包括光晕、星芒和文本。改画幅后重新运行，不要拿横屏检查代替竖屏。

也可以给 192 帧的 `nova` 副本在顶层合并以下字段：

```json
{"lens": {"ease":"smooth", "keys":[
  {"frame":0,   "pan":[0,0],       "zoom":1,    "roll":0, "focus":[0,0,0.25], "bend":0.25},
  {"frame":96,  "pan":[0.04,0.04], "zoom":1.08, "roll":2, "focus":[0.2,0,0]},
  {"frame":192, "pan":[0,0],       "zoom":1,    "roll":0, "focus":[0,0,0.25]}
]}}
```

`pan` 和 `focus` 使用粒子空间的短边单位，`roll` 为逆时针角度，`bend` 是前往下一站时相对弦长的有符号弧高。平移按弧长重新采样，缩放按比例插值；`smooth` 在站点减速，`linear` 适用于分段等弧长检查。焦点与取景中心独立。循环首尾姿态相同，最后一键是未输出的 `frames`；非循环最后一键是 `frames-1`。镜头不改写 `cloud` 的三维坐标，也不移动屏幕上的文字。

### 自然环境与可循环湖景

```sh
node studio.mjs new harbour --template fjord
node studio.mjs preview work/harbour/scene.json
node studio.mjs field work/harbour/scene.json --scan
node studio.mjs lens work/harbour/scene.json --scan
node studio.mjs movie work/harbour/scene.json
```

放映室的「极光初雪」「静湖薄雾」「逆风飞雪」会替换环境参数，不修改点位、镜头和色板。「关闭环境」切回星网背景，再次开启可恢复之前的调节；「重置环境」回到当前示例的初始值。选择横竖画幅后，**先导出配方，再用下载的文件路径替换上面命令中的 `work/harbour/scene.json`**；放映室不会自动改写原文件。

在任意实底 `@particles` 配方顶层合并以下字段即可启用。`wind` 为 −1 至 1 的有符号横向漂移，负值向左；其他四项为 0–1 的极光、雾、雪量和水波。关闭某一层不改变其他层的随机序列。`water: 0` 停止水纹扰动，倒影仍会跟随主体；`wind: 0` 不停止落雪。要回到原背景，移除整个 `environment`。透明母版请勿添加此字段。

```json
{"environment":{"wind":0.39,"aurora":0.91,"mist":0.33,"snow":0.38,"water":0.67}}
```

自然场景是分层矢量插画，近岸、湖面、远山和雪幕以固定帧求值，不是物理流体或大气模拟。相机作用于主体与远近层的视差；雪花在成片画幅内运动。`lens --scan` 不对环境做防裁切保证，换画幅后还应检查岸线、月亮、船影和首尾接缝。

### 检查周期噪声和风场

```sh
node studio.mjs field examples/halo.json --frame 36
node studio.mjs field examples/halo.json --scan
```

只读取配方的种子和时间轴生成 8 × 6 诊断网格，不执行绘图模块。`noise` 是多频标量，`windX`、`windY` 是其偏导构成的旋转场，均为无量纲；X 向右，Y 向上。空间和时间都按单位周期平铺，帧号可乱序访问。`closed` 比较虚拟终点与第零帧，`seamStep` 比较最后实际帧与首帧。该检查不代表旧作已启用自然环境，也不能代替成片验收。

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
| 已授权的本地音轨 | `movie` 或 `encode` 加 `--audio "配乐.wav" --credit "作者、来源和许可依据"`。外部 WAV **替换**合成声轨，从文件起点按输出时长裁切或补静音；署名可选，仅写入本地 render.json，无法自动确认授权。 |
| 粒子系统需要路径坐标 | `node studio.mjs anchors examples/seal.json --stroke crown --points 24`。按 `subpaths` 分段读取 `positions`，不要把抬笔处连起来。 |

当前 MP4 使用 H.264 / yuv420p，要求宽高均为偶数、画面完全不透明。需要透明母版和视频时，保留 PNG 序列，另做一份实底合成再编码。

## 技能索引

Skill 说明如何做创作判断，CLI 负责可重复的计算。可以直接阅读对应的 `SKILL.md`，也可以用 `node studio.mjs list` 查看目录，或用 `node studio.mjs skill melo-motion` 查看某项说明。

例如，把下面的需求交给能读取项目技能的助手，先用矢量绘图和时间设计确定笔序，再决定是否导出视频：

> 参照《折光 M》的做法，把我提供的标志路径做成 4 秒的手绘动画。外轮廓先落笔，内部线条稍后跟上，结尾留出半秒静止。先给我看分镜九宫格和收笔后的 SVG，暂时不用做 MP4。

| Skill | 解决的问题 | 相关命令 |
| --- | --- | --- |
| [melo-director](skills/melo-director/SKILL.md) | 已有素材要交付哪些产物、共用哪些步骤？ | `route`、`sources` |
| [melo-storyboard](skills/melo-storyboard/SKILL.md) | 每个镜头取哪段素材，如何裁切和交接？ | `new`、`plan`、`cut`、`preview` |
| [melo-vector](skills/melo-vector/SKILL.md) | 如何控制笔锋、提取字形与保留可编辑图层？ | `still`、`outline`、`morph` |
| [melo-motion](skills/melo-motion/SKILL.md) | 如何安排笔序、运镜、风场与循环？ | `trace`、`anchors`、`cloud`、`lens`、`field`、`preview` |
| [melo-video](skills/melo-video/SKILL.md) | 如何配音、混音或静音，并交付视频与独立声轨？ | `sound`、`frames`、`movie`、`encode`、`probe` |
| [melo-review](skills/melo-review/SKILL.md) | 如何核对实际成片、迁移批注、归并意见并复查新候选？ | `probe`、`sheet`、`diff`、`blink`、`deliver`、`verify`、`screen`、`notes`、`rounds`、`takes`、`verify-set` |

### 可选：在 WorkBuddy 项目中使用

仅使用 CLI 不需要部署。若希望在当前项目中使用这些技能，运行 `node studio.mjs deploy`。它将技能说明写入项目的 `.workbuddy/skills/`，并用 `.workbuddy/melo-skills.lock.json` 记录文件摘要，不做全局安装。

复用到其他项目时，把**完整套件**放在目标项目的 `.workbuddy/creative-skills/` 下，在套件目录安装依赖并运行 `deploy`。升级前先比较本地改动，用 `node studio.mjs deploy --update --dry-run` 预检，再按需运行 `node studio.mjs deploy --update`，最后执行 `node studio.mjs deploy --verify` 核验入口与资源指纹；与上次记录不符的私改不会直接被覆盖。只复制技能说明不能替代渲染工具。

## 仓库结构与验证

| 位置 | 用途 |
| --- | --- |
| [studio.mjs](studio.mjs) · [catalog.json](catalog.json) | 命令入口、技能登记、示例提示与技术来源 |
| [skills/](skills/) · [examples/](examples/) | 专业技能说明与可复用场景 |
| [lib/scene.mjs](lib/scene.mjs) · [lib/ink.mjs](lib/ink.mjs) | 场景校验、固定帧绘制、路径弧长采样 |
| [lib/brush.mjs](lib/brush.mjs) · [lib/morph.mjs](lib/morph.mjs) · [lib/morph-panel.mjs](lib/morph-panel.mjs) | 笔压与速度响应、弧长点序对齐、形变和定格 |
| [lib/preview.mjs](lib/preview.mjs) · [lib/sketch.mjs](lib/sketch.mjs) | 离线放映室与手绘板 |
| [lib/field.mjs](lib/field.mjs) · [lib/weather.mjs](lib/weather.mjs) · [lib/weather-panel.mjs](lib/weather-panel.mjs) | 周期场、分层环境、室内外光点和天气预设 |
| [lib/lens.mjs](lib/lens.mjs) · [lib/lens-panel.mjs](lib/lens-panel.mjs) | 按弧长取景、焦点投影、画幅检查和机位编辑 |
| [lib/particles.mjs](lib/particles.mjs) · [lib/particle-panel.mjs](lib/particle-panel.mjs) | 空间点集、近邻编译、逐帧求值和离线控制面板 |
| [lib/cut.mjs](lib/cut.mjs) · [lib/reel.mjs](lib/reel.mjs) · [lib/composite.mjs](lib/composite.mjs) | 剪辑清单、素材解析、转场与混音 |
| [lib/inspector.mjs](lib/inspector.mjs) · [lib/delivery.mjs](lib/delivery.mjs) | 流式逐帧检查、文件关系、交付目录与重建核验 |
| [lib/annotations.mjs](lib/annotations.mjs) · [lib/notes.mjs](lib/notes.mjs) · [lib/evidence-view.mjs](lib/evidence-view.mjs) | 批注与源帧对应、独立命令及版本历史 |
| [lib/captions.mjs](lib/captions.mjs) · [lib/caption-cli.mjs](lib/caption-cli.mjs) | 词句时钟、中文断行、整句避让和旁挂导出 |
| [lib/caption-panel.mjs](lib/caption-panel.mjs) · [examples/captions.json](examples/captions.json) | 三联字幕编辑与可复现样例 |
| [lib/aspects.mjs](lib/aspects.mjs) · [lib/adapt.mjs](lib/adapt.mjs) | 画幅布局、逐镜头检查及三版时钟约束 |
| [lib/aspect-panel.mjs](lib/aspect-panel.mjs) · [lib/aspect-render.mjs](lib/aspect-render.mjs) | 离线联看、独立调节、三版编码与归档 |
| [lib/takes.mjs](lib/takes.mjs) · [lib/take-cli.mjs](lib/take-cli.mjs) | 局部调参、共享素材拆分、候选与回退 |
| [lib/take-panel.mjs](lib/take-panel.mjs) · [lib/resubmit.mjs](lib/resubmit.mjs) | 同帧试听对照、复用源帧和再送审 |
| [lib/rounds.mjs](lib/rounds.mjs) · [lib/round-cli.mjs](lib/round-cli.mjs) | 投稿摘要、轮次、分歧与处置历史 |
| [lib/round-panel.mjs](lib/round-panel.mjs) · [lib/panel-review.mjs](lib/panel-review.mjs) | 多人离线会审、分组进度与归档重算 |
| [lib/annotation-panel.mjs](lib/annotation-panel.mjs) · [lib/revision.mjs](lib/revision.mjs) | 区域框选、历史复看、真实解码修订差异 |
| [lib/screening.mjs](lib/screening.mjs) · [lib/suite.mjs](lib/suite.mjs) · [tools/pack_delivery.py](tools/pack_delivery.py) | 离线审片、版本对照与白名单作品交付包 |
| [lib/cut-panel.mjs](lib/cut-panel.mjs) · [lib/cut-check.mjs](lib/cut-check.mjs) | 离线编排与解码交接帧检查 |
| [lib/sound.mjs](lib/sound.mjs) · [lib/sound-panel.mjs](lib/sound-panel.mjs) · [lib/audio-check.mjs](lib/audio-check.mjs) | 立体声合成、离线试听、帧级混音与实际解码检查 |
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
| 已发布 · [v1.3.0](https://github.com/05T1925/Melo-Studio/tree/v1.3.0) | 空间粒子、静态近邻、可寻址聚散、笔画转场景、离线调参与原创示例《星潮鲸歌》。 |
| 已发布 · [v1.4.0](https://github.com/05T1925/Melo-Studio/tree/v1.4.0) | 弧长运镜、焦点交接、局部追光、离焦柔化、多画幅与全片取景检查。 |
| 已发布 · [v1.5.0](https://github.com/05T1925/Melo-Studio/tree/v1.5.0) | 周期噪声、旋转风场、极光与雪幕、湖面倒影、环境预设及原创作品《极光归帆》。 |
| 已发布 · [v1.6.0](https://github.com/05T1925/Melo-Studio/tree/v1.6.0) | 手绘压感与速度笔锋、同拓扑形变、文字与姿态转轮廓、原创示例《云起成鹤》。 |
| 已发布 · [v1.7.0](https://github.com/05T1925/Melo-Studio/tree/v1.7.0) | 程序合成、分轨试听、起落包络、片段混音、静音导出、解码核对及原创示例《月下听铃》。 |
| 已发布 · [v1.8.0](https://github.com/05T1925/Melo-Studio/tree/v1.8.0) | 多镜头剪辑、裁切重排、五种交接、跨镜混音和成片交接帧比对，原创剪辑《一纸入夜》。 |
| 已发布 · [v1.9.0](https://github.com/05T1925/Melo-Studio/tree/v1.9.0) | 跨媒介逐帧核对、原始交件关联、离线审片与同源帧对照，交付集移机深验。 |
| 已发布 · [v1.10.0](https://github.com/05T1925/Melo-Studio/tree/v1.10.0) | 帧级批注、区域标记、跨剪辑迁移、人工重新定位、逐版复核和修订差异重建。 |
| 已发布 · [v1.11.0](https://github.com/05T1925/Melo-Studio/tree/v1.11.0) | 多人独立投稿、多轮合并、冲突保留与处置、分组进度及交付复核。 |
| 已发布 · [v1.12.0](https://github.com/05T1925/Melo-Studio/tree/v1.12.0) | 从会审源帧试调独立候选，离线同帧对比、选用回退、批量渲染和重新送审。 |
| 已发布 · [v1.13.0](https://github.com/05T1925/Melo-Studio/tree/v1.13.0) | 三画幅分镜重排、文字与动作边界、同帧编辑、批量成片与技术复核；新增可查的多画幅方法索引。 |
| 已发布 · [v1.14.0](https://github.com/05T1925/Melo-Studio/tree/v1.14.0) | 三画幅字幕编辑、词句节拍、字形测量与整句避让、阅读检查及旁挂输出。 |
| 下一阶段 · v1.15 | 先复检 v1.14，再推进外部字幕导入与时间校准：SRT、WebVTT 往返，保留原始毫秒，检查切点、偏移与校对记录。 |

长期的分工是：**创作方法写进技能，通用算法放进工具，风格保存为配方，项目特有的交互和素材留在原项目。**
