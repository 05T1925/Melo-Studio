import {parseArgs} from 'node:util';
import {setup,compile} from './adapt.mjs';

export async function aspectCLI([op,...args]){
  if(!['plan','edit','render'].includes(op))throw Error('请选择 aspect plan、edit 或 render');
  const options={layout:{type:'string'},short:{type:'string'}};
  if(op==='plan')options.strict={type:'boolean'};
  if(op==='render')options.pack={type:'boolean'};
  const {positionals,values}=parseArgs({args,allowPositionals:true,options});
  if(positionals.length!==1)throw Error('请提供一份剪辑母版');
  const ctx=await setup(positionals[0],values);
  if(op==='edit')return (await import('./aspect-panel.mjs')).editor(ctx);
  const result=await compile(ctx);
  if(op==='render')return (await import('./aspect-render.mjs')).render(result,values);
  if(values.strict&&!result.clear)process.exitCode=2;
  return result;
}
