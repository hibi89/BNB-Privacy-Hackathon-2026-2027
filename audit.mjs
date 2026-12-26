import {createPublicClient,http,keccak256,parseAbi,formatEther} from 'viem'
import {bscTestnet as chain} from 'viem/chains'
import {bscTestnet} from '@fhevm/sdk/chains'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const address='0x3a250f54705b35d1dbe6fa58531788cb3f66a14b'
const c=createPublicClient({chain,transport:http()})
const a=JSON.parse(readFileSync('artifacts/contracts/QuietBid.sol/QuietBid.json'))
const read=(functionName,args=[])=>c.readContract({address,abi:a.abi,functionName,args})
const [code,phase,submitted,slot,fee,...people]=await Promise.all([c.getCode({address}),read('phase'),read('submitted'),read('selectedSlot'),read('selectedFee'),read('shop'),...[0,1,2].map(i=>read('providers',[i]))])
assert.equal(keccak256(code),keccak256(a.deployedBytecode))
assert.equal(phase,2)
assert.equal(submitted,7)
for(const handle of [slot,fee]){
 const permissions=await Promise.all(people.map(p=>c.readContract({address:bscTestnet.fhevm.contracts.acl.address,abi:parseAbi(['function persistAllowed(bytes32,address) view returns (bool)']),functionName:'persistAllowed',args:[handle,p]})))
 console.log(handle===slot?'Slot':'Fee',permissions)
 assert.deepEqual(permissions,[true,false,false,false])
}
const txs=[
'0x779a3324f2e01bad596deef1d647956d47b7901f5e446485a6c72be52b132e2f',
'0x78db330fb60f6ca44cfe400082bbf8d62d3c7f667b905d14a72712b7845cb2f4',
'0x0bb5ff2597e6f84e06ebf575ea8720d1ddafe1d420d294719b7b0b2f68563839',
'0xef7faefae789e83ce608680c8051fb3e9621ab01571d11cfbf9b933b44d28833',
'0xb318e002126032dc6f5fb837416043431c7872c6661c62d68dec71a72f6ae104']
let total=0n
for(const [i,hash] of txs.entries()){
 const r=await c.getTransactionReceipt({hash})
 assert.equal(r.status,'success')
 assert.equal(r.from.toLowerCase(),people[i%4].toLowerCase())
 assert.equal(r.to.toLowerCase(),address)
 total+=r.gasUsed*r.effectiveGasPrice
 console.log(String(r.blockNumber),r.status)
}
console.log('Test gas (5 writes)',formatEther(total))
