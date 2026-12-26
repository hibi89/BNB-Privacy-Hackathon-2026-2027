# Quiet Bid

[BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) · 2026–2027 · Zama track · [한국어 설계도](BLUEPRINT.ko.md)

A small shop wants an advance on a 10,000-unit invoice. Which provider offers the lowest fee within its limit? Three providers submit encrypted rates. Only the shop is granted access to the winning slot and rate. No settlement or real invoices.

## Run locally

Use Node 24 and npm 11. From a fresh checkout run the following commands in order.

    npm ci --ignore-scripts
    npm run compile
    npm test
    node preflight.mjs
    npm run build
    npx vite preview --host 127.0.0.1

The app imports the compiled contract artifact. Rebuild after contract changes. Sample mode uses public fixtures and local arithmetic. Hardhat uses a local FHE mock. Neither demonstrates live confidentiality.

## Testnet rehearsal

1. Use four separate test accounts on [BSC testnet 97](https://docs.bnbchain.org/bnb-smart-chain/developers/wallet-configuration/) with [test gas](https://docs.bnbchain.org/docs/bsc-faucet/). Only use synthetic data. Never paste secrets into the page.
2. In BSC Testnet, Check public network loads Zama public material with Sepolia key verification. No Sepolia wallet needed. Connect the shop wallet. Check the active address and balances. The list contains only accounts authorized in the extension.
3. Choose Create and enter providers in fixed A/B/C order. Deploy, save the contract address and transaction hash. Deadline is 24 hours after the setup block. Load checks the exact compiled runtime bytecode. Verify the roster independently against deployment arguments.
4. As shop set 180 basis points. Switch accounts, reconnect and load the same address. Submit 210, 145 and 165 from A, B and C respectively. Each transaction needs wallet confirmation. Wait for each receipt. Refresh and compare with all three present. Anyone can finalize. Expired incomplete rounds yield no result. Unopened expired rounds cannot open.
5. As shop sign a one-day decryption permit scoped to this contract. Expect B at 145 bps, leaving 9,855. Hide the result before screen sharing. Repeat with a fresh contract and limit 130. Expect no match. Record chain, contract, transaction IDs and unauthorized read checks separately. Never record signatures or transport secrets.
6. Exact ties favor A then B then C. Rates outside 1–10,000 are excluded. Invalid ceilings return no match. Input mistakes cannot be revised on chain.

## Exposure and status

Participants, order, timestamps, contract state, ciphertext handles and transactions are public. A disclosed result permits inferences about other offers. A wallet controlling all four roles is a functional demo only. No anti-collusion or identity guarantees. No production audit.

Nine mock contract cases passed. Edge sample and wallet guard checks passed at 320, 390 and 1400 px. The browser loaded verified public encryption material via the SDK on chain 97 at block 150732536.

## Live testnet evidence

[Launch app](https://hibi89.github.io/BNB-Privacy-Hackathon-2026-2027/) · [Article & receipts](https://hibi89.github.io/BNB-Privacy-Hackathon-2026-2027/story.html) · [Contract](https://testnet.bscscan.com/address/0x3a250f54705b35d1dbe6fa58531788cb3f66a14b)

Click **Verify live round** without a wallet to read the sealed round. The two sample scenarios are local. Only the 180 bps case ran on BSC. Four accounts controlled by one tester. Shop permit returned slot 2 and 145 bps. After compilation run `node audit.mjs` to check the bytecode, status, both output permissions and all five receipts (0.0001804334 tBNB total gas excluding deployment). An ACL read does not reproduce the private plaintext or attempt unauthorized decryption.

The public client caps writes at 0.1 gwei and 10M gas, deployment at 1.5M gas. The default address is completed. Use a new deployment for new inputs. Sepolia is used for public key verification only. The contract and all five transactions are on BSC testnet.
