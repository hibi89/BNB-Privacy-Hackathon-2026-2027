import * as net from './network.js'
const $=id=>document.getElementById(id)
let live=false,cap=180,session,state,epoch=0,busy=false,action
const press=(id,value)=>$(id).setAttribute('aria-pressed',value)
function letters(mask=7,winner=0){
 $('letters').innerHTML=['A','B','C'].map((letter,i)=>{
 const ready=mask&(1<<i)
 return '<div class="slot '+(!ready?'pending':i+1===winner?'chosen':'')+'"><div class="envelope"><div class="wax">'+letter+'</div></div><div class="label">'+letter+' · '+(!ready?'WAITING':i+1===winner?'SELECTED':'SEALED')+'</div></div>'
 }).join('')
}
function render(){
 $("result").replaceChildren()
 $('result').hidden=true
 $('action').hidden=live
 $('letters').hidden=live&&!state
 letters(live?state?.submitted||0:7)
 $('desk').hidden=!session
 $('login').hidden=!!session
 $('control').hidden=true
 $('control').elements[0].value=''
 $('account').textContent=session?.account||''
 $('status').textContent=''
 if(!live||!state)return
 const {providers,shop,phase,submitted,expired,blockNumber,deadline}=state
 const ix=providers.indexOf(session.account),owner=session.account===shop
 const role=owner?'Shop':ix<0?'Observer':'Provider '+'ABC'[ix]
 $('status').textContent=role+' · '+['Setup','Collecting bids','Comparison complete','Incomplete — no result'][phase]+' · Block '+blockNumber+' · Deadline '+new Date(Number(deadline)*1000).toUTCString()
 action=phase===0&&owner&&!expired?'open':phase===1&&(submitted===7||expired)?'close':phase===1&&ix>=0&&!(submitted&(1<<ix))?'bid':phase===2&&owner?'reveal':null
 if(!action)return
 const [field,button]=$('control').elements
 $('control').hidden=false
 field.disabled=field.hidden=['close','reveal'].includes(action)
 button.textContent={open:'Set private limit',bid:'Submit private fee',close:submitted===7?'Compare bids':'Mark incomplete',reveal:'View result · 24h permit'}[action]
}
function show(slot,fee){
 if(!Number.isInteger(slot)||slot<0||slot>3||!Number.isInteger(fee)||fee<0||fee>10000||!!slot!==!!fee)throw Error('Unexpected result.')
 letters(7,slot)
 $('action').hidden=$('control').hidden=true
 $('result').hidden=false
 $('result').innerHTML='<small>'+(live?'SHOP VIEW':'SAMPLE RECEIPT')+'</small><strong>'+(slot?'Provider '+'ABC'[slot-1]+' · '+(fee/100).toFixed(2)+'%':'No qualifying offer')+'</strong>'+(slot?'On 10,000 units, keep '+(10000-fee).toLocaleString('en-US')+' after fees.':'No provider or fee disclosed.')+'<button>Hide result</button>'
 $('result').querySelector('button').onclick=render
}
function sample(value){
 cap=value
 press('yes',value===180);press('no',value===130)
 render()
}
$('yes').onclick=()=>sample(180)
$('no').onclick=()=>sample(130)
$('compare').onclick=()=>{
 const bids=[210,145,165],fee=Math.min(...bids)
 fee<=cap?show(bids.indexOf(fee)+1,fee):show(0,0)
}
function mode(on){
 const prior=live&&on?address.value:''
 $("roster").replaceChildren();$("wallets").replaceChildren()
 epoch++;live=on;session=state=null
 $('msg').textContent=$('result').textContent=''
 document.querySelectorAll('form').forEach(f=>f.reset())
 address.value=prior
 $('setup').open=false
 press('live',live);press('sample',!live)
 $('tag').textContent=live?'BSC TESTNET / CHAIN 97 · TEST ONLY':'SIMULATION / NO WALLET OR ENCRYPTION'
 $('demo').hidden=$('math').hidden=live
 $('chain').hidden=!live
 render()
}
$('live').onclick=()=>mode(true)
$('sample').onclick=()=>mode(false)
for(const event of ['accountsChanged','chainChanged','disconnect'])window.ethereum?.on?.(event,()=>{if(live&&session)mode(true)})
const address=$('load').elements[0]
address.oninput=()=>{state=null;render()}
function run(id,fn){
 $(id)[['switchNet','connect','probe','balances','choose','estimate'].includes(id)?'onclick':'onsubmit']=async event=>{
 event.preventDefault()
 if(busy||!live)return
 const n=epoch,ok=()=>n===epoch
 const progress=(m,hash)=>{if(ok())$('msg').textContent=m+(hash?' '+hash:'')}
 busy=true;$('chain').inert=true
 progress('Checking testnet…')
 try{await fn(ok,progress)}
 catch(e){progress(e.shortMessage||e.message||'Request failed.')}
 finally{busy=false;$('chain').inert=false}
 }
}
run('connect',async(ok,p)=>{
 const s=await net.connect()
 if(ok()){session=s;render();p('Load an existing contract or deploy a new round.')}
})
async function load(ok,p){
 state=null;render()
 const r=await net.round(address.value.trim())
 if(ok()){state=r;render();p('Round loaded. Refresh after each participant acts.')}
}
run('load',load)
run('create',async(ok,p)=>{
 const a=await net.deploy(session,Array.from($('create').querySelectorAll('input'),i=>i.value.trim()),p)
 if(ok()){address.value=a;$('setup').open=false;await load(ok,p)}
})
run('control',async(ok,p)=>{
 const input=$('control').elements[0],fee=Number(input.value)
 input.value=''
 if(action==='reveal'){
  const pair=await net.reveal(session,state.address)
  if(ok()){show(...pair);p('Private view. Hide before sharing this screen.')}
 }else{
  await net.write(session,state.address,action,fee,p)
  if(ok())await load(ok,p)
 }
})
mode(false)

