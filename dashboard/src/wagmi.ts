import { createConfig, http, injected } from 'wagmi'
import { defineChain } from 'viem'

export const botTestnet = defineChain({
  id: 968,
  name: 'BOT Chain Testnet',
  nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.bohr.life'] },
    public: { http: ['https://rpc.bohr.life'] },
  },
  blockExplorers: {
    default: { name: 'Blockscout', url: 'https://scan.bohr.life' },
  },
})

export const botMainnet = defineChain({
  id: 677,
  name: 'BOT Chain Mainnet',
  nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.botchain.ai'] },
    public: { http: ['https://rpc.botchain.ai'] },
  },
  blockExplorers: {
    default: { name: 'Blockscout', url: 'https://scan.botchain.ai' },
  },
})

export const config = createConfig({
  chains: [botTestnet, botMainnet],
  connectors: [injected()],
  transports: {
    [botTestnet.id]: http(),
    [botMainnet.id]: http(),
  },
})
