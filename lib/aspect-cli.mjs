import {parseArgs} from 'node:util';
import {setup,compile} from './adapt.mjs';

export async function aspectCLI([op,...args]){
  if(op!=='plan')throw Error('请选择 aspect plan');
  const {positionals,values}=parseArgs({args,allowPositionals:true,options:{layout:{type:'string'},short:{type:'string'},strict:{type:'boolean'}}});
  if(positionals.length!==1)throw Error('请提供一份剪辑母版');
  const result=await compile(await setup(positionals[0],values));
  if(values.strict&&!result.clear)process.exitCode=2;
  return result;
}
