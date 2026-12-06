// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ILadder {
    struct Rung {
        uint256 p;
        uint256 n;
        uint256 b;
        uint256 gx;
        uint256 gy;
        uint256 qx;
        uint256 qy;
        uint256 bounty;
        uint64 openedAt;
        uint64 solvedAt;
        address solver;
        uint256 k;
    }

    function getRung(uint256 rungId) external view returns (Rung memory);
}

/// @title Break Cover
/// @notice Testnet parametric contract (not insurance). The underwriter agent signs a quote off-chain
/// (EIP-712); a buyer submits it with the premium and the contract locks `payout` of the underwriter's
/// HBAR collateral. The policy pays the holder iff the Ladder says the rung was solved at or before
/// `expiry`. The trigger is read on-chain from the Ladder: no oracle, no human.
/// Native value is HBAR (tinybar inside the Hedera EVM).
contract BreakCover {
    struct Quote {
        uint256 rungId;
        uint256 payout; // tinybar
        uint256 premium; // tinybar
        uint64 expiry; // unix seconds
        address buyer;
        uint256 nonce;
        uint64 deadline; // quote must be used by then
    }

    enum Status {
        None,
        Open,
        Claimed,
        Released
    }

    struct Policy {
        address holder;
        uint64 expiry;
        uint64 startedAt;
        Status status;
        uint256 rungId;
        uint256 payout;
        uint256 premium;
        bytes32 quoteHash;
    }

    bytes32 public constant QUOTE_TYPEHASH = keccak256(
        "Quote(uint256 rungId,uint256 payout,uint256 premium,uint64 expiry,address buyer,uint256 nonce,uint64 deadline)"
    );
    bytes32 public immutable DOMAIN_SEPARATOR;

    ILadder public immutable ladder;
    address public immutable underwriter;
    /// On-chain guardrails (the signer applies stricter ones of its own).
    uint256 public immutable maxPayout;
    uint256 public immutable maxExposure;
    uint256 public immutable maxTenor;

    Policy[] internal policies;
    mapping(uint256 => bool) public nonceUsed;
    uint256 public locked; // collateral reserved for open policies
    uint256 public premiumsIn;
    uint256 public paidOut;
    bool private entered;

    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event PolicyBought(
        uint256 indexed policyId,
        address indexed holder,
        uint256 indexed rungId,
        uint256 payout,
        uint256 premium,
        uint64 expiry,
        bytes32 quoteHash
    );
    event PolicyClaimed(uint256 indexed policyId, address indexed holder, uint256 payout, uint64 solvedAt);
    event PolicyReleased(uint256 indexed policyId, uint256 payout);

    modifier onlyUnderwriter() {
        require(msg.sender == underwriter, "not underwriter");
        _;
    }

    modifier nonReentrant() {
        require(!entered, "reentrant");
        entered = true;
        _;
        entered = false;
    }

    constructor(address ladder_, address underwriter_, uint256 maxPayout_, uint256 maxExposure_, uint256 maxTenor_) payable {
        ladder = ILadder(ladder_);
        underwriter = underwriter_;
        maxPayout = maxPayout_;
        maxExposure = maxExposure_;
        maxTenor = maxTenor_;
        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("BreakCover"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
        if (msg.value > 0) emit Deposited(msg.sender, msg.value);
    }

    // ------------------------------------------------------------------ collateral

    function deposit() external payable {
        emit Deposited(msg.sender, msg.value);
    }

    receive() external payable {
        emit Deposited(msg.sender, msg.value);
    }

    /// @notice Unlocked collateral (deposits + premiums - payouts - withdrawals - locked).
    function freeCollateral() public view returns (uint256) {
        return address(this).balance - locked;
    }

    function withdrawFree(uint256 amount) external onlyUnderwriter nonReentrant {
        require(amount <= freeCollateral(), "exceeds free");
        emit Withdrawn(msg.sender, amount);
        (bool ok,) = payable(msg.sender).call{value: amount}("");
        require(ok, "withdraw failed");
    }

    // ------------------------------------------------------------------ policies

    function quoteHash(Quote calldata q) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(QUOTE_TYPEHASH, q.rungId, q.payout, q.premium, q.expiry, q.buyer, q.nonce, q.deadline)
        );
        return keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
    }

    function buy(Quote calldata q, bytes calldata sig) external payable nonReentrant returns (uint256 policyId) {
        bytes32 h = quoteHash(q);
        require(_recover(h, sig) == underwriter, "bad signature");
        require(msg.sender == q.buyer, "not quote buyer");
        require(msg.value == q.premium, "wrong premium");
        require(block.timestamp <= q.deadline, "quote expired");
        require(!nonceUsed[q.nonce], "nonce used");
        require(q.expiry > block.timestamp && q.expiry - block.timestamp <= maxTenor, "bad tenor");
        require(q.payout > 0 && q.payout <= maxPayout, "bad payout");
        require(ladder.getRung(q.rungId).solvedAt == 0, "rung already solved");
        require(locked + q.payout <= maxExposure, "exposure cap");
        // msg.value is already in the balance, so the premium counts as free collateral here.
        require(freeCollateral() >= q.payout, "insufficient collateral");

        nonceUsed[q.nonce] = true;
        locked += q.payout;
        premiumsIn += q.premium;
        policyId = policies.length;
        policies.push(Policy(msg.sender, q.expiry, uint64(block.timestamp), Status.Open, q.rungId, q.payout, q.premium, h));
        emit PolicyBought(policyId, msg.sender, q.rungId, q.payout, q.premium, q.expiry, h);
    }

    /// @notice true iff the Ladder records a solve of this policy's rung at or before expiry.
    function triggered(uint256 policyId) public view returns (bool, uint64) {
        Policy storage p = policies[policyId];
        uint64 solvedAt = ladder.getRung(p.rungId).solvedAt;
        return (solvedAt != 0 && solvedAt <= p.expiry, solvedAt);
    }

    /// @notice Anyone may call; the payout always goes to the policy holder.
    function claim(uint256 policyId) external nonReentrant {
        require(policyId < policies.length, "no policy");
        Policy storage p = policies[policyId];
        require(p.status == Status.Open, "not open");
        (bool hit, uint64 solvedAt) = triggered(policyId);
        require(hit, "not triggered");
        p.status = Status.Claimed;
        locked -= p.payout;
        paidOut += p.payout;
        emit PolicyClaimed(policyId, p.holder, p.payout, solvedAt);
        (bool ok,) = payable(p.holder).call{value: p.payout}("");
        require(ok, "payout failed");
    }

    /// @notice After expiry with no trigger, the locked payout returns to free collateral. Anyone may call.
    function release(uint256 policyId) external {
        require(policyId < policies.length, "no policy");
        Policy storage p = policies[policyId];
        require(p.status == Status.Open, "not open");
        require(block.timestamp > p.expiry, "not expired");
        (bool hit,) = triggered(policyId);
        require(!hit, "triggered: claim instead");
        p.status = Status.Released;
        locked -= p.payout;
        emit PolicyReleased(policyId, p.payout);
    }

    // ------------------------------------------------------------------ views

    function policyCount() external view returns (uint256) {
        return policies.length;
    }

    function getPolicy(uint256 policyId) external view returns (Policy memory) {
        return policies[policyId];
    }

    function _recover(bytes32 h, bytes calldata sig) internal pure returns (address) {
        require(sig.length == 65, "bad sig length");
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        if (v < 27) v += 27;
        // reject malleable high-s signatures
        require(uint256(s) <= 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0, "bad s");
        address a = ecrecover(h, v, r, s);
        require(a != address(0), "bad sig");
        return a;
    }
}
