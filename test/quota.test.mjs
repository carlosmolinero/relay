import test from 'node:test';
import assert from 'node:assert/strict';
import {quotaReport,quotaWindows} from '../quota.mjs';
import {compareValues,quotaValue,types,planConnection} from '../src/workflow.js';
import {executeWorkflow,validateProject} from '../runners.mjs';

const cfg={...types.quota.defaults};
const compare={...types.compare.defaults};
test('limits across providers keep zero distinct from unknown',()=>{
  const codex=quotaWindows('codex',{rateLimits:{primary:{usedPercent:95,windowDurationMins:300},secondary:{usedPercent:100,windowDurationMins:10080}}});
  const data=quotaReport(cfg,codex);
  assert.equal(quotaValue(data,0),0);
  assert.equal(quotaValue(data,1),false);
  assert.equal(quotaValue(data,3),data);
  assert.equal(quotaValue(data,4),true);
  assert.equal(quotaReport({...cfg,period:'5h'},codex).value.available,true);
  const agy=quotaWindows('antigravity',{command:{data:{groups:[{name:'Gemini',buckets:[{window:'weekly',remaining_fraction:0.04,reset_time:'2027-01-08'}]}]}}});
  assert.equal(agy[0].remaining,4);
  assert.equal(quotaValue(quotaReport(cfg,agy),2),'2027-01-08');
  const absent=quotaReport({...cfg,period:'5h'},agy);
  assert.equal(absent.value.known,false);
  assert.equal(absent.value.available,null);
  assert.throws(()=>compareValues(compare,{a:absent.value.remaining}));
  const claude=quotaWindows('claude',{local_command:'usage',num_turns:0,result:'Current session: 70% used · resets tomorrow\nCurrent week (all models): 31% used'});
  assert.deepEqual(claude.map(w=>w.remaining),[30,69]);
  assert.deepEqual(quotaWindows('claude',{result:'Current session: 0% used'}),[]);
});

test('compare uses wired overrides and typed manual inputs',()=>{
  for(const [operator,expected] of Object.entries({'==':true,'!=':false,'>':false,'<':false,'<=':true,'>=':true}))
    assert.equal(compareValues({...compare,a:'2',operator},{a:'5%'}),expected);
  assert.equal(compareValues(compare,{a:'10'}),true);
  assert.equal(compareValues({...compare,mode:'text'},{a:'10'}),false);
  assert.equal(compareValues(compare,{a:'2027-01-01',b:'2026-12-31'}),true);
  assert.throws(()=>compareValues(compare,{a:'unknown'}));
});

test('Compare gates sub-workflows and quota boolean ports survive save',async()=>{
  const nodes=['text','compare','preview'].map(type=>({type,id:type,name:type,x:0,y:0,config:type==='text'?{text:'4'}:{}}));
  const graph={name:'Condition',description:'',nodes,groups:[{id:'group',name:'Group',nodeIds:['preview']}],
    edges:[{source:'text',target:'compare',input:'a',id:'a'},{source:'compare',target:'group',input:'condition',id:'b'},
      {source:'text',target:'preview',input:'value',id:'c'}]};
  const run=async()=> (await executeWorkflow(validateProject(graph),process.cwd())).steps.find(s=>s.nodeId==='preview');
  assert.equal((await run()).status,'skipped');
  nodes[0].config.text='5';
  assert.equal((await run()).output,'5');
  nodes[1].type='quota';
  graph.edges.shift();
  graph.edges[0].output=1;
  assert.equal(validateProject(graph).edges[0].output,1);
  assert.ok(planConnection(graph,{...graph.edges[0],output:0}).error);
});
