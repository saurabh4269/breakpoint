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

    /// Packed storage (all curve values are < 2^128); getRung() returns the full Rung struct.
    struct Packed {
        uint256 pn; // p << 128 | n
        uint256 g; // gx << 128 | gy
        uint256 q; // qx << 128 | qy
        uint256 meta; // b << 128 | openedAt << 64 | solvedAt
        uint256 bounty;
        address solver;
        uint256 k;
    }

    address public immutable owner;
    Packed[] internal rungs;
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

    /// @notice Adds a rung. Payable: any value sent becomes its first bounty (saves a tx on Hedera).
    function addRung(uint256 p, uint256 n, uint256 b) external payable onlyOwner returns (uint256 rungId) {
        require(p > 3 && p < (1 << 128) && p % 12 == 7, "bad p");
        require(n > 1 && n < (1 << 128) && b > 0 && b < (1 << 64) && b < p, "bad n/b");
        rungId = rungs.length;
        (uint256 gx, uint256 gy) = hashToCurve(rungId, "G", p, b);
        (uint256 qx, uint256 qy) = hashToCurve(rungId, "Q", p, b);
        if (_cofactorOf(b) == 3) {
            // b a perfect square => (0, sqrt b) has order 3; use the prime subgroup of index 3.
            (gx, gy) = _mulAffine(3, gx, gy, p);
            (qx, qy) = _mulAffine(3, qx, qy, p);
        }
        // n*G = O with n prime and n > 4 sqrt(p) proves #<G> = n and (cofactor 1) #E = n, so Q is in <G>.
        require(n * n > 16 * p, "n too small");
        require(_isInfinity(n, gx, gy, p), "n*G != O");
        rungs.push(Packed((p << 128) | n, (gx << 128) | gy, (qx << 128) | qy, (b << 128) | (block.timestamp << 64), msg.value, address(0), 0));
        emit RungAdded(rungId, p, n, b, gx, gy, qx, qy);
        if (msg.value > 0) emit Funded(rungId, msg.sender, msg.value, msg.value);
    }

    /// @notice 3 if b is a perfect square (then 3 | #E), else 1.
    function cofactor(uint256 rungId) external view returns (uint256) {
        return _cofactorOf(rungs[rungId].meta >> 128);
    }

    function _cofactorOf(uint256 b) internal pure returns (uint256) {
        uint256 r = _isqrt(b);
        return r * r == b ? 3 : 1;
    }

    function _isqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        y = x;
        uint256 z = (x + 1) / 2;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }

    function fund(uint256 rungId) external payable {
        require(rungId < rungs.length, "no rung");
        Packed storage r = rungs[rungId];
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
        Packed storage r = rungs[rungId];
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
        uint256 meta = r.meta;
        uint64 openedAt = uint64(meta >> 64);
        r.meta = meta | block.timestamp;
        delete commits[rungId][msg.sender];
        uint64 secondsOpen = uint64(block.timestamp) - openedAt;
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

    function getRung(uint256 rungId) external view returns (Rung memory r) {
        Packed storage s = rungs[rungId];
        uint256 M = type(uint128).max;
        r.p = s.pn >> 128;
        r.n = s.pn & M;
        r.gx = s.g >> 128;
        r.gy = s.g & M;
        r.qx = s.q >> 128;
        r.qy = s.q & M;
        r.b = s.meta >> 128;
        r.openedAt = uint64(s.meta >> 64);
        r.solvedAt = uint64(s.meta);
        r.bounty = s.bounty;
        r.solver = s.solver;
        r.k = s.k;
    }

    /// @notice true iff k*G == Q on this rung (0 < k < n).
    function verify(uint256 rungId, uint256 k) public view returns (bool) {
        Packed storage s = rungs[rungId];
        uint256 M = type(uint128).max;
        uint256 p = s.pn >> 128;
        if (k == 0 || k >= (s.pn & M)) return false;
        (uint256 x, uint256 y) = _mulAffine(k, s.g >> 128, s.g & M, p);
        return x == (s.q >> 128) && y == (s.q & M);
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
