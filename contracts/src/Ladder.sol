// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Breakpoint Ladder
/// @notice Real bounties on elliptic-curve discrete logs that nobody was given.
/// Each rung is a SMALL curve y^2 = x^3 + b (mod p), a = 0. b = 7 has the same equation as secp256k1,
/// b = 3 as BN254 G1, b = 4 as BLS12-381 G1 (equation family only; these are toy-sized curves that
/// measure compute and algorithms, they say nothing about the security of the real curves).
/// G and Q are derived on-chain from a public seed by try-and-increment, so nobody was given k with
/// k*G = Q and the deployer could not choose Q. Solvers commit, wait MIN_COMMIT_AGE, then reveal k to claim.
/// Native value is HBAR on Hedera (tinybar inside the EVM).
contract Ladder {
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

    struct Commit {
        bytes32 commitment;
        uint64 at;
    }

    bytes32 public constant SEED = keccak256("Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06");
    uint256 public constant MIN_COMMIT_AGE = 10; // seconds

    address public immutable owner;
    Rung[] internal rungs;
    mapping(uint256 => uint256) public cofactor; // 1, or 3 for b a perfect square (b = 4)
    mapping(uint256 => mapping(address => Commit)) public commits;
    bool private locked;

    event RungAdded(uint256 indexed rungId, uint256 p, uint256 n, uint256 b, uint256 gx, uint256 gy, uint256 qx, uint256 qy);
    event Funded(uint256 indexed rungId, address indexed from, uint256 amount, uint256 total);
    event Committed(uint256 indexed rungId, address indexed solver, bytes32 commitment);
    event Solved(uint256 indexed rungId, address indexed solver, uint256 k, uint256 bounty, uint64 secondsOpen);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier nonReentrant() {
        require(!locked, "reentrant");
        locked = true;
        _;
        locked = false;
    }

    constructor() {
        owner = msg.sender;
    }

    // ------------------------------------------------------------------ ladder

    function addRung(uint256 p, uint256 n, uint256 b) external onlyOwner returns (uint256 rungId) {
        require(p > 3 && p < (1 << 128) && p % 12 == 7, "bad p");
        require(n > 1 && n < (1 << 128) && b > 0 && b < p, "bad n/b");
        rungId = rungs.length;
        (uint256 gx, uint256 gy) = hashToCurve(rungId, "G", p, b);
        (uint256 qx, uint256 qy) = hashToCurve(rungId, "Q", p, b);
        uint256 h = 1;
        if (!_isInfinity(n, gx, gy, p) || !_isInfinity(n, qx, qy, p)) {
            // b a perfect square => rational 3-torsion; use the prime subgroup of index 3.
            h = 3;
            (gx, gy) = _mulAffine(3, gx, gy, p);
            (qx, qy) = _mulAffine(3, qx, qy, p);
            require(_isInfinity(n, gx, gy, p), "n*G != O");
        }
        require(_isInfinity(n, qx, qy, p), "n*Q != O");
        cofactor[rungId] = h;
        rungs.push(Rung(p, n, b, gx, gy, qx, qy, 0, uint64(block.timestamp), 0, address(0), 0));
        emit RungAdded(rungId, p, n, b, gx, gy, qx, qy);
    }

    function fund(uint256 rungId) external payable {
        require(rungId < rungs.length, "no rung");
        Rung storage r = rungs[rungId];
        require(r.solver == address(0), "solved");
        r.bounty += msg.value;
        emit Funded(rungId, msg.sender, msg.value, r.bounty);
    }

    function commit(uint256 rungId, bytes32 commitment) external {
        require(rungId < rungs.length, "no rung");
        require(rungs[rungId].solver == address(0), "solved");
        commits[rungId][msg.sender] = Commit(commitment, uint64(block.timestamp));
        emit Committed(rungId, msg.sender, commitment);
    }

    function reveal(uint256 rungId, uint256 k, bytes32 salt) external nonReentrant {
        require(rungId < rungs.length, "no rung");
        Rung storage r = rungs[rungId];
        require(r.solver == address(0), "solved");
        Commit memory c = commits[rungId][msg.sender];
        require(c.at != 0, "no commit");
        require(block.timestamp >= uint256(c.at) + MIN_COMMIT_AGE, "commit too young");
        require(keccak256(abi.encode(rungId, k, msg.sender, salt)) == c.commitment, "bad commitment");
        require(verify(rungId, k), "wrong k");

        // effects
        uint256 amount = r.bounty;
        r.solver = msg.sender;
        r.k = k;
        r.solvedAt = uint64(block.timestamp);
        delete commits[rungId][msg.sender];
        uint64 secondsOpen = uint64(block.timestamp) - r.openedAt;
        emit Solved(rungId, msg.sender, k, amount, secondsOpen);

        // interaction
        if (amount > 0) {
            (bool ok,) = payable(msg.sender).call{value: amount}("");
            require(ok, "payout failed");
        }
    }

    // ------------------------------------------------------------------ views

    function rungCount() external view returns (uint256) {
        return rungs.length;
    }

    function getRung(uint256 rungId) external view returns (Rung memory) {
        return rungs[rungId];
    }

    /// @notice true iff k*G == Q on this rung (0 < k < n).
    function verify(uint256 rungId, uint256 k) public view returns (bool) {
        Rung storage r = rungs[rungId];
        if (k == 0 || k >= r.n) return false;
        (uint256 x, uint256 y) = _mulAffine(k, r.gx, r.gy, r.p);
        return x == r.qx && y == r.qy;
    }

    /// @notice commitment helper (same as keccak256(abi.encode(rungId, k, solver, salt))).
    function commitmentFor(uint256 rungId, uint256 k, address solver, bytes32 salt) external pure returns (bytes32) {
        return keccak256(abi.encode(rungId, k, solver, salt));
    }

    /// @notice Try-and-increment: x = keccak256(SEED, rungId, tag, ctr) mod p until x^3+b is a square; even y.
    /// (Before cofactor clearing; see addRung.)
    function hashToCurve(uint256 rungId, bytes1 tag, uint256 p, uint256 b) public view returns (uint256 x, uint256 y) {
        for (uint256 ctr = 0; ; ctr++) {
            x = uint256(keccak256(abi.encodePacked(SEED, rungId, tag, ctr))) % p;
            uint256 rhs = addmod(mulmod(mulmod(x, x, p), x, p), b, p);
            y = _modexp(rhs, (p + 1) / 4, p);
            if (mulmod(y, y, p) == rhs) {
                if (y & 1 == 1) y = p - y;
                return (x, y);
            }
        }
    }

    /// @notice scalar multiplication on y^2 = x^3 + b (mod p); returns (0,0) for infinity.
    function ecMul(uint256 k, uint256 x, uint256 y, uint256 p) external view returns (uint256, uint256) {
        return _mulAffine(k, x, y, p);
    }

    // ------------------------------------------------------------------ EC math (Jacobian, a = 0)

    function _modexp(uint256 base, uint256 e, uint256 m) internal view returns (uint256 r) {
        assembly {
            let ptr := mload(0x40)
            mstore(ptr, 0x20)
            mstore(add(ptr, 0x20), 0x20)
            mstore(add(ptr, 0x40), 0x20)
            mstore(add(ptr, 0x60), base)
            mstore(add(ptr, 0x80), e)
            mstore(add(ptr, 0xa0), m)
            if iszero(staticcall(gas(), 0x05, ptr, 0xc0, ptr, 0x20)) { revert(0, 0) }
            r := mload(ptr)
        }
    }

    function _double(uint256 X, uint256 Y, uint256 Z, uint256 p) internal pure returns (uint256, uint256, uint256) {
        if (Z == 0 || Y == 0) return (0, 1, 0);
        uint256 A = mulmod(X, X, p);
        uint256 B = mulmod(Y, Y, p);
        uint256 C = mulmod(B, B, p);
        uint256 t = addmod(X, B, p);
        uint256 D = mulmod(2, addmod(mulmod(t, t, p), p - addmod(A, C, p), p), p);
        uint256 E = mulmod(3, A, p);
        uint256 X3 = addmod(mulmod(E, E, p), p - mulmod(2, D, p), p);
        uint256 Y3 = addmod(mulmod(E, addmod(D, p - X3, p), p), p - mulmod(8, C, p), p);
        uint256 Z3 = mulmod(mulmod(2, Y, p), Z, p);
        return (X3, Y3, Z3);
    }

    /// Jacobian (X,Y,Z) + affine (x2,y2)
    function _addMixed(uint256 X, uint256 Y, uint256 Z, uint256 x2, uint256 y2, uint256 p)
        internal
        pure
        returns (uint256, uint256, uint256)
    {
        if (Z == 0) return (x2, y2, 1);
        uint256 ZZ = mulmod(Z, Z, p);
        uint256 U2 = mulmod(x2, ZZ, p);
        uint256 S2 = mulmod(y2, mulmod(Z, ZZ, p), p);
        if (U2 == X) {
            if (S2 == Y) return _double(X, Y, Z, p);
            return (0, 1, 0);
        }
        uint256 H = addmod(U2, p - X, p);
        uint256 R = addmod(S2, p - Y, p);
        uint256 HH = mulmod(H, H, p);
        uint256 HHH = mulmod(H, HH, p);
        uint256 V = mulmod(X, HH, p);
        uint256 X3 = addmod(addmod(mulmod(R, R, p), p - HHH, p), p - mulmod(2, V, p), p);
        uint256 Y3 = addmod(mulmod(R, addmod(V, p - X3, p), p), p - mulmod(Y, HHH, p), p);
        uint256 Z3 = mulmod(Z, H, p);
        return (X3, Y3, Z3);
    }

    function _mulJac(uint256 k, uint256 x, uint256 y, uint256 p) internal pure returns (uint256 X, uint256 Y, uint256 Z) {
        (X, Y, Z) = (0, 1, 0);
        if (k == 0) return (X, Y, Z);
        uint256 i = 255;
        while ((k >> i) & 1 == 0) i--;
        for (;;) {
            (X, Y, Z) = _double(X, Y, Z, p);
            if ((k >> i) & 1 == 1) (X, Y, Z) = _addMixed(X, Y, Z, x, y, p);
            if (i == 0) break;
            i--;
        }
    }

    function _mulAffine(uint256 k, uint256 x, uint256 y, uint256 p) internal view returns (uint256, uint256) {
        (uint256 X, uint256 Y, uint256 Z) = _mulJac(k, x, y, p);
        if (Z == 0) return (0, 0);
        uint256 zi = _modexp(Z, p - 2, p);
        uint256 zi2 = mulmod(zi, zi, p);
        return (mulmod(X, zi2, p), mulmod(Y, mulmod(zi2, zi, p), p));
    }

    function _isInfinity(uint256 k, uint256 x, uint256 y, uint256 p) internal pure returns (bool) {
        (,, uint256 Z) = _mulJac(k, x, y, p);
        return Z == 0;
    }
}
