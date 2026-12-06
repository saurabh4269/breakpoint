#!/usr/bin/env python3
"""Deterministic parameter generator for the Breakpoint ladder (stdlib only).

Each rung is a short Weierstrass curve y^2 = x^3 + b over F_p (a = 0, j-invariant 0)
with prime group order n (cofactor 1). These are SMALL curves that share only the
equation family with secp256k1 (b=7), BN254 G1 (b=3) and BLS12-381 G1 (b=4). They
measure compute and algorithms; breaking them says nothing about the real curves.
Pairing-friendliness of BN254 / BLS12-381 is not reproduced.

Method (see curves/README.md):
  1. SEED = keccak256("Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06").
  2. start = 2^(bits-1) + (H mod 2^(bits-2)), H = int(sha256(SEED || "|bits|b"))
     scan upward for primes p with p = 7 (mod 12)  (p = 3 mod 4 and p = 1 mod 3).
  3. CM order: solve 4p = t^2 + 3v^2 (Cornacchia). The six possible orders of
     y^2 = x^3 + b' are p + 1 - t' for t' in {+-t, +-(t+3v)/2, +-(t-3v)/2}.
     For the given b we keep the candidate n that kills random points (n*P = O).
  4. Keep p only if n is prime, n != p, and n has the same bit length as p.
     Exception: b = 4 always has a rational 3-torsion point (0, 2), so those rungs
     use the prime subgroup of index 3 (#E = 3n) and G, Q are multiplied by 3.
  5. G and Q are derived exactly as Ladder.sol does it (try-and-increment from
     keccak256(abi.encodePacked(SEED, rungId, tag, ctr))) so anyone can cross-check.
     Nobody was given k with k*G = Q, and the deployer could not choose Q.

Usage: python3 curves/gen_params.py            # writes curves/params.json
"""
import hashlib
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keccak import keccak256  # noqa: E402

SEED_STR = "Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06"
SEED = keccak256(SEED_STR.encode())

# (bits, b) in rungId order. rungId = index.
RUNGS = [(32, 7), (36, 7), (40, 7), (44, 7), (48, 7), (52, 7), (40, 3), (40, 4),
         (56, 7), (64, 7), (72, 7), (80, 7), (96, 7), (112, 7), (128, 7)]
SHAPE = {7: "secp256k1-shaped", 3: "BN254-shaped", 4: "BLS12-381-shaped"}

# --- number theory -------------------------------------------------------------

_SMALL = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71]


def is_prime(n: int) -> bool:
    """Miller-Rabin. Deterministic bases for n < 3.3e24; extra fixed bases above that."""
    if n < 2:
        return False
    for q in _SMALL:
        if n % q == 0:
            return n == q
    d, s = n - 1, 0
    while d % 2 == 0:
        d //= 2
        s += 1
    bases = _SMALL[:13] + ([73, 79, 83, 89, 97, 101, 103, 107, 109, 113] if n >= 3317044064679887385961981 else [])
    for a in bases:
        x = pow(a, d, n)
        if x in (1, n - 1):
            continue
        for _ in range(s - 1):
            x = x * x % n
            if x == n - 1:
                break
        else:
            return False
    return True


def isqrt(n):
    import math
    return math.isqrt(n)


