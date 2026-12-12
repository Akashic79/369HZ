const PHAROS_CHAIN_ID = '0xa8231'; // 688689
const $ = (id) => document.getElementById(id);
let toastTimer;
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3200)}
function shortAddress(a){return a.slice(0,6)+'...'+a.slice(-4)}
async function connectWallet(){if(!window.ethereum){toast('MetaMask not found. Please install MetaMask.');return}try{const accounts=await window.ethereum.request({method:'eth_requestAccounts'});if(!accounts.length)return;renderWallet(accounts[0]);const chain=await window.ethereum.request({method:'eth_chainId'});renderNetwork(chain);if(chain!==PHAROS_CHAIN_ID)toast('Wallet connected. Please switch to Pharos Atlantic Testnet.')}catch(e){toast(e.code===4001?'Connection request rejected.':'Could not connect wallet.')}}
function renderWallet(address){$('walletAddress').textContent=shortAddress(address);$('walletNetwork').textContent='Wallet connected';$('connect').textContent=shortAddress(address);$('panelConnect').textContent='Wallet connected'}
function renderNetwork(chain){$('walletNetwork').textContent=chain===PHAROS_CHAIN_ID?'Pharos Atlantic Testnet':'Wrong network · switch to Pharos Atlantic';}
['connect','heroConnect','panelConnect'].forEach(id=>$(id).addEventListener('click',connectWallet));
if(window.ethereum){window.ethereum.on?.('accountsChanged',a=>a.length?renderWallet(a[0]):location.reload());window.ethereum.on?.('chainChanged',renderNetwork);window.ethereum.request({method:'eth_accounts'}).then(a=>{if(a.length){renderWallet(a[0]);window.ethereum.request({method:'eth_chainId'}).then(renderNetwork)}}).catch(()=>{})}
