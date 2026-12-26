import { test } from "node:test";
import assert from "node:assert/strict";
import { network } from "hardhat";

const {viem,fhevm,provider}=await network.create();
const [shop,a,b,c,guest]=await viem.getWalletClients();
const bidders=[a,b,c];
const pc=await viem.getPublicClient();
const wallets=bidders.map(w=>w.account.address);
async function setup(cap:number) {
 const end=(await pc.getBlock()).timestamp+3600n;
 const r=await viem.deployContract("QuietBid",[wallets,end]);
 const args=(wallet:any)=>({contractAddress:r.address,userAddress:wallet.account.address});
 const wrap=async (wallet:any,value:number)=>{
   const f=await fhevm.helpers.encryptUint16({...args(wallet),value});
   return [f.externalEuint16,f.inputProof] as const;
 };
 const open=async()=>r.write.open(await wrap(shop,cap));
 const bid=async(i:number,value:number,w=bidders[i])=>r.write.bid([i,...await wrap(w,value)],{account:w.account});
 const close=()=>r.write.close({account:guest.account});
 const decrypt=async (w:any,handle:any)=>Number(await fhevm.helpers.decryptUint16({...args(w),euint16:handle}));
 const result=async()=>[await r.read.selectedSlot(),await r.read.selectedFee()];
 return {r,end,wrap,open,bid,close,result,decrypt};
}
const cases=[
 [180,210,145,165],[130,210,145,165],[145,145,145,165],[500,0,10001,280],
 [10000,65535,0,10001],[10000,10000,10000,10000],[10001,1,2,3],[0,1,2,3]
];
for (const [limit,...fees] of cases) test('cap '+limit+' / '+fees.join(','),async()=>{
 const s=await setup(limit);await s.open();
 for(const i of [2,1,0]) await s.bid(i,fees[i]);
 await s.close();
 assert.equal(Number(await s.r.read.phase()),2);
 const sorted=fees.map((fee,i)=>[i+1,fee]).filter(([,fee])=>fee>0&&fee<=limit&&limit<=10000).sort((u,v)=>u[1]-v[1]);
 const handles=await s.result();
 const result=await Promise.all(handles.map(h=>s.decrypt(shop,h)));
 assert.deepEqual(result,sorted[0]??[0,0]);
 if(limit===180){
  for(const other of [guest,...bidders])for(const h of handles)await assert.rejects(()=>s.decrypt(other,h),/allow|permission|access|authoriz|acl|decrypt/i);
  await assert.rejects(s.close,/WrongPhase/);
 }
});
test('bad roster, wrong roles, early close, repeated bid and expired partial round',async()=>{
 const s=await setup(180);
 await assert.rejects(()=>viem.deployContract('QuietBid',[[wallets[0],wallets[0],wallets[1]],s.end]),/InvalidSetup/);
 await assert.rejects(async()=>s.r.write.open(await s.wrap(guest,100),{account:guest.account}),/NotAuthorized/);
 await assert.rejects(()=>s.bid(0,145),/WrongPhase/);
 await s.open();await assert.rejects(s.open,/WrongPhase/);
 await assert.rejects(()=>s.bid(0,145,b),/NotAuthorized/);
 await s.bid(0,155);await assert.rejects(()=>s.bid(0,144),/AlreadySubmitted/);
 await assert.rejects(s.close,/NotReady/);
 await provider.request({method:'evm_setNextBlockTimestamp',params:[Number(s.end)]});
 await provider.request({method:'evm_mine',params:[]});
 await assert.rejects(()=>s.bid(1,140),/WrongPhase/);await s.close();
 assert.equal(Number(await s.r.read.phase()),3);
});

