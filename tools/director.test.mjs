import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {plan, check, routes} from '../skills/melo-director/scripts/plan.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const skill = join(root, 'skills/melo-director');
const cli = (...args) => spawnSync(process.execPath, [join(skill,'scripts/plan.mjs'),...args], {cwd:root, encoding:'utf8'});
const ops = result => result.steps.flatMap(step => step.ops);
const route = (source, ...targets) => plan({source, targets});

test('角色来自实际套件，路线动作在本地命令帮助中可查', () => {
  const report = check(root);
  assert.equal(report.pairs, 13);
  const help = spawnSync(process.execPath,[join(root,'studio.mjs'),'help'],{encoding:'utf8'});
  assert.equal(help.status, 0, help.stderr);
  for (const op of new Set(Object.values(routes.stages).flatMap(stage => stage.ops))) {
    assert.match(help.stdout, new RegExp(`(?:^  |\\| )${op}(?: |$)`, 'm'));
  }
});

test('全部合法目标子集：前置可用、无重复、顺序无关、交付可追溯', () => {
  for (const [source, input] of Object.entries(routes.sources)) {
    for (let mask=1; mask < 2**input.targets.length; mask++) {
      const targets = input.targets.filter((_, i) => mask & (1 << i));
      const result = route(source, ...targets);
      assert.deepEqual(result, route(source, ...targets.reverse()));
      const ready = new Set(['$input']);
      for (const step of result.steps) {
        assert.ok(step.needs.every(id => ready.has(id)));
        assert.ok(!ready.has(step.id));
        ready.add(step.id);
      }
      for (const item of result.deliverables) assert.ok(ready.has(item.last));
    }
  }
});

test('只要分镜不建作品；静态委托不引入动效或视频', () => {
  assert.deepEqual(ops(route('idea','storyboard')), []);
  assert.deepEqual(route('idea','storyboard').skills, ['melo-storyboard']);
  assert.deepEqual(ops(route('idea','still')), ['new','plan','still']);
  assert.deepEqual(ops(route('scene','still')), ['plan','still']);
});

test('样例与文件模式一致；多交付共用母版和节拍，保留不同验收', () => {
  const brief = join(skill,'assets/brief.json');
  const demo = cli('demo');
  assert.equal(demo.status,0,demo.stderr);
  assert.equal(demo.stdout,cli('brief',brief).stdout);
  const result = JSON.parse(demo.stdout);
  assert.equal(result.mode,'plan-only');
  assert.deepEqual(ops(result),['plan','still','board','preview','movie','probe','sheet']);
  assert.deepEqual(result.deliverables.map(d => d.last), ['proof-still','proof-preview','proof-film']);
  assert.equal(result.brief.fps,JSON.parse(readFileSync(join(root,'examples/seal.json'))).fps);
});

test('已有序列直接编码，缺失原帧率提示阻断，审片不重制', () => {
  const sequence = route('sequence','movie');
  assert.deepEqual(ops(sequence),['encode','probe','sheet']);
  assert.match(sequence.beforeStart.join(''),/不得编码/);
  const wav = plan({source:'sequence',targets:['movie'],fps:24,audio:true});
  assert.doesNotMatch(wav.beforeStart.join(''),/不得编码/);
  assert.match(wav.beforeStart.join(''),/WAV/);
  assert.deepEqual(route('movie','review').skills,['melo-review']);
  assert.deepEqual(ops(route('movie','review')),['probe','sheet']);
});

test('宿主时间先于捕获，点位只输出几何，不改写项目', () => {
  const host = route('host','movie');
  assert.deepEqual(host.steps.filter(s=>s.external).map(s=>s.id), ['clock','capture']);
  assert.deepEqual(host.steps.at(-1).needs,['capture']);
  assert.deepEqual(ops(host),['probe','sheet']);
  assert.deepEqual(ops(route('scene','anchors')),['plan','trace','anchors']);
});

test('拒绝隐式丢弃透明度、错配素材和未声明的可执行参数', () => {
  const brief = {source:'scene', targets:['movie']};
  for (const invalid of [{transparent:true},{targets:['movie','movie']},{fps:0},{fps:60.5},{source:'__proto__'},
    {source:'movie'},{loop:1},{command:'deploy'},{targets:['toString']},{targets:[]}]) {
    assert.throws(() => plan({...brief, ...invalid}));
  }
  const frames = plan({...brief, targets:['frames'], transparent:true, loop:true});
  assert.deepEqual(ops(frames), ['plan','board','frames']);
  assert.match(frames.beforeStart.join(''),/alpha/);
  assert.match(frames.beforeStart.join(''),/首帧/);
  assert.notEqual(cli('scene','movie','--transparent').status,0);
  assert.notEqual(cli('scene','movie','--execute').status,0);
});

test('依赖环、未登记的角色、缺失绑定、孤立步骤和绕过验收均不通过', () => {
  for (const [change, match] of [
    [g => g.stages.spec.needs = ['timing'], /循环依赖/],
    [g => g.stages.design.skill = 'melo-unknown', /未登记/],
    [g => delete g.sources.host.bind.$film, /未解析/],
    [g => g.stages.unused = g.stages.design, /不可达/],
    [g => g.targets.preview.end = 'preview', /验收步骤/],
    [g => g.stages.capture.ops = ['movie'], /宿主步骤/]
  ]) {
    const broken = structuredClone(routes);
    change(broken);
    assert.throws(() => check(root,broken), match);
  }
});

test('按产品和角色检索路线；未知输入不能回退到制作', () => {
  assert.ok(JSON.parse(cli('list','视频').stdout).length > 0);
  assert.deepEqual(JSON.parse(cli('list','粒子').stdout).map(r=>r.target), ['anchors']);
  assert.ok(JSON.parse(cli('list','melo-motion').stdout).every(r=>r.skills.includes('melo-motion')));
  assert.notEqual(cli('unknown','movie').status,0);
});
