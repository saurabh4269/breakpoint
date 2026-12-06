// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IBountyToken {
    function transfer(address to, uint256 amount) external returns (bool);
}

/// @notice One toy y² = x³ + 7 puzzle with a fixed ERC-20 bounty.
contract BitcoinRung {
    bytes32 private constant SEED = keccak256("Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06");
    uint256 public constant MIN_COMMIT_AGE = 10;

    uint256 private immutable rungId;
    uint256 private immutable p;
    uint256 private immutable n;
    uint256 private immutable b;
    uint256 private immutable gx;
    uint256 private immutable gy;
    uint256 private immutable qx;
    uint256 private immutable qy;
    IBountyToken private immutable token;
    uint256 private immutable bounty;

    struct Commit {
        bytes32 digest;
        uint64 at;
    }

    mapping(address => Commit) private commits;
    address public solver;

    event Claimed(address indexed solver, uint256 k, uint256 amount);

    error AlreadySolved();
    error NoCommitment();
    error CommitTooYoung();
    error BadCommitment();
    error WrongScalar();
    error PayoutFailed();

    constructor(uint256 id_, uint256 p_, uint256 n_, uint256 b_, address token_, uint256 bounty_) {
        require(p_ > 3 && p_ < 1 << 40 && p_ % 12 == 7, "invalid field");
        require(n_ > 1 && n_ < 1 << 40 && n_ * n_ > 16 * p_ && b_ == 7 && b_ < p_, "invalid curve");
        require(token_.code.length != 0 && bounty_ != 0, "invalid bounty");
        rungId = id_;
        p = p_;
        n = n_;
        b = b_;
        (gx, gy) = _hashToCurve(id_, "G", p_, b_);
        (qx, qy) = _hashToCurve(id_, "Q", p_, b_);
        (,, uint256 z) = _mulJac(n_, gx, gy, p_);
        require(z == 0, "invalid group order");
        token = IBountyToken(token_);
        bounty = bounty_;
    }

    function parameters() external view returns (
        uint256 id, uint256 prime, uint256 order, uint256 coefficient,
        uint256 generatorX, uint256 generatorY, uint256 targetX, uint256 targetY,
        address bountyToken, uint256 bountyAmount
    ) {
        return (rungId, p, n, b, gx, gy, qx, qy, address(token), bounty);
    }

    function commit(bytes32 digest) external {
        if (solver != address(0)) revert AlreadySolved();
        if (digest == bytes32(0)) revert BadCommitment();
        commits[msg.sender] = Commit(digest, uint64(block.timestamp));
    }

    function reveal(uint256 k, bytes32 salt) external {
        if (solver != address(0)) revert AlreadySolved();
        Commit memory entry = commits[msg.sender];
        if (entry.digest == bytes32(0)) revert NoCommitment();
        if (block.timestamp < uint256(entry.at) + MIN_COMMIT_AGE) revert CommitTooYoung();
        if (entry.digest != keccak256(abi.encode(rungId, k, msg.sender, salt))) revert BadCommitment();
        if (!verify(k)) revert WrongScalar();

        solver = msg.sender;
        delete commits[msg.sender];
        if (!token.transfer(msg.sender, bounty)) revert PayoutFailed();
        emit Claimed(msg.sender, k, bounty);
    }

    function verify(uint256 k) public view returns (bool) {
        if (k == 0 || k >= n) return false;
        (uint256 x, uint256 y, uint256 z) = _mulJac(k, gx, gy, p);
        if (z == 0) return false;
        uint256 z2 = mulmod(z, z, p);
        return x == mulmod(qx, z2, p) && y == mulmod(qy, mulmod(z2, z, p), p);
    }

    // Same seed, tags, encoding and even-root rule as Ladder.hashToCurve.
    function _hashToCurve(uint256 id, bytes1 tag, uint256 prime, uint256 coefficient)
        private view returns (uint256 x, uint256 y)
    {
        for (uint256 ctr = 0; ctr < 64; ++ctr) {
            x = uint256(keccak256(abi.encodePacked(SEED, id, tag, ctr))) % prime;
            uint256 rhs = addmod(mulmod(mulmod(x, x, prime), x, prime), coefficient, prime);
            y = _modexp(rhs, (prime + 1) / 4, prime);
            if (mulmod(y, y, prime) == rhs) {
                if (y & 1 == 1) y = prime - y;
                return (x, y);
            }
        }
        revert("hash-to-curve failed");
    }

    // Ladder Jacobian arithmetic for a = 0, with scalars bounded to 40 bits.
    function _modexp(uint256 base, uint256 e, uint256 m) private view returns (uint256 r) {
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

    function _double(uint256 X, uint256 Y, uint256 Z, uint256 p) private pure returns (uint256, uint256, uint256) {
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
        private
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

    function _mulJac(uint256 k, uint256 x, uint256 y, uint256 p) private pure returns (uint256 X, uint256 Y, uint256 Z) {
        (X, Y, Z) = (0, 1, 0);
        if (k == 0) return (X, Y, Z);
        uint256 i = 39;
        while ((k >> i) & 1 == 0) i--;
        for (;;) {
            (X, Y, Z) = _double(X, Y, Z, p);
            if ((k >> i) & 1 == 1) (X, Y, Z) = _addMixed(X, Y, Z, x, y, p);
            if (i == 0) break;
            i--;
        }
    }
}
