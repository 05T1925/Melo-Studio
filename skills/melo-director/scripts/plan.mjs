// Plan only. Never import a project, a drawing module or a host adapter.
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const json = path => JSON.parse(readFileSync(path, 'utf8'));
export const routes = json(new URL('../references/routes.json', import.meta.url));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const unique = values => [...new Set(values)];
function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

export function plan(brief, graph = routes) {
  requireThat(brief && typeof brief === 'object' && !Array.isArray(brief), '需要一份创作简报对象');
  const fields = ['source', 'targets', 'title', 'fps', 'loop', 'transparent', 'audio'];
  for (const key of Object.keys(brief)) requireThat(fields.includes(key), `未知简报字段：${key}`);
  const {source, targets, title, fps, loop, transparent, audio} = brief;
  requireThat(nonempty(source) && Object.hasOwn(graph.sources, source), '未知素材来源，先查看 list');
  const input = graph.sources[source];
  requireThat(Array.isArray(targets) && targets.length && targets.every(nonempty), '至少选择一个交付目标');
  requireThat(unique(targets).length === targets.length, '交付目标重复');
  for (const key of targets) {
    requireThat(Object.hasOwn(graph.targets, key) && input.targets.includes(key), `没有从 ${source} 到 ${key} 的路线`);
  }
  if (title !== undefined) requireThat(nonempty(title), '标题不能为空');
  for (const key of ['loop', 'transparent', 'audio']) {
    requireThat(brief[key] === undefined || typeof brief[key] === 'boolean', `${key} 应为布尔值`);
  }
  if (fps !== undefined) requireThat(Number.isInteger(fps) && fps >= 1 && fps <= 60, 'fps 应为 1–60 的整数');
  const film = targets.includes('movie');
  requireThat(!(transparent && film), 'H.264 不能保留透明度。改交 frames，或另建经确认的实底版本。');
  requireThat(!transparent || targets.some(t => ['still','preview','frames','storyboard'].includes(t)), '该目标不能声明透明交付');
  requireThat(!audio || (film && source !== 'host') || targets.includes('storyboard') || source === 'movie', '该路线不支持附加音轨');

  // Only follow producers requested by the chosen input. A shared dependency appears once.
  const stages = new Map(), visiting = new Set();
  function visit(ref) {
    const id = ref === '$input' || !ref.startsWith('$') ? ref : input.bind[ref];
    if (id === '$input' || stages.has(id)) return id;
    requireThat(nonempty(id) && Object.hasOwn(graph.stages, id), `未解析的交接：${source} / ${ref}`);
    requireThat(!visiting.has(id), `循环依赖：${[...visiting, id].join(' -> ')}`);
    visiting.add(id);
    const stage = graph.stages[id];
    requireThat(Array.isArray(stage.needs) && stage.needs.length && stage.needs.every(nonempty), `缺少上游：${id}`);
    const needs = stage.needs.map(visit);
    visiting.delete(id);
    stages.set(id, {id, ...stage, needs});
    return id;
  }
  const deliverables = Object.keys(graph.targets).filter(key => targets.includes(key)).map(key => {
    const {label, end} = graph.targets[key];
    const last = visit(end);
    requireThat(last !== '$input' && (key === 'storyboard' || stages.get(last).skill === 'melo-review'), `交付目标缺少验收步骤：${key}`);
    return {target:key, label, last};
  });
  const steps = [...stages.values()];
  const beforeStart = ['确认素材可用范围、交付规格和目标端；不自动上传、发布或改写输入。'];
  if (stages.has('spec')) beforeStart.push('以实际场景为准核对计划；执行绘图前确认本地模块可信。');
  if (source === 'sequence' && fps === undefined) beforeStart.push('缺少原始 fps，确认前不得编码。');
  if (steps.some(s => s.external)) beforeStart.push('未核验宿主适配器与时间轴；仅允许在宿主完成预检后录制。');
  if (stages.has('anchors')) beforeStart.push('确认配方含描边数据，选定笔画与采样点数。');
  if (film) beforeStart.push(audio ? '确认本地 WAV 来源授权、长度与起点。' : '默认无声，检查实际输出没有音轨。');
  if (loop) beforeStart.push('复核末帧至首帧与相邻帧的变化量，避免重复插入首帧。');
  if (transparent) beforeStart.push('检查实际像素的 alpha，不能只检查配置开关。');
  return {mode:'plan-only', brief:{...brief, targets:deliverables.map(d => d.target)}, beforeStart,
    skills:unique(steps.map(s => s.skill)), deliverables, steps};
}

