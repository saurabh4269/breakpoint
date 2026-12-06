#!/usr/bin/env python3
"""Breakpoint solver agent.

Reads the Ladder (contracts/deployments/hedera-testnet.json + contracts/abi/Ladder.json) over
Hedera JSON-RPC, picks the cheapest open rung within --max-bits, solves the discrete log with a
generic algorithm (solver/ecdlp.py), commits, waits >= 12 s, reveals and collects the bounty.
Prints one JSON line per event. `ops` is the real number of group operations the solver used.

The rungs are small toy curves (same equation family as secp256k1 / BN254 / BLS12-381 only).
Breaking one measures compute and algorithms; it says nothing about the real curves.

  solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 \
      --strategy bsgs --max-bits 40 --once
"""
import argparse
import json
import math
import os
import secrets
import sys
import time

import requests
from eth_abi import decode, encode
from eth_account import Account
from eth_utils import keccak, to_checksum_address

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import ecdlp  # noqa: E402

RPC = os.environ.get("HEDERA_RPC", "https://testnet.hashio.io/api")
HASHSCAN = "https://hashscan.io/testnet"
CHAIN_ID = 296
WAIT_AFTER_COMMIT = 12
RUNG_TYPES = ["uint256"] * 8 + ["uint64", "uint64", "address", "uint256"]
RUNG_KEYS = ["p", "n", "b", "gx", "gy", "qx", "qy", "bounty", "openedAt", "solvedAt", "solver", "k"]


def load_env(path):
    env = {}
    if os.path.exists(path):
        for line in open(path):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.split("#")[0].strip().strip('"').strip("'")
    return env


