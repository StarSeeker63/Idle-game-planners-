import {runAccountPlan} from './account-prototype.js';
self.onmessage=({data})=>{
 try{self.postMessage({id:data.id,ok:true,result:runAccountPlan(data.args)});}
 catch(e){self.postMessage({id:data.id,ok:false,error:String(e.message??e)});}
};