// The offline editor uses the same pure planner, never the CLI or a file reader.
export function browserPlanner(){
  return `(()=>{const nonempty=${nonempty},unique=${unique};${requireThat};return (${plan});})()`;
}

// Read the selected kit as data, not as executable code. No dependency installation is needed.
export function check(root, graph = routes) {
  const dir = realpathSync(root);
  const read = name => {
    const path = join(dir, name);
    requireThat(realpathSync(path) === path, `拒绝链接：${name}`);
    return readFileSync(path, 'utf8');
  };
  const catalog = JSON.parse(read('catalog.json'));
  const version = JSON.parse(read('package.json')).version;
  const ids = new Set();
  for (const {id} of catalog.skills) {
    requireThat(/^melo-[a-z0-9-]+$/.test(id) && !ids.has(id), `重复或无效技能：${id}`);
    requireThat(read(`skills/${id}/SKILL.md`).startsWith(`---\nname: ${id}\ndescription: `), `技能名不符：${id}`);
    ids.add(id);
  }
  const reached = new Set(), usedTargets = new Set();
  let pairs = 0;
  for (const [source, input] of Object.entries(graph.sources)) {
    requireThat(nonempty(input.label) && Array.isArray(input.targets) && input.targets.length, `来源不完整：${source}`);
    plan({source, targets:input.targets}, graph);
    for (const target of input.targets) {
      const route = plan({source, targets:[target]}, graph);
      requireThat(nonempty(route.deliverables[0].label), `目标缺少名称：${target}`);
      usedTargets.add(target);
      for (const stage of route.steps) reached.add(stage.id);
      pairs++;
    }
  }
  for (const target of Object.keys(graph.targets)) requireThat(usedTargets.has(target), `不可达目标：${target}`);
  for (const [id, stage] of Object.entries(graph.stages)) {
    requireThat(reached.has(id), `不可达步骤：${id}`);
    requireThat(ids.has(stage.skill), `套件未登记：${stage.skill}`);
    requireThat(nonempty(stage.output) && nonempty(stage.gate), `产物或验收条件缺失：${id}`);
    requireThat(Array.isArray(stage.ops) && stage.ops.every(op => /^[a-z]+$/.test(op)), `动作格式不合法：${id}`);
    requireThat(!stage.external || !stage.ops.length, `宿主步骤不能绑定套件动作：${id}`);
  }
  return {scope:'graph-and-skill-references', version, sources:Object.keys(graph.sources).length,
    targets:usedTargets.size, pairs, stages:reached.size, skills:unique(Object.values(graph.stages).map(s => s.skill))};
}

export function cli(args) {
  const {positionals, values} = parseArgs({args, allowPositionals:true, options:{
    fps:{type:'string'}, loop:{type:'boolean'}, transparent:{type:'boolean'}, audio:{type:'boolean'}
  }});
  const [op = 'list', ...rest] = positionals;
  if (['list','check','brief','demo'].includes(op)) {
    requireThat(!Object.keys(values).length, '快捷选项仅用于 来源 目标 模式');
    if (op === 'demo') {
      requireThat(!rest.length, 'demo 不接收参数');
      return plan(json(new URL('../assets/brief.json', import.meta.url)));
    }
    if (op === 'brief') {
      requireThat(rest.length === 1, '用法：brief 简报.json');
      return plan(json(rest[0]));
    }
    requireThat(rest.length <= 1, '参数过多');
    if (op === 'check') return check(rest[0] ?? process.cwd());
    const rows = Object.entries(routes.sources).flatMap(([source, input]) => input.targets.map(target => {
      const {skills} = plan({source, targets:[target]});
      return {source, target, label:`${input.label} → ${routes.targets[target].label}`, skills};
    }));
    return rows.filter(row => JSON.stringify(Object.values(row)).toLowerCase().includes((rest[0] ?? '').toLowerCase()));
  }
  if (values.fps !== undefined) {
    requireThat(/^\d+$/.test(values.fps), 'fps 应为正整数');
    values.fps = Number(values.fps);
  }
  return plan({source:op, targets:rest, ...values});
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(cli(process.argv.slice(2)), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
