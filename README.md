# Capybara Petter

Pet the capybara on Base. Every pet is one transaction, the contract keeps count, and whoever has petted it most is the Top Petter.

**Play:** [capybara-petter.vercel.app](https://capybara-petter.vercel.app/)<br>
**Contract:** [`0xe09C6b3A7390Fc24A3E07AcEF9C31AaDb883a9Ba`](https://basescan.org/address/0xe09C6b3A7390Fc24A3E07AcEF9C31AaDb883a9Ba#code) on Base

![A painted capybara beside a pond with three yuzu stacked on its head](og-image.jpg)

## What's in it

- A capybara you can stroke for as long as you like, for free. It leans into your hand, shuts its eyes and purrs.
- A pet that counts drops a yuzu on its head. Stack too many and they go for a swim.
- By day it sits beside a pond, by night it bathes in front of Mount Fuji. That follows your device until you pick one.
- The three top petters bathe with yuzu on their heads, in proportion to their pets. Everyone else is listed below them, by the name they saved onchain, their Basename, or their address.
- A bath card with your rank, a day streak kept on your device, and stamps at 1, 10, 50, 100, 500 and 1,000 pets.
- Any browser wallet, the Coinbase smart wallet (nothing to install), and the built-in wallet inside Farcaster apps.
- Works with a keyboard and a screen reader, respects reduced motion, and has no tracking or cookies.

## How it works

There is no framework, no build step and no CDN: `index.html`, one stylesheet, and ES modules in `js/`.

| File | What it does |
| --- | --- |
| `config.js` | Contract, builder code, RPCs, the roster of petters |
| `app.js` | The page itself |
| `scene.js` | The WebGL painting: water, steam, breathing, and fur that gives way under your hand |
| `sound.js` | Pats, plops and the purr, all synthesised |
| `theme.js` | Picks day or night before the first paint |
| `base.js` | Reads from Base through Multicall3, falling back across three public RPCs |
| `wallet.js` | Finds wallets (EIP-6963), connects, sends |
| `farcaster.js` | Farcaster Mini App features, loaded only inside a Farcaster app |
| `petters.js`, `ranking.js` | Who plays, and in what order |
| `abi.js` | The few ABI shapes needed, Keccak-256, namehash |

**Finding petters.** The contract has no list of petters, only a total. The page starts from the roster in `config.js` and goes looking only when the known pets don't add up to that total. Base makes five blocks a second, too many to read them all, so it halves the time since the roster again and again, dropping every half in which the total didn't change. The work depends on how many pets are new, not on how old the roster is. `npm run roster` brings it up to date.

**Attribution.** Every transaction carries the builder code `bc_4j84s978` as an [ERC-8021](https://www.erc8021.com/) suffix. Wallets that support the EIP-5792 `dataSuffix` capability attach it themselves; for the rest it is appended to the call data.

**Gas.** Petters pay their own, usually well under a cent. To cover it for them, set `PAYMASTER_URL` in `config.js` to a paymaster that accepts this contract. Wallets that support the EIP-5792 `paymasterService` capability will then use it. The file is public, so put a proxy in front of an endpoint that contains a key.

**Art.** The two paintings were restored from the app's first icon and link preview, and the three bathers from the stickers in `capy-*.png`. `generate-images.html` and `generate-screenshots.html` drew the first version's images. They are kept for reference and not deployed.

## Working on it

Serve the folder with anything, for example:

```sh
python3 -m http.server 8000
```

Run the tests with Node 22 or newer. There is nothing to install:

```sh
npm test
```

Pushing to `main` deploys to Vercel.

## The contract

[`CapybaraPetter.sol`](CapybaraPetter.sol), Solidity 0.8.24. [`deploy.sh`](deploy.sh) deploys a copy of your own with Foundry.

```solidity
function petCapybara() external;
function setPetterName(string calldata name) external; // 1 to 32 bytes
function getPetterStats(address petter) external view returns (uint256 pets, string memory name, bool isTop);
```

## Licence

[MIT](LICENSE). The fonts, Mochiy Pop One and Zen Maru Gothic, are under the SIL Open Font License. The SDKs in [`vendor/`](vendor/README.md) keep their own licences.