def emit(obj, log=None):
    obj = {"ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), **obj}
    line = json.dumps(obj)
    print(line, flush=True)
    if log:
        with open(log, "a") as f:
            f.write(line + "\n")


def rpc(method, params):
    for attempt in range(6):
        try:
            r = requests.post(RPC, json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, timeout=60)
            j = r.json()
            if "error" in j:
                raise RuntimeError(f"{method}: {j['error']}")
            return j["result"]
        except (requests.RequestException, ValueError):
            if attempt == 5:
                raise
            time.sleep(2 + attempt * 2)


def selector(sig):
    return keccak(text=sig)[:4]


def call(to, data):
    return bytes.fromhex(rpc("eth_call", [{"to": to, "data": "0x" + data.hex()}, "latest"])[2:])


def rung_count(addr):
    return decode(["uint256"], call(addr, selector("rungCount()")))[0]


def get_rung(addr, rid):
    out = call(addr, selector("getRung(uint256)") + encode(["uint256"], [rid]))
    vals = decode(["(" + ",".join(RUNG_TYPES) + ")"], out)[0]
    return dict(zip(RUNG_KEYS, vals))


def send_tx(acct, to, data, value=0):
    tx = {"from": acct.address, "to": to, "data": "0x" + data.hex(), "value": hex(value)}
    gas = int(rpc("eth_estimateGas", [tx]), 16)
    gas_price = int(rpc("eth_gasPrice", []), 16)
    nonce = int(rpc("eth_getTransactionCount", [acct.address, "pending"]), 16)
    signed = acct.sign_transaction({"to": to, "data": data, "value": value, "gas": gas * 115 // 100,
                                    "gasPrice": gas_price, "nonce": nonce, "chainId": CHAIN_ID})
    raw = getattr(signed, "raw_transaction", None) or signed.rawTransaction
    h = rpc("eth_sendRawTransaction", ["0x" + raw.hex().removeprefix("0x")])
    for _ in range(90):
        rc = rpc("eth_getTransactionReceipt", [h])
        if rc:
            if int(rc["status"], 16) != 1:
                raise RuntimeError(f"tx reverted {h}")
            return h, rc
        time.sleep(2)
    raise RuntimeError(f"no receipt for {h}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--key-env", required=True)
    ap.add_argument("--name", default="solver")
    ap.add_argument("--strategy", choices=["bsgs", "rho"], default="rho")
    ap.add_argument("--max-bits", type=int, default=48)
    ap.add_argument("--rung", type=int, help="force a specific rungId")
    ap.add_argument("--once", action="store_true", help="solve one rung and exit")
    ap.add_argument("--hardware", default="Apple Silicon laptop, 1 CPU core, Python")
    ap.add_argument("--deployment", default=os.path.join(ROOT, "contracts/deployments/hedera-testnet.json"))
    ap.add_argument("--log", default=os.path.join(HERE, "runs.jsonl"), help="append solved events here")
    args = ap.parse_args()
    if args.max_bits > 52:
        sys.exit("refusing --max-bits > 52 on a laptop (use a remote machine for bigger rungs)")

    env = {**load_env(os.path.join(ROOT, ".env")), **os.environ}
    key = env.get(args.key_env)
    if not key:
        sys.exit(f"missing {args.key_env}")
    acct = Account.from_key(key if key.startswith("0x") else "0x" + key)
    dep = json.load(open(args.deployment))
    addr = to_checksum_address(dep["address"])
    bits_of = {r["rungId"]: r["bits"] for r in dep["rungs"]}
    emit({"event": "start", "solver": args.name, "address": acct.address, "strategy": args.strategy,
          "maxBits": args.max_bits, "ladder": addr})

    while True:
        count = rung_count(addr)
        open_rungs = []
        for rid in range(count):
            if args.rung is not None and rid != args.rung:
                continue
            r = get_rung(addr, rid)
            bits = bits_of.get(rid, r["p"].bit_length())
            if int(r["solver"], 16) == 0 and bits <= args.max_bits:
                open_rungs.append((r["n"], rid, bits, r))
        if not open_rungs:
            emit({"event": "idle", "solver": args.name, "reason": f"no open rung within {args.max_bits} bits"})
            return
        open_rungs.sort(key=lambda t: t[0])
        n, rid, bits, r = open_rungs[0]
        exp = ecdlp.expected_ops(n)
        emit({"event": "picked", "solver": args.name, "rungId": rid, "bits": bits, "b": r["b"],
              "bountyTinybar": r["bounty"], "expectedOps": round(exp), "expectedWorkBits": round(math.log2(exp), 2)})

        res = ecdlp.solve(r["p"], r["n"], r["b"], r["gx"], r["gy"], r["qx"], r["qy"], strategy=args.strategy)
        # k stays private until the reveal is confirmed on-chain (printing it here would let anyone reading the log front-run the commit).
        solved = {"event": "solvedLocally", "solver": args.name, "rungId": rid, "bits": bits,
                  **{key: val for key, val in res.as_dict().items() if key != "k"},
                  "observedWorkBits": round(math.log2(max(res.ops, 1)), 2), "expectedOps": round(exp),
                  "hardware": args.hardware}
        emit(solved)

        salt = secrets.token_bytes(32)
        commitment = keccak(encode(["uint256", "uint256", "address", "bytes32"], [rid, res.k, acct.address, salt]))
        h1, _ = send_tx(acct, addr, selector("commit(uint256,bytes32)") + encode(["uint256", "bytes32"], [rid, commitment]))
        emit({"event": "committed", "solver": args.name, "rungId": rid, "commitment": "0x" + commitment.hex(),
              "tx": h1, "link": f"{HASHSCAN}/tx/{h1}"})
        time.sleep(WAIT_AFTER_COMMIT)

        data = selector("reveal(uint256,uint256,bytes32)") + encode(["uint256", "uint256", "bytes32"], [rid, res.k, salt])
        for attempt in range(10):
            if int(get_rung(addr, rid)["solver"], 16) != 0:
                emit({"event": "lost", "solver": args.name, "rungId": rid, "reason": "someone else revealed first"})
                break
            try:
                h2, rc = send_tx(acct, addr, data)
                emit({"event": "revealed", "solver": args.name, "address": acct.address, "rungId": rid, "bits": bits,
                      "k": str(res.k), "ops": res.ops, "seconds": solved["seconds"], "hashrate": solved["hashrate"],
                      "strategy": args.strategy, "expectedOps": round(exp), "observedWorkBits": solved["observedWorkBits"],
                      "bountyTinybar": r["bounty"], "commitTx": h1, "revealTx": h2, "gasUsed": int(rc["gasUsed"], 16),
                      "hardware": args.hardware, "link": f"{HASHSCAN}/tx/{h2}"}, log=args.log)
                break
            except RuntimeError as e:
                if "too young" in str(e) or "estimate" in str(e).lower() or "revert" in str(e).lower():
                    time.sleep(3)
                    continue
                raise
        if args.once or args.rung is not None:
            return


if __name__ == "__main__":
    main()
