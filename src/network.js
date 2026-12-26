import {createWalletClient,createPublicClient,http,custom,encodeDeployData,formatEther,formatGwei,zeroAddress,getAddress,isAddress,keccak256} from 'viem'
import {bscTestnet as chain,sepolia as verificationChain} from 'viem/chains'
import build from '../artifacts/contracts/QuietBid.sol/QuietBid.json'
const client=createPublicClient({chain,transport:http(undefined,{retryCount:1,timeout:12000})})
let sdk
async function cryptoClient(){
 if(!sdk){
  const {setFhevmRuntimeConfig,createFhevmClient,hasFhevmRuntimeConfig}=await import('@fhevm/sdk/viem')
  const {bscTestnet,sepolia}=await import('@fhevm/sdk/chains')
  if(!hasFhevmRuntimeConfig())setFhevmRuntimeConfig({singleThread:true})
  sdk=createFhevmClient({chain:bscTestnet,publicClient:client,options:{keyVerification:{chain:sepolia,client:createPublicClient({chain:verificationChain,transport:http('https://ethereum-sepolia-rpc.publicnode.com')})}}})
 }
 return sdk
}
export async function connect(){
 if(!window.ethereum)throw Error('Use a browser with an EVM wallet. The sample works without one.')
 const wallet=createWalletClient({chain,transport:custom(window.ethereum)})
 if(await wallet.getChainId()!==97)throw Error('Select BNB Smart Chain Testnet (97) in your wallet.')
 const [account]=await wallet.requestAddresses()
 return {account:getAddress(account),wallet}
}
export async function round(address){
 if(!isAddress(address))throw Error('Enter a valid contract address.')
 const blockNumber=await client.getBlockNumber({cacheTime:0})
 const code=await client.getCode({address,blockNumber})
 if(!code||keccak256(code)!==keccak256(build.deployedBytecode))throw Error('No matching Quiet Bid build on chain 97 at this address.')
 const read=(functionName,args=[])=>client.readContract({address,abi:build.abi,functionName,args,blockNumber})
 const [shop,phase,submitted,deadline,block,...providers]=await Promise.all([read('shop'),read('phase'),read('submitted'),read('deadline'),client.getBlock({blockNumber}),...[0,1,2].map(i=>read('providers',[i]))])
 return {shop,phase,submitted,deadline,providers,expired:block.timestamp>=deadline,address,blockNumber}
}
async function verify(session){
 if(await session.wallet.getChainId()!==97||!(await session.wallet.getAddresses()).some(a=>getAddress(a)===session.account))throw Error('Wallet changed. Reconnect to proceed.')
}
async function receipt(hash,progress){
 progress('Waiting for testnet confirmation…',hash)
 const r=await client.waitForTransactionReceipt({hash,timeout:120000})
 if(r.status!=='success')throw Error('Transaction reverted. Refresh the round before retrying.')
 return r
}
export async function deploy(session,providers,progress){
 await verify(session)
 const people=providers.map(a=>getAddress(a))
 if(people.includes(zeroAddress))throw Error("Zero address not allowed.")
 if(new Set([session.account,...people]).size!==4)throw Error('Four distinct addresses are required.')
 const deadline=(await client.getBlock()).timestamp+86400n
 const data=encodeDeployData({abi:build.abi,bytecode:build.bytecode,args:[people,deadline]})
 const gasPrice=100000000n, gas=1500000n
 if(await client.getGasPrice()>gasPrice||await client.estimateGas({account:session.account,data})>gas)throw Error('Deployment fee cap exceeded.')
 await verify(session)
 const hash=await session.wallet.sendTransaction({account:session.account,chain,data,gas,gasPrice,type:'legacy',value:0n})
 const confirmed=await receipt(hash,progress)
 if(!confirmed.contractAddress)throw Error('Check deployment receipt before retrying.')
 return confirmed.contractAddress
}
export async function write(session,address,action,fee,progress){
 const r=await round(address)
 const ix=r.providers.indexOf(session.account)
 let args=[]
 if(action==='open'||action==='bid'){
  if(!Number.isInteger(fee)||fee<=0||fee>10000)throw Error('Enter 1 to 10,000 whole basis points.')
  if(r.expired||(action==='open'?r.phase!==0||r.shop!==session.account:r.phase!==1||ix<0||r.submitted&(1<<ix)))throw Error('Not eligible for this action. Refresh.')
  await verify(session)
  progress('Preparing encrypted input with Zama…')
  const f=await cryptoClient()
  const {encryptedValue,inputProof}=await f.encryptValue({value:{type:'uint16',value:fee},contractAddress:address,userAddress:session.account})
  args=action==='open'?[encryptedValue,inputProof]:[ix,encryptedValue,inputProof]
 }else if(action!=='close'||r.phase!==1||(!r.expired&&r.submitted!==7))throw Error('Round is not ready to close.')
 await verify(session)
 progress('Review the testnet transaction in your wallet.')
 const request={account:session.account,address,abi:build.abi,functionName:action,args}
 const estimate=await client.estimateContractGas(request)
 const gas=estimate*125n/100n,gasPrice=100000000n
 if(await client.getGasPrice()>gasPrice||gas>10000000n)throw Error('Test transaction above fee limit.')
 await verify(session)
 return receipt(await session.wallet.writeContract({...request,chain,gas,gasPrice,type:'legacy',value:0n}),progress)
}
export async function reveal(session,address){
 const r=await round(address)
 if(session.account!==r.shop||r.phase!==2)throw Error('Only the shop can open a completed comparison.')
 const f=await cryptoClient()
 const encryptedValues=await Promise.all(['selectedSlot','selectedFee'].map(functionName=>client.readContract({address,abi:build.abi,functionName})))
 const transportKeyPair=await f.generateTransportKeyPair()
 await verify(session)
 const signedPermit=await f.signDecryptionPermit({contractAddresses:[address],startTimestamp:Math.floor(Date.now()/1000)-60,durationSeconds:86400,signerAddress:session.account,signer:session.wallet,transportKeyPair})
 const values=await f.decryptValues({contractAddress:address,encryptedValues,signedPermit,transportKeyPair})
 await verify(session)
 return values.map(item=>Number(item.value))
}
export async function probe(){
 if(await client.getChainId()!==97)throw Error('Unexpected public RPC network.')
 const f=await cryptoClient()
 await f.fetchFheEncryptionKeyBytes()
 return client.getBlockNumber()
}


