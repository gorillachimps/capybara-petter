// Everything that is specific to Capybara Petter lives here.

export const APP_NAME = 'Capybara Petter';
export const APP_URL = 'https://capybara-petter.vercel.app/';

export const CONTRACT = '0xe09C6b3A7390Fc24A3E07AcEF9C31AaDb883a9Ba';
export const BUILDER_CODE = 'bc_4j84s978';

export const CHAIN_ID = '0x2105'; // Base mainnet, 8453
export const EXPLORER = 'https://basescan.org';
export const RPC_URLS = [
  'https://mainnet.base.org',
  'https://base-rpc.publicnode.com',
  'https://1rpc.io/base',
];

// A paymaster that covers gas for wallets that support one (EIP-5792), such as a proxy in front of a Coinbase
// Developer Platform endpoint. While this is empty players pay their own gas, usually well under a cent.
export const PAYMASTER_URL = '';

// Function selectors and the event topic of CapybaraPetter.sol
export const FN = {
  total: '0x987eae8f', // totalPets()
  countOf: '0x3f1b84d1', // petterPets(address)
  nameOf: '0xdd45d391', // petterNames(address)
  pet: '0x8c3b013d', // petCapybara()
  top: '0x27a18f55', // topPetter()
  setName: '0xe30bd1a8', // setPetterName(string)
};
export const PET_TOPIC = '0x876e4bc62fa1cbbd911754a07d57544f14e8726ba4c424359bc2b51a1ddec3c6';

// Everyone who had petted the capybara by this block. Visitors only search the blocks after it, so run
// `npm run roster` now and then to bring it up to date.
export const ROSTER = {
  block: 75187910, // 25 December 2026
  addresses: [
    '0x549063dd3380440e2c92c9709a49b616237c0e28',
    '0x683b067b7359ebcb3661336f1d72cd9d5798f524',
    '0x6bd7a2443bcf663a7fcbe1b36f219797ad63e96a',
    '0x785a2bdbed3033d3faabe265786f51763d7fba35',
  ],
};

export const MILESTONES = [1, 10, 50, 100, 500, 1000];
export const NAME_BYTES = 32;

// localStorage keys. Changing one loses people's streaks, so don't.
export const STORE = {
  theme: 'capy_theme',
  sound: 'capy_sound',
  roster: 'capy_index_v2',
  streak: (address) => `capy_streak_${address.toLowerCase()}`,
  prompted: 'capy_add_prompted',
  wallet: 'capy_wallet',
};
