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
5. As shop sign a one-hour decryption permit scoped to this contract. Expect B at 145 bps, leaving 9,855. Hide the result before screen sharing. Repeat with a fresh contract and limit 130. Expect no match. Record chain, contract, transaction IDs and unauthorized read checks separately. Never record signatures or transport secrets.
6. Exact ties favor A then B then C. Rates outside 1–10,000 are excluded. Invalid ceilings return no match. Input mistakes cannot be revised on chain.

## Exposure and status

Participants, order, timestamps, contract state, ciphertext handles and transactions are public. A disclosed result permits inferences about other offers. A wallet controlling all four roles is a functional demo only. No anti-collusion or identity guarantees. No production audit.

Nine mock contract cases passed. Edge sample and wallet guard checks passed at 320, 390 and 1400 px. The browser loaded verified public encryption material via the SDK on chain 97 at block 150732536. Live deployment, encrypted bids, reveal, negative access checks and competition submission remain pending.
