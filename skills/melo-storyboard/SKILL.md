---
name: melo-storyboard
description: 用于原创插画分镜、动画创意、镜头规划和短片节拍表。把创作目标拆成可交接的镜头、关键姿态、构图和交付规格；单纯修图、改色或性能排查不触发。
agent_created: true
---

# 分镜先行

跨媒介委托先看 `melo-director` 的 `route`，只为实际需要的作品做分镜。`node studio.mjs route idea storyboard` 仅做策划；`node studio.mjs route scene still preview movie` 从已有母版倒推三种交付。`plan` 是数据校验，不是这个入口。动态文字以每一行最后一字入场完毕到首字退场之间的帧数为阅读时间，用 `timeline` 检查。

1. 用一句话定义观看后想留下的印象。区分表达对象、情绪和发布位置；只在缺失会改变结果的关键约束时提问。记录画幅、总秒数、帧率、是否循环、是否透明、是否带声音和素材来源。没有授权，不外发素材或上传作品。
2. 先给 3–5 个关键姿态，每格写 `帧区间 [in,out) / 画面焦点 / 运动方向 / 视觉落点 / 声音或留白 / 交接条件`。进场、变化、余韵不必等长。每个镜头只留一个主动作，给文字足够阅读时间；循环片尾要衔接片头而不是插入重复末帧。
3. 在套件根执行 `node studio.mjs plan examples/winter.json` 查看样例。新项目执行 `node studio.mjs new 作品短名`，使用生成的 `work/作品短名/scene.json` 和 `art.mjs`，不要改示例和旧产物。用帧数标镜头边界，从 0 贯穿整条片子，不能留洞、倒序、重叠或越界。`plan` 仅检查分镜规格，不执行绘图模块。
4. 确定一个主视图和一个极端画幅，分别验证主体裁切、文字安全区与层次。把空间和构图交给 melo-vector，把时间和镜头推进交给 melo-motion。明确要求生成成片时再调用 melo-video 和 melo-review，不把草案当成交付。

套件根为调用命令时 `studio.mjs` 所在目录；在宿主项目通常是 `.workbuddy/creative-skills/`。仅使用项目本地工具。若只迁移了技能说明没有运行时，先使用本地源包恢复，不能自动全局安装。