def sqrt_mod(a: int, p: int) -> int:
    """Square root mod p for p = 3 mod 4 (None if a is a non-residue)."""
    r = pow(a, (p + 1) // 4, p)
    return r if r * r % p == a % p else None


def cornacchia_4p(p: int):
    """Solve 4p = t^2 + 3 v^2 (p = 1 mod 3). Returns (t, v)."""
    # First solve x^2 + 3 y^2 = p by Cornacchia, then t = 2x, v = 2y.
    r0 = sqrt_mod(p - 3, p)  # sqrt(-3) mod p
    if r0 is None:
        return None
    if 2 * r0 > p:
        r0 = p - r0
    a, b = p, r0
    lim = isqrt(p)
    while b > lim:
        a, b = b, a % b
    rem = p - b * b
    if rem % 3:
        return None
    y2 = rem // 3
    y = isqrt(y2)
    if y * y != y2:
        return None
    return 2 * b, 2 * y


def order_candidates(p: int):
    t, v = cornacchia_4p(p)
    ts = {t, -t, (t + 3 * v) // 2, -(t + 3 * v) // 2, (t - 3 * v) // 2, -(t - 3 * v) // 2}
    return sorted(p + 1 - x for x in ts)

# --- curve arithmetic (affine, None = point at infinity) -----------------------


def ec_add(P, Q, p):
    if P is None:
        return Q
    if Q is None:
        return P
    x1, y1 = P
    x2, y2 = Q
    if x1 == x2:
        if (y1 + y2) % p == 0:
            return None
        lam = 3 * x1 * x1 * pow(2 * y1, -1, p) % p
    else:
        lam = (y2 - y1) * pow(x2 - x1, -1, p) % p
    x3 = (lam * lam - x1 - x2) % p
    return x3, (lam * (x1 - x3) - y1) % p


def ec_mul(k, P, p):
    R = None
    while k:
        if k & 1:
            R = ec_add(R, P, p)
        P = ec_add(P, P, p)
        k >>= 1
    return R


def random_point(p, b, rng):
    while True:
        x = rng.randrange(p)
        y = sqrt_mod((x * x * x + b) % p, p)
        if y is not None and y != 0:
            return x, y


def cofactor(b: int) -> int:
    """b a perfect square => (0, sqrt b) is a rational 3-torsion point, so 3 | #E.
    This is always the case for b = 4 (BLS12-381 shape; the real G1 also has a cofactor).
    For those rungs we use the prime-order subgroup of index 3."""
    r = isqrt(b)
    return 3 if r * r == b else 1


def curve_order(p, b, rng):
    """Return the prime subgroup order n (#E = h*n, h = cofactor(b)), or None."""
    h = cofactor(b)
    for N in order_candidates(p):
        if N % h or not is_prime(N // h):
            continue
        if all(ec_mul(N, random_point(p, b, rng), p) is None for _ in range(4)):
            return N // h
    return None

# --- nothing-up-my-sleeve points (mirrors Ladder.sol) --------------------------


def hash_to_curve(rung_id: int, tag: bytes, p: int, b: int):
    ctr = 0
    while True:
        h = keccak256(SEED + rung_id.to_bytes(32, "big") + tag + ctr.to_bytes(32, "big"))
        x = int.from_bytes(h, "big") % p
        rhs = (x * x * x + b) % p
        y = pow(rhs, (p + 1) // 4, p)
        if y * y % p == rhs:
            if y & 1:
                y = (p - y) % p
            return x, y, ctr
        ctr += 1


def find_rung(bits: int, b: int):
    h = int.from_bytes(hashlib.sha256(SEED + f"|{bits}|{b}".encode()).digest(), "big")
    start = (1 << (bits - 1)) + (h % (1 << (bits - 2)))
    rng = random.Random(int.from_bytes(SEED, "big") ^ bits ^ (b << 16))
    p = start + ((7 - start) % 12)
    while True:
        # b must be a non-residue for cofactor 1 (else (0, sqrt b) has order 3)
        if (cofactor(b) > 1 or pow(b, (p - 1) // 2, p) == p - 1) and is_prime(p):
            n = curve_order(p, b, rng)
            if n and n != p and (cofactor(b) > 1 or n.bit_length() == bits):
                return p, n
        p += 12


def main():
    out = {"seedString": SEED_STR, "seed": "0x" + SEED.hex(), "rungs": []}
    for rid, (bits, b) in enumerate(RUNGS):
        p, n = find_rung(bits, b)
        h = 1
        gx, gy, gc = hash_to_curve(rid, b"G", p, b)
        qx, qy, qc = hash_to_curve(rid, b"Q", p, b)
        if ec_mul(n, (gx, gy), p) is not None or ec_mul(n, (qx, qy), p) is not None:
            # cofactor clearing (only b = 4 here), mirrors Ladder.sol
            h = 3
            gx, gy = ec_mul(h, (gx, gy), p)
            qx, qy = ec_mul(h, (qx, qy), p)
        # h stays 1 if both derived points already lie in the order-n subgroup
        assert is_prime(n) and ec_mul(n, (gx, gy), p) is None and ec_mul(n, (qx, qy), p) is None
        assert n > 4 * (isqrt(p) + 1)  # only one multiple of n fits in the Hasse interval
        assert gx != qx
        out["rungs"].append({"rungId": rid, "bits": bits, "b": b, "shape": SHAPE[b],
                             "p": str(p), "n": str(n), "gx": str(gx), "gy": str(gy),
                             "qx": str(qx), "qy": str(qy), "cofactor": cofactor(b), "cofactorCleared": h > 1, "nBits": n.bit_length(),
                             "gCtr": gc, "qCtr": qc})
        print(f"rung {rid:2d}: {bits:3d}-bit b={b} p={p} n={n}", file=sys.stderr)
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "params.json")
    with open(path, "w") as f:
        json.dump(out, f, indent=2)
        f.write("\n")
    print(f"wrote {path}", file=sys.stderr)


if __name__ == "__main__":
    main()
