import {bscTestnet} from '@fhevm/sdk/chains';
import {createPublicClient,http} from 'viem';
import {bscTestnet as chain} from 'viem/chains';
import assert from 'node:assert/strict';
const client=createPublicClient({chain,transport:http(process.env.BSC_RPC,{retryCount:0,timeout:9000})});
const id=await client.getChainId();
assert.equal(id,97);
const blockNumber=await client.getBlockNumber();
const codeBytes=Object.fromEntries(await Promise.all(Object.entries(bscTestnet.fhevm.contracts).map(async([key,{address}])=>{
 const code=await client.getCode({address,blockNumber});
 assert(code && code.length>2,key+' missing');
 return [key,(code.length-2)/2]
})));
console.log(JSON.stringify({network:id,block:String(blockNumber),codeBytes,scope:'read-only; no wallet, deployment or decryption'}));
