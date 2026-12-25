#!/usr/bin/env bash
# Deploys CapybaraPetter.sol to Base with Foundry. The site already uses a deployed contract, so you only need
# this to run a copy of your own.
#
# First put the deployer's key into Foundry's encrypted keystore. This asks for the key and a password, so that
# neither ends up in your shell history:
#
#   cast wallet import deployer --interactive
#
# Then deploy, with the name you gave the account if it isn't "deployer":
#
#   ./deploy.sh [account]
#
# BASE_RPC_URL picks another RPC. With ETHERSCAN_API_KEY set, the source is verified on Basescan too.

set -euo pipefail
cd "$(dirname "$0")"

account="${1:-deployer}"
if [[ "$account" =~ ^(0x)?[0-9a-fA-F]{64}$ || "$account" == *" "* ]]; then
  echo "That looks like a private key or a seed phrase. Never pass those on the command line;" >&2
  echo "import the key with: cast wallet import deployer --interactive" >&2
  exit 1
fi

verify=()
api_key="${ETHERSCAN_API_KEY:-${BASESCAN_API_KEY:-}}"
if [[ -n "$api_key" ]]; then
  verify=(--verify --etherscan-api-key "$api_key")
fi

forge create CapybaraPetter.sol:CapybaraPetter \
  --chain base \
  --rpc-url "${BASE_RPC_URL:-https://mainnet.base.org}" \
  --account "$account" \
  --broadcast \
  "${verify[@]}"

echo "In js/config.js, set CONTRACT to the address above, ROSTER.block to its block, and empty ROSTER.addresses."