run('probe',async(ok,p)=>{
 p('Reading chain 97 and Zama public encryption material…')
 const block=await net.probe()
 p('Chain 97 · Block '+block+' · Public encryption material loaded. No transaction sent.')
})

run('balances',showBalances)
async function showBalances(ok,p){
 const accounts=await net.balances(session)
 if(!ok())return
 $('wallets').replaceChildren()
 $('roster').replaceChildren()
 for(const {account,balance} of accounts){
  const row=document.createElement('p')
  row.textContent=(session.account===account?'Active · ':'')+account+' · '+balance+' tBNB'
  $('roster').append(row)
  if(account!==session.account)$('wallets').append(new Option(account,account))
 }
 p(accounts.length+' connected. Use four distinct funded test accounts.')
}



run('switchNet',async(ok,p)=>{
 p('Review BSC Testnet (97) in MetaMask. No transfer or signature.')
 await net.switchTestnet()
 p('BSC Testnet (97) confirmed. Connect your test wallet.')
})

run('choose',async(ok,p)=>{
 const wallet=session.wallet
 if(await wallet.getChainId()!==97)throw Error('Use BSC Testnet (97).')
 mode(true)
 const requestEpoch=epoch
 try{
  await wallet.requestPermissions({eth_accounts:{}})
  const [account]=await wallet.getAddresses()
  if(!account||await wallet.getChainId()!==97)throw Error('Reconnect on BSC Testnet.')
  if(epoch!==requestEpoch)return
  session={account,wallet}
  render()
  await showBalances(()=>epoch===requestEpoch,message=>{
   if(epoch===requestEpoch)$('msg').textContent=message
  })
 }catch(e){
  if(epoch===requestEpoch)$('msg').textContent=e.shortMessage||e.message||'Reconnect to continue.'
 }
})

run('estimate',async(ok,p)=>{
 const {providers,summary}=await net.previewRound(session)
 if(!ok())return
 const inputs=Array.from($('create').querySelectorAll('input'))
 if(inputs.some((input,i)=>input.value&&input.value.toLowerCase()!==providers[i].toLowerCase()))throw Error('Your roster differs from wallet order. Clear manually to preview.')
 inputs.forEach((input,i)=>input.value=providers[i])
 $('setup').open=true
 p(summary)
})
const demoAddress='0x3a250f54705b35d1dbe6fa58531788cb3f66a14b'
const proof=document.createElement('section')
proof.id='proof'
proof.innerHTML='<button id="verify">Verify live round ↗</button> <a href="https://testnet.bscscan.com/address/'+demoAddress+'" target="_blank" rel="noopener">Contract</a> <a href="./story.html">Field notes</a><p role="status"></p>'
$('math').after(proof)
$('verify').onclick=async()=>{
 const el=proof.querySelector('p')
 el.textContent='Reading BSC testnet…'
 try{
  const r=await net.round(demoAddress)
  el.textContent='Chain 97 · Block '+r.blockNumber+' · Runtime code matches · '+[1,2,4].filter(b=>r.submitted&b).length+'/3 received · '+['Setup','Open','Compared · Winner and fee encrypted','Incomplete'][r.phase]
 }catch(e){el.textContent=e.shortMessage||e.message}
}
$('live').addEventListener('click',()=>{if(!address.value)address.value=demoAddress})

