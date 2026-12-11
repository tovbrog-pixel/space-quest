const fs=require('fs');let mem;const dec=new TextDecoder();
const W={fd_close:()=>0,environ_get:()=>0,environ_sizes_get:(a,b)=>{const v=new DataView(mem.buffer);v.setUint32(a,0,true);v.setUint32(b,0,true);return 0},
clock_time_get:(id,prec,out)=>{new DataView(mem.buffer).setBigUint64(out,BigInt(Math.round(performance.now()*1e6)),true);return 0},fd_fdstat_get:()=>0,fd_seek:()=>0,
fd_write:(fd,iov,n,out)=>{const v=new DataView(mem.buffer);let t=0,s='';for(let i=0;i<n;i++){const p=v.getUint32(iov+8*i,true),l=v.getUint32(iov+8*i+4,true);s+=dec.decode(new Uint8Array(mem.buffer,p,l));t+=l}v.setUint32(out,t,true);if(process.env.V)process.stderr.write(s);return 0},
proc_exit:c=>{throw new Error('exit '+c)},sched_yield:()=>0};
(async()=>{const {instance:i}=await WebAssembly.instantiate(fs.readFileSync('sw.wasm'),{wasi_snapshot_preview1:W});const e=i.exports;mem=e.memory;e._initialize();
const model=fs.readFileSync(process.argv[2]);let p=e.sw_alloc(model.length);new Uint8Array(mem.buffer,p,model.length).set(model);let t=performance.now();console.log('init',e.sw_init(p,model.length),(performance.now()-t|0)+'ms');
const ctxN=+process.argv[3]||0, prompt=process.argv[4]||'';const pr=new TextEncoder().encode(prompt+'\0');const pp=e.sw_alloc(pr.length);new Uint8Array(mem.buffer,pp,pr.length).set(pr);
for(const f of process.argv.slice(5)){const b=fs.readFileSync(f);const n=b.length/4;const a=e.sw_alloc(b.length);new Uint8Array(mem.buffer,a,b.length).set(b);t=performance.now();const r=e.sw_run(a,n,ctxN,pp);const m=new Uint8Array(mem.buffer);let z=r;while(m[z])z++;
console.log(f.split('/').pop(),(n/16000).toFixed(1)+'s',(performance.now()-t|0)+'ms','|'+dec.decode(m.slice(r,z)));e.sw_free(a)}})();
