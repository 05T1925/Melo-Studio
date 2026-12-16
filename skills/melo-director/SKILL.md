---
name: melo-director
description: 用于 Melo Studio 跨绘图、动画、视频、审片的创作编排，或规划同一母版的多种交付。根据现有素材和目标选择最短工作流，标明技能交接、宿主边界和验收条件。单项修图、单纯性能诊断及直接发布不走此入口。
agent_created: true
---

# Melo Director · 从交付物倒推工作

**先定做到哪里为止。** 只安排需要的技能，不替专业技能做创作判断。把一项委托翻译成一份简报和一张待办图，而非固定的五步流水线。本入口只读、只输出计划，不执行图中的动作。套件根运行 `node studio.mjs route scene still preview movie`；查看 `route list`、`route demo` 或 `route check`。`plan` 仍只校验场景。

## 字幕交接（v1.14）

先分清作者题词、有声对白、外置字幕与烧录影片。没有词级时间戳时，使用整句或请作者标记，不声称完成听写。查 `sources --area 字幕与阅读 --pinned`。先核对母版和画幅计划，再安排 `caption edit` 与 `caption plan --strict`；制作方按确认过的轨道输出，审片方分别复核实片和旁挂文件。配乐、字体与字幕原文授权独立。

## 多画幅编排（v1.13）

优先 `sources --area 多画幅编排 --pinned` 了解分层适配、标题测量和输出契约。项目可直接复用的是本地绘图、剪辑、混音、验收与 `aspect` 命令；外部 Skill、SDK 与预设只作参考。对已有分层剪辑，先安排 `melo-motion` 按镜头和目标比例处理取景，再由 `melo-video` 逐版输出、`melo-review` 回看最紧帧。只有成片、缺少图层时，不能声称已完成同等重排。

## 创作候选（v1.12）

从已验收的内嵌剪辑和原会审出发，先 `takes list` 核对素材和待办，再安排创作方在 `takes edit` 试调，明确变化与保留项。未定位意见只能由创作方指定试调参照，不自动迁移或代为签收。导出历史后由视频环节 `takes render` 输出实际候选，审片环节 `takes send` 送回原意见上下文。选用只是记录选择，不覆盖母版。

## 多轮会审（v1.11）

多份独立意见需要汇总时，安排 `melo-review` 核对目标版本、审阅编号和轮次，保留原始投稿。普通技术包和强制签收分开规划。不同人提出的相似意见可归组但不能误当作同一人的覆盖稿；有分歧需保留并由明确的处置人说明取舍，不能用自动测试代替签收。

## 审片修订（v1.10）

遇到多版意见时只规划原始版本、目标版本、对应验收目录和批注文件。交给 `melo-review` 执行定位、独立重算及状态记录，不自动承诺某帧已获认可。旧意见缺少对应帧时回到创作方确认。技术包可带待复核意见，正式签收需另外确认；要求强制约束时使用最后目标版的 `--require-reviewed`。

## 跨媒介验收交接（v1.9）

已有配方和成片需要移交时，另交给 `melo-review` 关联现有文件；只有明确制作时才安排 `movie`。常规 `route` 仍然是只读计划，不替客户选用路径，也不意味着文件、声画或授权已经通过验收。保留实际目录的清单摘要；多个版本可用 `screen` 对照，`--pack` 仅对本地深验通过的交件生成压缩包。不上传成片。

## 先查可复用能力

在套件根执行 `node studio.mjs sources 粒子`、`node studio.mjs sources org:vibe-motion`、`node studio.mjs sources --skill review` 或 `node studio.mjs sources --mode method`，也可在离线放映室打开「参考库」。`catalog.json` 记录复用决策；[上游指纹](references/upstreams.json) 只存选中路径的提交与文件对象，不含上游实现。优先用已接入能力；候选先独立试验，只借鉴方法的条目不能当作已获源码和媒体分发授权。按输入、产出、必要依赖、许可和验收安排交接，不运行上游安装脚本。

维护者需要复查时才在可信主库显式运行 `python3 -B tools/pin-sources.py`，使用已授权的 gh 联网核对公开文件元数据；`--propose` 只另存候选锁。先读变化、许可、署名和兼容性，再决定是否更新。常规运行、预览与验收不联网。

## 识别委托

1. 提取已有输入、最终交付、授权范围和不可改变的要求。区别“画一张插画”“让它动起来”“要透明帧”“要视频”和“只审片”。只问会改变路线或使交付不可逆的问题。不为已有成片推断重制需求。
2. 选一个 `source`：构想 `idea`、已有场景或笔迹配方 `scene`、连号 PNG `sequence`、宿主时间轴 `host`、现有视频 `movie`。多份无关素材分开规划，不把位图假设为分层 SVG。输入不在支持范围时说明差距，不代用近似路线。
3. 选非空 `targets`，按需补 `title`、`fps`、`loop`、`transparent`、`audio`。布尔值不是文件路径或授权。`fps` 是预期值，不改变场景；画幅、帧段、路径和种子仍以实际 `scene.json` 为准。成片默认无声。透明母版与实底 MP4 分开出计划，实底颜色由创作者确认。

## 生成和使用计划

在本技能目录运行以下命令。若从套件根调用，给脚本加上 `skills/melo-director/` 前缀，或使用 `node studio.mjs route` 代替 `node scripts/plan.mjs`。脚本只使用 Node 内置模块，不自动读取其他工作区。

```sh
node scripts/plan.mjs list
node scripts/plan.mjs list 粒子
node scripts/plan.mjs idea storyboard
node scripts/plan.mjs scene still preview movie
node scripts/plan.mjs scene frames --transparent --loop
node scripts/plan.mjs host movie
node scripts/plan.mjs movie review
node scripts/plan.mjs brief assets/brief.json
```

- 用 `demo` 重放[简报示例](assets/brief.json)。用 `check` 加套件根目录核对路线与技能源；省略目录时检查当前工作目录。另在可信套件根运行 `node studio.mjs check` 验证实际渲染环境。二者都不等于作品通过验收。
- 先处理 `beforeStart`，再按 `steps` 读取对应技能。`skills` 是去重索引，不是执行顺序。`needs` 指上游步骤或原始输入 `$input`；`ops` 是套件动作提示，不是 shell 指令，空数组表示人工或宿主交接。只认可真实 `output` 和通过 `gate` 的证据。`external` 为真时回到使用方项目，没有适配器就停。
- 只做规划时交付目标、依赖、检查点和未确认项后停止。明确要求制作时，按项目授权另行执行专业操作；保留输入和旧输出。被阻塞的分支不得标记为完成。修订上游后重新检查所有依赖者。
- 不调用任意自定义命令，不自动安装、联网、上传、提交、更新基线或发布。完整交付时区分源母版、预览、成片、实测证据与未验项。

维护路线时改[交接图](references/routes.json)，不要另写一套关键词分发。套件根用 `node studio.mjs deploy --update --dry-run` 对照逐文件摘要，明确需要后再更新；`node studio.mjs deploy --verify` 校验部署副本与锁。复用带文字的冬日片头时，先按 `route scene still preview movie` 编排，随后由创作者决定是否实际制作。
