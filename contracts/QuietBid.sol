// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;
import {FHE, euint16, ebool, externalEuint16} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// One fixed-size quote comparison per deployment. Never accepts money.
contract QuietBid is ZamaBscConfig {
    enum Phase { Setup, Open, Compared, Incomplete }
    Phase public phase;
    address public shop;
    address[3] public providers;
    uint64 public deadline;
    uint8 public submitted;
    euint16 private ceiling;
    euint16[3] private quotes;
    euint16 public selectedSlot;
    euint16 public selectedFee;
    error NotAuthorized();
    error InvalidSetup();
    error WrongPhase();
    error AlreadySubmitted();
    error NotReady();
    event Opened();
    event Received(uint8 indexed slot);
    event Closed(Phase outcome);

    constructor(address[3] memory accounts, uint64 endsAt) {
        if ((block.chainid != 97 && block.chainid != 31337) || endsAt <= block.timestamp) revert InvalidSetup();
        shop = msg.sender;
        deadline = endsAt;
        for (uint8 i; i < 3; ++i) {
            if (accounts[i] == address(0) || accounts[i] == msg.sender) revert InvalidSetup();
            for (uint8 j; j < i; ++j) if (accounts[i] == accounts[j]) revert InvalidSetup();
        }
        providers = accounts;
    }

    function open(externalEuint16 input, bytes calldata proof) external {
        if (msg.sender != shop) revert NotAuthorized();
        if (phase != Phase.Setup || block.timestamp >= deadline) revert WrongPhase();
        ceiling = FHE.fromExternal(input, proof);
        FHE.allowThis(ceiling);
        phase = Phase.Open;
        emit Opened();
    }

    function bid(uint8 index, externalEuint16 input, bytes calldata proof) external {
        if (index >= 3 || msg.sender != providers[index]) revert NotAuthorized();
        if (phase != Phase.Open || block.timestamp >= deadline) revert WrongPhase();
        uint8 bit = uint8(1 << index);
        if ((submitted & bit) != 0) revert AlreadySubmitted();
        quotes[index] = FHE.fromExternal(input, proof);
        FHE.allowThis(quotes[index]);
        submitted |= bit;
        emit Received(index);
    }

    // Anyone may finish. The output ACL always belongs to the shop.
    function close() external {
        if (phase != Phase.Open) revert WrongPhase();
        if (submitted != 7) {
            if (block.timestamp < deadline) revert NotReady();
            phase = Phase.Incomplete;
        } else {
            phase = Phase.Compared;
            euint16 zero = FHE.asEuint16(0);
            euint16 best = FHE.asEuint16(10001);
            euint16 slot = zero;
            for (uint8 i; i < 3; ++i) {
                ebool take = FHE.and(FHE.gt(quotes[i], 0), FHE.lt(quotes[i], best));
                best = FHE.select(take, quotes[i], best);
                slot = FHE.select(take, FHE.asEuint16(i + 1), slot);
            }
            ebool ok = FHE.and(FHE.le(ceiling, 10000), FHE.le(best, ceiling));
            selectedSlot = FHE.select(ok, slot, zero);
            selectedFee = FHE.select(ok, best, zero);
            FHE.allowThis(selectedSlot);
            FHE.allowThis(selectedFee);
            FHE.allow(selectedSlot, shop);
            FHE.allow(selectedFee, shop);
        }
        emit Closed(phase);
    }
}

