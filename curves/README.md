# Ladder curve parameters

`gen_params.py` (Python 3, stdlib only) regenerates `params.json` deterministically:

```
python3 curves/gen_params.py
```

Each rung is `y^2 = x^3 + b (mod p)` with `a = 0`:

- `b = 7` has the same equation as secp256k1, `b = 3` as BN254 G1, `b = 4` as BLS12-381 G1.
  Only the equation family (j-invariant 0) is shared. These are small toy curves; pairing-friendliness
  is not reproduced. Breaking a rung measures compute and algorithms, never a real curve.

Method:

1. `SEED = keccak256("Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06")`.
2. Start at `2^(bits-1) + (sha256(SEED || "|bits|b") mod 2^(bits-2))` and scan for the first prime
   `p ≡ 7 (mod 12)` (`p ≡ 3 mod 4` gives cheap square roots, `p ≡ 1 mod 3` makes CM work).
   Primality is Miller-Rabin.
3. CM method: Cornacchia solves `4p = t^2 + 3v^2`; the six twists of `y^2 = x^3 + b'` have orders
   `p + 1 - t'` for `t' ∈ {±t, ±(t+3v)/2, ±(t-3v)/2}`. The right one for our `b` is the candidate `N`
   with `N·P = O` for random points `P`.
4. Keep `p` when `n` is prime (cofactor 1), `n ≠ p`, and `n` has the same bit length as `p`.
   Exception: for `b = 4`, `(0, 2)` is always a point of order 3, so a prime-order curve is impossible.
   That rung uses the prime subgroup of index 3 (`#E = 3n`, `n` ≈ 38.6 bits) and multiplies the derived
   points by 3 (the contract does the same). BLS12-381 itself also uses a cofactor.
   For `b = 7` and `b = 3` only primes where `b` is a quadratic non-residue can give prime order; others are skipped.
6. Checks: `n` prime, `n·G = n·Q = O`, and `n > 4√p` so `n` is the only multiple of itself in the Hasse interval.
5. `G` and `Q` are derived on-chain by `Ladder.sol` (try-and-increment on
   `keccak256(abi.encodePacked(SEED, rungId, tag, ctr))`, `tag` = `"G"`/`"Q"`, even `y`), so nobody was
   given `k` with `k·G = Q` and the deployer could not choose `Q` (it chose only the curve, from this reproducible list). `params.json` repeats them for cross-checking;
   `keccak.py` is a pure-Python Keccak-256.
