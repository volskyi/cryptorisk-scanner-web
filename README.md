# CryptoRisk Scanner

Browser-only risk score for a stablecoin wallet. No backend, no accounts, nothing is sent to a server of ours:
the page queries public chain APIs directly and scores the address on the client.

Covers USDC/USDT on Ethereum, Base, Arbitrum, Polygon, BSC, Tron, Solana and TON, plus native ETH and BTC.
Signals: sanctions screening (on-chain oracle plus a bundled OFAC address subset), account age, activity pattern,
transaction volume and counterparty diversity.

## Run

    npx http-server . -p 8080

Open http://localhost:8080. `business.html` is a design mock-up of a possible paid tier; it is not a live service.

## Notes

- Public RPCs and free API tiers only; heavy use will be rate-limited.
- A score is a heuristic, not compliance advice.