export async function balances(session){
 await verify(session)
 const accounts=await session.wallet.getAddresses()
 return Promise.all(accounts.map(async account=>({
  account:getAddress(account), balance:formatEther(await client.getBalance({address:account}))
 })))
}
export async function switchTestnet(){
 const provider=window.ethereum
 if(!provider)throw Error('Open this page in a browser with MetaMask.')
 const id='0x61'
 const current=async()=>Number(await provider.request({method:'eth_chainId'}))
 const select=()=>provider.request({method:'wallet_switchEthereumChain',params:[{chainId:id}]})
 if(await current()!==97){
  try{await select()}catch(error){
   if(error.code!==4902)throw error
   await provider.request({method:'wallet_addEthereumChain',params:[{
    chainId:id,chainName:'BSC Testnet',
    rpcUrls:['https://data-seed-prebsc-1-s1.bnbchain.org:8545'],
    nativeCurrency:{name:'Test BNB',symbol:'tBNB',decimals:18},
    blockExplorerUrls:['https://testnet.bscscan.com/']
   }]})
   if(await current()!==97)await select()
  }
 }
 if(await current()!==97)throw Error('Network switch not confirmed. Select chain 97 in MetaMask.')
}

export async function previewRound(session){
 await verify(session)
 const providers=(await session.wallet.getAddresses()).map(a=>getAddress(a)).filter(a=>a!==session.account)
 if(providers.length!==3||new Set(providers).size!==3||providers.includes(zeroAddress))throw Error('Select the shop and three distinct providers.')
 const block=await client.getBlock()
 const data=encodeDeployData({abi:build.abi,bytecode:build.bytecode,args:[providers,block.timestamp+86400n]})
 const [price,gas,...transfers]=await Promise.all([
  client.getGasPrice(),client.estimateGas({account:session.account,data}),
  ...providers.map(to=>client.estimateGas({account:session.account,to,value:10000000000000000n}))
 ])
 await verify(session)
 return {providers,summary:'Block '+block.number+' · '+formatGwei(price)+' gwei · Deployment estimate '+gas+' gas / '+formatEther(gas*price)+' tBNB · Three optional 0.01 tBNB top-ups would cost '+formatEther(transfers.reduce((a,b)=>a+b,0n)*price)+' tBNB in gas total. Bid fees excluded. Nothing sent.'}
}

