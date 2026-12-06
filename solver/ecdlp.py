#!/usr/bin/env python3
"""Generic ECDLP solvers for the Breakpoint ladder (stdlib only).

Curves: y^2 = x^3 + b (mod p), a = 0, prime subgroup order n. Small toy curves only.
Both solvers count group operations (`ops`, one point addition or doubling each) honestly,
because the underwriter compares observed work with the generic cost sqrt(pi*n/4).

  bsgs: baby-step giant-step, deterministic, ~2*sqrt(n) ops worst case, sqrt(n) memory.
  rho:  Pollard rho, r-adding walk (32 partitions) with distinguished points,
        ~sqrt(pi*n/4) ops expected, tiny memory.

CLI: python3 ecdlp.py <p> <n> <b> <gx> <gy> <qx> <qy> [bsgs|rho]
"""
import math
import random
import sys
import time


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


def ec_neg(P, p):
    return None if P is None else (P[0], (-P[1]) % p)


def ec_mul(k, P, p):
    R = None
    while k:
        if k & 1:
            R = ec_add(R, P, p)
        P = ec_add(P, P, p)
        k >>= 1
    return R


class Result:
    def __init__(self, k, ops, seconds, strategy):
        self.k, self.ops, self.seconds, self.strategy = k, ops, seconds, strategy

    def as_dict(self):
        return {"k": str(self.k), "ops": self.ops, "seconds": round(self.seconds, 3),
                "hashrate": round(self.ops / self.seconds) if self.seconds > 0 else None,
                "strategy": self.strategy}


def bsgs(p, n, G, Q):
    """k with k*G = Q. Baby steps j*G (j < m), giant steps Q - i*m*G."""
    t0 = time.time()
    m = math.isqrt(n) + 1
    ops = 0
    table = {}
    P = None
    for j in range(m):
        if P is not None:
            table.setdefault(P, j)
        elif j == 0:
            pass
        P = ec_add(P, G, p)
        ops += 1
    # table maps j*G -> j for 1 <= j < m (j = 0 is infinity, handled below)
    mG_neg = ec_neg(ec_mul(m, G, p), p)
    ops += 2 * m.bit_length()  # cost of the one scalar multiplication
    Y = Q
    for i in range(m + 1):
        if Y is None:
            k = (i * m) % n
            return Result(k, ops, time.time() - t0, "bsgs")
        j = table.get(Y)
        if j is not None:
            k = (i * m + j) % n
            return Result(k, ops, time.time() - t0, "bsgs")
        Y = ec_add(Y, mG_neg, p)
        ops += 1
    raise RuntimeError("bsgs: no solution (is Q in <G>?)")


def rho(p, n, G, Q, seed=None, partitions=32):
    """Pollard rho with an r-adding walk and distinguished points."""
    t0 = time.time()
    rng = random.Random(seed)
    ops = 0
    steps = []
    for _ in range(partitions):
        a, b = rng.randrange(n), rng.randrange(n)
        R = ec_add(ec_mul(a, G, p), ec_mul(b, Q, p), p)
        ops += 4 * n.bit_length()
        steps.append((a, b, R))
    # distinguished: low `dbits` bits of x are zero; aim for ~2^(log2(sqrt n)/2) steps per walk
    dbits = max(4, int(math.log2(math.isqrt(n))) // 2 - 2)
    dmask = (1 << dbits) - 1
    maxwalk = 20 << dbits
    seen = {}
    # new walks start from start_{i+1} = start_i + T (one group op instead of a scalar mult)
    ta, tb = rng.randrange(1, n), rng.randrange(1, n)
    T = ec_add(ec_mul(ta, G, p), ec_mul(tb, Q, p), p)
    sa0, sb0 = rng.randrange(1, n), rng.randrange(1, n)
    start = ec_add(ec_mul(sa0, G, p), ec_mul(sb0, Q, p), p)
    ops += 8 * n.bit_length()
    while True:
        start = ec_add(start, T, p)
        sa0, sb0 = (sa0 + ta) % n, (sb0 + tb) % n
        ops += 1
        X, a, b = start, sa0, sb0
        for _ in range(maxwalk):
            if X is None:
                break
            if X[0] & dmask == 0:
                prev = seen.get(X)
                if prev is not None and prev[1] != b:
                    a2, b2 = prev
                    k = (a2 - a) * pow(b - b2, -1, n) % n
                    if ec_mul(k, G, p) == Q:
                        return Result(k, ops, time.time() - t0, "rho")
                seen[X] = (a, b)
                break
            sa, sb, S = steps[X[0] % partitions]
            X = ec_add(X, S, p)
            a = (a + sa) % n
            b = (b + sb) % n
            ops += 1


def solve(p, n, b, gx, gy, qx, qy, strategy="rho"):
    G, Q = (gx, gy), (qx, qy)
    assert (gy * gy - gx ** 3 - b) % p == 0 and (qy * qy - qx ** 3 - b) % p == 0
    res = bsgs(p, n, G, Q) if strategy == "bsgs" else rho(p, n, G, Q)
    assert ec_mul(res.k, G, p) == Q, "solver returned a wrong k"
    return res


def expected_ops(n):
    return math.sqrt(math.pi * n / 4)


if __name__ == "__main__":
    import json
    a = sys.argv[1:]
    if len(a) < 7:
        print(__doc__)
        sys.exit(1)
    nums = [int(x) for x in a[:7]]
    r = solve(*nums, strategy=a[7] if len(a) > 7 else "rho")
    print(json.dumps(r.as_dict()))
