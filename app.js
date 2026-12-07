// ── CryptoRisk Scanner — app.js ──

(function () {
    'use strict';

    // ── State ──
    let currentNetwork = 'USDT';

    // ── DOM refs ──
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => document.querySelectorAll(s);
    const addressInput = $('#addressInput');
    const scanBtn = $('#scanBtn');
    const errorBox = $('#errorBox');
    const report = $('#report');
    const scoreArc = $('#scoreArc');
    const scoreNum = $('#scoreNum');
    const riskLevel = $('#riskLevel');
    const riskDesc = $('#riskDesc');
    const walletMeta = $('#walletMeta');
    const overviewBody = $('#overviewBody');
    const factorsBody = $('#factorsBody');
    const recentTxBody = $('#recentTxBody');
    const txChart = $('#txChart');
    const exportBtn = $('#exportBtn');

    // ── Validation regex per network ──
    // USDC: ETH (0x) or Solana (base58 non-BTC)
    // USDT: ETH (0x), TRON (T...), or TON (EQ/UQ...)
    const ADDR_REGEX = {
        BTC:  /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,62}$/,
        ETH:  /^0x[a-fA-F0-9]{40}$/,
        USDC: /^(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/,
        USDT: /^(0x[a-fA-F0-9]{40}|T[a-zA-HJ-NP-Z0-9]{33}|(EQ|UQ)[A-Za-z0-9_-]{46}|[1-9A-HJ-NP-Za-km-z]{32,44})$/,
    };

    // ── Token contracts ──
    const USDC_CONTRACT = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
    const USDT_CONTRACT = '0xdac17f958d2ee523a2206206994597c13d831ec7';
    const USDC_SOLANA_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    const USDT_SOLANA_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
    const BALANCE_OF_SELECTOR = '0x70a08231'; // balanceOf(address)

    // ── Multi-chain configs ──
    // For 0x addresses: check balances across all relevant EVM chains
    const MULTICHAIN_USDC = {
        ethereum:  { rpc: 'https://ethereum-rpc.publicnode.com', contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, explorer: 'https://etherscan.io' },
        base:      { rpc: 'https://base-rpc.publicnode.com',     contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6, explorer: 'https://basescan.org' },
        arbitrum:  { rpc: 'https://arbitrum-one-rpc.publicnode.com', contract: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6, explorer: 'https://arbiscan.io' },
        polygon:   { rpc: 'https://polygon-bor-rpc.publicnode.com', contract: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6, explorer: 'https://polygonscan.com' },
    };
    const MULTICHAIN_USDT = {
        ethereum:  { rpc: 'https://ethereum-rpc.publicnode.com', contract: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6, explorer: 'https://etherscan.io' },
        bsc:       { rpc: 'https://bsc-rpc.publicnode.com',      contract: '0x55d398326f99059fF775485246999027B3197955', decimals: 18, explorer: 'https://bscscan.com' },
        polygon:   { rpc: 'https://polygon-bor-rpc.publicnode.com', contract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6, explorer: 'https://polygonscan.com' },
    };

    // ── Chainalysis Sanctions Oracle (Ethereum smart contract) ──
    const CHAINALYSIS_ORACLE = '0x40C57923924B5c5c5455c48D93317139ADDaC8fb';
    const IS_SANCTIONED_SELECTOR = '0x06e20bfe'; // isSanctioned(address)
    const ETH_RPC = 'https://ethereum-rpc.publicnode.com';

    // ── OFAC SDN sanctioned addresses (expanded subset) ──
    const SANCTIONED_ADDRS = new Set([
        // BTC — OFAC SDN
        '12QtD5BFwRsdNsAZY76UVE1xyCGNTojH9h',
        '1KBbSHRJDGGwiPKg99K7sf2FMjmLKaZmjC',
        '1Pv7ksVg5Kx3aaUhHbcaUm6wjS4i6GDAfg',
        '1J9uwBYepTm14mETqLnNBBbLMVpSL7mMh9',
        '1LiNmTUPSJEd92ZgMJjAz4dGEApjH9XBjh',
        'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        '149w62rY42aZBox8fGcmqNsXUzSStKeq8C',
        '1Ep6azz6G3qYTeGHC3GtqHU75TjgjjeDcJ',
        // ETH — OFAC SDN (Tornado Cash & others)
        '0x8589427373D6D84E98730D7795D8f6f8731FDA16',
        '0x722122dF12D4e14e13Ac3b6895a86e84145b6967',
        '0xd90e2f925DA726b50C4Ed8D0Fb90Ad053324F31b',
        '0xDD4c48C0B24039969fC16D1cdF626eaB821d3384',
        '0xd882cFc20F52f2599D84b8e8D58C7FB62cfE344b',
        '0x7F367cC41522cE07553e823bf3be79A889DEbe1B',
        '0x1da5821544e25c636c1417Ba96Ade4Cf6D2f9B5A',
        '0x7Db418b5D567A4e0E8c59Ad71BE1FcE48f3E6107',
        '0x72a5843cc08275C8171E582972Aa4fDa8C397B2A',
        '0x7F19720A857F834696350e3065849F60A4a5297c',
        '0x9F4cda013E354b8fC285BF4b9A60460cEe7f7Ae9',
        '0x098B716B8Aaf21512996dC57EB0615e2383E2f96',
        '0xa0e1c89Ef1a489c9C7dE96311eD5Ce5D32c20E4B',
        '0x3Cffd56B47B7b41c56258D9C7731ABaDc360E460',
        '0x53b6936513e738f44FB50d2b9476730C0Ab3Bfc1',
        '0x35fB6400F5Ae8950Ae443E1CD2FaCCC98d33e360',
        '0xF7B31119c2682c88d88D455dBb9d5932c65A585e',
        '0x3eFA30704D2b8BBAc821307230376556Cf8CC39e',
        '0xb1C8094B234DcE6e03f10a5b673c1d8C69739A00',
        '0x178169B423a011fff22B9e3F3abeA13571350223',
        '0x610B717796ad172B316836AC95a2ffad065CeaB4',
        '0xbB93e510BbCD0B7beb5A853875f9eC60275CF498',
        // TRON — OFAC SDN
        'TNVaKWQzau4t8T9gBqdgOfSCCQGHowk1NY',
        'TX1GarfZriX2doLKnApBNF1A2hYQjqSvNe',
        'TKSitnfTLVMRbJsF1i2UH2ouXKApSg3rdJ',
        'TEJAs65VH75byS3hvqCfWP5aH8k6tGXiTP',
        'TVHBjBiqzWsG9PQvfPAYAXwfH5bRiETsfV',
        'TN2kMXvnwq2RjEMj7kWM2TKT9LKbKxfBzG',
        'TJhqPYwqTe6oGFk1JBkEcMvEpgJebpTJkE',
    ]);

    // ── Risk descriptions ──
    const RISK_META = {
        low:      { label: 'Low Risk',      color: '#22c55e', desc: 'This wallet shows normal on-chain behavior with no significant risk indicators. The account has a healthy transaction pattern consistent with legitimate usage.' },
        medium:   { label: 'Medium Risk',   color: '#eab308', desc: 'Some risk indicators detected. The wallet shows patterns that warrant closer inspection, such as unusual activity bursts or limited transaction history.' },
        high:     { label: 'High Risk',     color: '#f97316', desc: 'Multiple risk factors flagged. This wallet exhibits behavioral patterns commonly associated with suspicious activity. Enhanced due diligence is recommended.' },
        critical: { label: 'Critical Risk', color: '#ef4444', desc: 'Severe risk indicators present. This wallet may be linked to sanctioned entities, money laundering, or other illicit activity. Avoid transacting without thorough compliance review.' },
    };

    // ── Explorer URLs ──
    const CHAIN_EXPLORERS = {
        ethereum: 'https://etherscan.io/tx/',
        bsc: 'https://bscscan.com/tx/',
        polygon: 'https://polygonscan.com/tx/',
        arbitrum: 'https://arbiscan.io/tx/',
        base: 'https://basescan.org/tx/',
        solana: 'https://solscan.io/tx/',
        tron: 'https://tronscan.org/#/transaction/',
        ton: 'https://tonviewer.com/transaction/',
    };
    const EXPLORER = {
        BTC:  (hash) => `https://blockstream.info/tx/${hash}`,
        ETH:  (hash) => `https://etherscan.io/tx/${hash}`,
        USDC: (hash, chain) => (CHAIN_EXPLORERS[chain] || CHAIN_EXPLORERS.ethereum) + hash,
        USDT: (hash, chain) => (CHAIN_EXPLORERS[chain] || CHAIN_EXPLORERS.ethereum) + hash,
    };

    // ── Symbols ──
    const SYMBOLS = { BTC: 'BTC', ETH: 'ETH', USDC: 'USDC', USDT: 'USDT' };

    // ── Units ──
    const DIVISORS = { BTC: 1e8, ETH: 1e18, TRON: 1e6 };

    // ── Factor tooltip explanations ──
    const FACTOR_TIPS = {
        'Account Age': `<strong>How old is this wallet?</strong><br>Time since first on-chain transaction. Older wallets are more trustworthy; freshly created wallets transacting large amounts are a red flag.<div class="tip-row"><span>&gt; 3 years</span><span class="tip-val">0 pts</span></div><div class="tip-row"><span>1–3 years</span><span class="tip-val">5 pts</span></div><div class="tip-row"><span>3–12 months</span><span class="tip-val">12 pts</span></div><div class="tip-row"><span>1–3 months</span><span class="tip-val">18 pts</span></div><div class="tip-row"><span>&lt; 1 month</span><span class="tip-val">25 pts</span></div>`,

        'Activity Pattern': `<strong>How regular is transaction timing?</strong><br>Calculates the <em>Coefficient of Variation</em> (CV = stdDev&nbsp;/&nbsp;mean) of <strong>time gaps between consecutive transactions</strong> in the sample window (up to 50 recent txs).<br><br>A <strong>low CV</strong> means gaps are similar (e.g. one tx every few days) → regular, legitimate pattern. A <strong>high CV</strong> means wild variation — bursts of many txs in hours, then weeks of silence — typical of laundering, bot activity, or structuring.<div class="tip-row"><span>CV &le; 0.8 (steady)</span><span class="tip-val">3 pts</span></div><div class="tip-row"><span>CV 0.8–1.5</span><span class="tip-val">8 pts</span></div><div class="tip-row"><span>CV 1.5–2.0</span><span class="tip-val">14 pts</span></div><div class="tip-row"><span>CV &gt; 2.0 (bursty)</span><span class="tip-val">20 pts</span></div><div class="tip-row"><span>&lt; 3 transactions</span><span class="tip-val">15 pts</span></div>`,

        'Transaction Volume': `<strong>Is the volume suspicious for the account's age?</strong><br>High transaction count on a young account (&lt;1 year) signals automated fund cycling. Very low count may indicate a shell wallet used to park or relay funds.<div class="tip-row"><span>&gt;1000 tx + young</span><span class="tip-val">20 pts</span></div><div class="tip-row"><span>&gt;500 tx + young</span><span class="tip-val">15 pts</span></div><div class="tip-row"><span>&gt;100 tx</span><span class="tip-val">5 pts</span></div><div class="tip-row"><span>10–100 tx</span><span class="tip-val">3 pts</span></div><div class="tip-row"><span>&lt; 10 tx</span><span class="tip-val">12 pts</span></div>`,

        'Counterparty Diversity': `<strong>How many unique addresses does this wallet interact with?</strong><br>Ratio = unique counterparties / total transactions. A high ratio means diverse commerce (legitimate). A low ratio with many txs <em>could</em> indicate fund cycling — but also salary or family use.<br><br><strong>Smart cross-check:</strong> If low diversity is combined with <em>regular timing</em> (low Activity Pattern score), the penalty is reduced — consistent patterns suggest legitimate recurring payments, not layering.<div class="tip-row"><span>Ratio &gt; 0.8 (diverse)</span><span class="tip-val">3 pts</span></div><div class="tip-row"><span>Ratio 0.5–0.8</span><span class="tip-val">6 pts</span></div><div class="tip-row"><span>Ratio 0.2–0.5</span><span class="tip-val">10 pts</span></div><div class="tip-row"><span>Ratio &lt; 0.2 + irregular</span><span class="tip-val">15 pts</span></div><div class="tip-row"><span>Ratio &lt; 0.2 + regular</span><span class="tip-val">8 pts</span></div><div class="tip-row"><span>&lt; 2 parties + irregular</span><span class="tip-val">13 pts</span></div><div class="tip-row"><span>&lt; 2 parties + regular</span><span class="tip-val">7 pts</span></div>`,

        'Sanctions Screening': `<strong>Is this address sanctioned or blacklisted?</strong><br>Checks against multiple sources:<br>• <strong>OFAC SDN</strong> — US Treasury sanctioned crypto addresses<br>• <strong>Chainalysis Oracle</strong> — on-chain smart contract providing real-time sanctions data (ETH addresses)<br>• Local blacklist of known sanctioned wallets<br><br>A match on any source is a critical compliance risk.<div class="tip-row"><span>No match</span><span class="tip-val">0 pts</span></div><div class="tip-row"><span>Match found</span><span class="tip-val">20 pts</span></div><br><strong>Additional services</strong> (require API keys):<br>• Chainalysis KYT — industry standard<br>• TRM Wallet Screening — 150+ risk configs<br>• Elliptic Lens — cross-chain coverage<br>• Scorechain — free 1st check via Telegram`,
    };

    // ══════════════════════════════════════════════════════════
    // ── Address format detection & auto-switch ──
    // ══════════════════════════════════════════════════════════

    function detectChainFromAddress(addr) {
        if (/^(1|3)[a-zA-HJ-NP-Z0-9]{25,34}$/.test(addr) || /^bc1[a-zA-HJ-NP-Z0-9]{25,62}$/.test(addr)) return 'BTC';
        if (/^T[a-zA-HJ-NP-Z0-9]{33}$/.test(addr)) return 'USDT';        // TRON → USDT
        if (/^(EQ|UQ)[A-Za-z0-9_-]{46}$/.test(addr)) return 'USDT';      // TON → USDT
        // 0x is ambiguous (ETH/USDC/USDT) — keep current selection
        if (/^0x[a-fA-F0-9]{40}$/.test(addr)) return null;
        // Solana-style base58 (not BTC prefix) — keep current if USDT, else USDC
        if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) {
            return (currentNetwork === 'USDT') ? null : 'USDC'; // keep USDT if already selected
        }
        return null;
    }

    // ══════════════════════════════════════════════════════════
    // ── Event listeners ──
    // ══════════════════════════════════════════════════════════

    $$('.net-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            $$('.net-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentNetwork = btn.dataset.network;
            addressInput.placeholder = `Enter ${currentNetwork} wallet address...`;
        });
    });

    $$('.sample-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const net = btn.dataset.network;
            $$('.net-btn').forEach(b => b.classList.toggle('active', b.dataset.network === net));
            currentNetwork = net;
            addressInput.value = btn.dataset.address;
            addressInput.placeholder = `Enter ${net} wallet address...`;
        });
    });

    // Auto-detect on paste
    addressInput.addEventListener('input', () => {
        const addr = addressInput.value.trim();
        if (addr.length < 20) return;
        const detected = detectChainFromAddress(addr);
        if (detected && detected !== currentNetwork) {
            currentNetwork = detected;
            $$('.net-btn').forEach(b => b.classList.toggle('active', b.dataset.network === detected));
            addressInput.placeholder = `Enter ${detected} wallet address...`;
        }
    });

    scanBtn.addEventListener('click', () => runScan());
    addressInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runScan(); });
    exportBtn.addEventListener('click', () => { window.print(); });

    // ══════════════════════════════════════════════════════════
    // ── Main scan flow ──
    // ══════════════════════════════════════════════════════════

    async function runScan() {
        const addr = addressInput.value.trim();
        hideError();
        report.hidden = true;

        if (!addr) return showError('Please enter a wallet address.');
        if (!ADDR_REGEX[currentNetwork].test(addr)) return showError(`Invalid ${currentNetwork} address format. Check the address and selected network.`);

        setLoading(true);
        try {
            // Run primary fetch + multi-chain balances in parallel
            const [data, multiChain] = await Promise.all([
                fetchWalletData(currentNetwork, addr),
                checkMultiChainBalances(currentNetwork, addr).catch(() => []),
            ]);
            const sanctionResult = await checkSanctions(addr, data.network);
            const factors = computeRiskFactors(data, sanctionResult);
            const totalScore = factors.reduce((s, f) => s + f.score, 0);
            data.multiChainBalances = multiChain;
            renderReport(data, factors, totalScore);
        } catch (err) {
            showError(err.message || 'Failed to fetch wallet data. Please try again.');
        } finally {
            setLoading(false);
        }
    }

    // ══════════════════════════════════════════════════════════
    // ── Sanctions Checking ──
    // ══════════════════════════════════════════════════════════

    async function checkSanctions(addr, network) {
        const result = { sanctioned: false, sources: [] };

        // 1) Local OFAC list check
        if (SANCTIONED_ADDRS.has(addr)) {
            result.sanctioned = true;
            result.sources.push('OFAC SDN List');
        }
        // Case-insensitive check for ETH addresses
        for (const sa of SANCTIONED_ADDRS) {
            if (sa.toLowerCase() === addr.toLowerCase()) {
                result.sanctioned = true;
                if (!result.sources.includes('OFAC SDN List')) result.sources.push('OFAC SDN List');
                break;
            }
        }

        // 2) Chainalysis Sanctions Oracle (works for ETH/ERC-20 addresses)
        if (/^0x[a-fA-F0-9]{40}$/.test(addr)) {
            try {
                const paddedAddr = '000000000000000000000000' + addr.slice(2);
                const callData = IS_SANCTIONED_SELECTOR + paddedAddr;
                const res = await fetch(ETH_RPC, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        jsonrpc: '2.0', id: 1, method: 'eth_call',
                        params: [{ to: CHAINALYSIS_ORACLE, data: callData }, 'latest']
                    })
                });
                const json = await res.json();
                if (json.result && json.result !== '0x0000000000000000000000000000000000000000000000000000000000000000') {
                    result.sanctioned = true;
                    if (!result.sources.includes('Chainalysis Oracle')) result.sources.push('Chainalysis Oracle');
                }
            } catch (e) {
                // Oracle check failed silently — non-critical
            }
        }

        return result;
    }

    // ══════════════════════════════════════════════════════════
    // ── API Fetching — Router ──
    // ══════════════════════════════════════════════════════════

    async function fetchWalletData(network, addr) {
        switch (network) {
            case 'BTC':  return fetchBTC(addr);
            case 'ETH':  return fetchETH(addr);
            case 'USDC': return fetchUSDC(addr);
            case 'USDT': return fetchUSDT(addr);
        }
    }

    // ── Detect sub-chain from address format ──
    function detectSubChain(addr) {
        if (/^0x[a-fA-F0-9]{40}$/.test(addr)) return 'ethereum';
        if (/^T[a-zA-HJ-NP-Z0-9]{33}$/.test(addr)) return 'tron';
        if (/^(EQ|UQ)[A-Za-z0-9_-]{46}$/.test(addr)) return 'ton';
        if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return 'solana';
        return 'unknown';
    }

    // ══════════════════════════════════════════════════════════
    // ── BTC (Blockstream) ──
    // ══════════════════════════════════════════════════════════

    async function fetchBTC(addr) {
        const [infoRes, txsRes] = await Promise.all([
            fetch(`https://blockstream.info/api/address/${addr}`),
            fetch(`https://blockstream.info/api/address/${addr}/txs`),
        ]);
        if (!infoRes.ok) throw new Error('Wallet not found or Blockstream API error.');
        const info = await infoRes.json();
        const txs = txsRes.ok ? await txsRes.json() : [];

        const funded = info.chain_stats.funded_txo_sum + (info.mempool_stats?.funded_txo_sum || 0);
        const spent = info.chain_stats.spent_txo_sum + (info.mempool_stats?.spent_txo_sum || 0);
        const txCount = info.chain_stats.tx_count + (info.mempool_stats?.tx_count || 0);
        const balance = funded - spent;

        const timestamps = [];
        const counterparties = new Set();
        const recentTxs = [];

        txs.forEach((tx, i) => {
            const ts = tx.status?.block_time;
            if (ts) timestamps.push(ts * 1000);
            const isIncoming = tx.vout.some(o => o.scriptpubkey_address === addr);
            const isOutgoing = tx.vin.some(v => v.prevout?.scriptpubkey_address === addr);
            let incoming = isIncoming && !isOutgoing;
            let amount = 0;
            if (incoming) {
                amount = tx.vout.filter(o => o.scriptpubkey_address === addr).reduce((s, o) => s + o.value, 0);
                tx.vin.forEach(v => { if (v.prevout?.scriptpubkey_address) counterparties.add(v.prevout.scriptpubkey_address); });
            } else {
                amount = tx.vin.filter(v => v.prevout?.scriptpubkey_address === addr).reduce((s, v) => s + v.prevout.value, 0);
                tx.vout.forEach(o => { if (o.scriptpubkey_address && o.scriptpubkey_address !== addr) counterparties.add(o.scriptpubkey_address); });
            }
            if (i < 10) {
                recentTxs.push({ hash: tx.txid, amount: amount / DIVISORS.BTC, incoming, timestamp: ts ? ts * 1000 : Date.now(), symbol: 'BTC' });
            }
        });

        return {
            address: addr, network: 'BTC', chain: 'bitcoin',
            balance: balance / DIVISORS.BTC, txCount,
            totalReceived: funded / DIVISORS.BTC, totalSent: spent / DIVISORS.BTC,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    // ══════════════════════════════════════════════════════════
    // ── ETH (Ethplorer → Etherscan fallback) ──
    // ══════════════════════════════════════════════════════════

    async function fetchETH(addr) {
        try {
            return await fetchEthplorer(addr, null, 'ETH', 'ETH');
        } catch (e) {
            return fetchEtherscanFallback(addr, 'ETH');
        }
    }

    // Shared Ethplorer fetcher for ETH and ERC-20 tokens
    async function fetchEthplorer(addr, tokenContract, network, symbol) {
        const res = await fetch(`https://api.ethplorer.io/getAddressInfo/${addr}?apiKey=freekey`);
        if (!res.ok) throw new Error('Ethplorer API error.');
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || 'Ethplorer error');

        let balance;
        if (tokenContract) {
            const tokens = data.tokens || [];
            const tok = tokens.find(t => t.tokenInfo?.address?.toLowerCase() === tokenContract.toLowerCase());
            const decimals = tok ? parseInt(tok.tokenInfo.decimals || '6', 10) : 6;
            balance = tok ? tok.balance / Math.pow(10, decimals) : 0;
        } else {
            balance = (data.ETH?.balance) || 0;
        }

        // Fetch transactions
        const txEndpoint = tokenContract
            ? `https://api.ethplorer.io/getAddressHistory/${addr}?apiKey=freekey&limit=50&token=${tokenContract}`
            : `https://api.ethplorer.io/getAddressTransactions/${addr}?apiKey=freekey&limit=50`;
        const txRes = await fetch(txEndpoint);
        const txRaw = txRes.ok ? await txRes.json() : (tokenContract ? { operations: [] } : []);
        const txList = tokenContract ? (txRaw.operations || []) : (Array.isArray(txRaw) ? txRaw : []);

        let totalReceived = 0, totalSent = 0;
        const timestamps = [], counterparties = new Set(), recentTxs = [];
        const lowerAddr = addr.toLowerCase();

        txList.forEach((tx, i) => {
            const ts = tx.timestamp ? tx.timestamp * 1000 : 0;
            if (ts) timestamps.push(ts);

            let val;
            if (tokenContract) {
                const dec = parseInt(tx.tokenInfo?.decimals || '6', 10);
                val = parseFloat(tx.value || '0') / Math.pow(10, dec);
            } else {
                val = Math.abs(tx.value || 0);
            }

            const incoming = tx.to?.toLowerCase() === lowerAddr;
            if (incoming) { totalReceived += val; if (tx.from) counterparties.add(tx.from.toLowerCase()); }
            else { totalSent += val; if (tx.to) counterparties.add(tx.to.toLowerCase()); }

            if (i < 10) {
                recentTxs.push({
                    hash: tx.hash || tx.transactionHash, amount: val, incoming,
                    timestamp: ts, symbol, chain: 'ethereum'
                });
            }
        });

        return {
            address: addr, network, chain: 'ethereum', balance,
            txCount: txList.length, totalReceived, totalSent,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    async function fetchEtherscanFallback(addr, network) {
        const [balRes, txRes] = await Promise.all([
            fetch(`https://api.etherscan.io/api?module=account&action=balance&address=${addr}&tag=latest`),
            fetch(`https://api.etherscan.io/api?module=account&action=txlist&address=${addr}&startblock=0&endblock=99999999&page=1&offset=50&sort=desc`),
        ]);
        const balData = await balRes.json();
        const txData = await txRes.json();
        if (balData.status === '0' && balData.message === 'NOTOK') throw new Error('ETH API rate limit. Please try again in a few seconds.');

        const balance = parseFloat(balData.result || '0') / DIVISORS.ETH;
        const txs = Array.isArray(txData.result) ? txData.result : [];
        let totalReceived = 0, totalSent = 0;
        const timestamps = [], counterparties = new Set(), recentTxs = [];
        const lowerAddr = addr.toLowerCase();

        txs.forEach((tx, i) => {
            const ts = parseInt(tx.timeStamp, 10) * 1000;
            if (ts) timestamps.push(ts);
            const val = parseFloat(tx.value || '0') / DIVISORS.ETH;
            const incoming = tx.to?.toLowerCase() === lowerAddr;
            if (incoming) { totalReceived += val; if (tx.from) counterparties.add(tx.from.toLowerCase()); }
            else { totalSent += val; if (tx.to) counterparties.add(tx.to.toLowerCase()); }
            if (i < 10) recentTxs.push({ hash: tx.hash, amount: val, incoming, timestamp: ts, symbol: 'ETH', chain: 'ethereum' });
        });

        return {
            address: addr, network, chain: 'ethereum', balance,
            txCount: txs.length, totalReceived, totalSent,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    // ══════════════════════════════════════════════════════════
    // ── USDC (Ethereum + Solana) ──
    // ══════════════════════════════════════════════════════════

    async function fetchUSDC(addr) {
        const chain = detectSubChain(addr);
        if (chain === 'solana') return fetchUSDCSolana(addr);
        return fetchEthplorer(addr, USDC_CONTRACT, 'USDC', 'USDC');
    }

    // ── Generic Solana SPL token fetch (works for USDC + USDT) ──
    async function fetchSolanaToken(addr, mint, symbol) {
        const rpc = 'https://solana-rpc.publicnode.com';
        const balRes = await fetch(rpc, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTokenAccountsByOwner', params: [addr, { mint }, { encoding: 'jsonParsed' }] })
        });
        const balData = await balRes.json();
        if (balData.error) throw new Error(balData.error.message || 'Solana RPC error.');
        const tokenAccounts = balData.result?.value || [];
        let balance = 0;
        tokenAccounts.forEach(a => { balance += parseFloat(a.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0); });
        const sigRes = await fetch(rpc, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'getSignaturesForAddress', params: [addr, { limit: 50 }] })
        });
        const sigData = await sigRes.json();
        const sigs = sigData.result || [];
        const timestamps = [], recentTxs = [], counterparties = new Set();
        sigs.forEach((sig, i) => {
            const ts = sig.blockTime ? sig.blockTime * 1000 : 0;
            if (ts) timestamps.push(ts);
            if (i < 10) recentTxs.push({ hash: sig.signature, amount: 0, incoming: true, timestamp: ts, symbol, chain: 'solana' });
        });
        return {
            address: addr, network: symbol, chain: 'solana', balance,
            txCount: sigs.length, totalReceived: balance, totalSent: 0,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    async function fetchUSDCSolana(addr) {
        const rpc = 'https://solana-rpc.publicnode.com';

        // Get USDC token accounts
        const balRes = await fetch(rpc, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0', id: 1, method: 'getTokenAccountsByOwner',
                params: [addr, { mint: USDC_SOLANA_MINT }, { encoding: 'jsonParsed' }]
            })
        });
        const balData = await balRes.json();
        if (balData.error) throw new Error(balData.error.message || 'Solana RPC error.');

        const tokenAccounts = balData.result?.value || [];
        let balance = 0;
        tokenAccounts.forEach(a => {
            balance += parseFloat(a.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0);
        });

        // Get recent signatures
        const sigRes = await fetch(rpc, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0', id: 2, method: 'getSignaturesForAddress',
                params: [addr, { limit: 50 }]
            })
        });
        const sigData = await sigRes.json();
        const sigs = sigData.result || [];

        const timestamps = [];
        const recentTxs = [];
        const counterparties = new Set();

        sigs.forEach((sig, i) => {
            const ts = sig.blockTime ? sig.blockTime * 1000 : 0;
            if (ts) timestamps.push(ts);
            if (i < 10) {
                recentTxs.push({
                    hash: sig.signature, amount: 0, incoming: true,
                    timestamp: ts, symbol: 'USDC', chain: 'solana'
                });
            }
        });

        return {
            address: addr, network: 'USDC', chain: 'solana', balance,
            txCount: sigs.length, totalReceived: balance, totalSent: 0,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    // ══════════════════════════════════════════════════════════
    // ── USDT (Ethereum + TRON + TON) ──
    // ══════════════════════════════════════════════════════════

    async function fetchUSDT(addr) {
        const chain = detectSubChain(addr);
        if (chain === 'tron') return fetchUSDTTron(addr);
        if (chain === 'ton') return fetchUSDTTon(addr);
        if (chain === 'solana') return fetchSolanaToken(addr, USDT_SOLANA_MINT, 'USDT');
        return fetchEthplorer(addr, USDT_CONTRACT, 'USDT', 'USDT');
    }

    // ── USDT on TRON (TRC-20 via TronGrid) ──
    async function fetchUSDTTron(addr) {
        const acctRes = await fetch(`https://api.trongrid.io/v1/accounts/${addr}`);
        if (!acctRes.ok) throw new Error('TronGrid API error.');
        const acctData = await acctRes.json();
        const acct = acctData.data?.[0];
        if (!acct) throw new Error('Account not found on TRON network.');

        // Find USDT TRC-20 balance
        const trc20 = acct.trc20 || [];
        let balance = 0;
        const USDT_TRON = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
        trc20.forEach(t => { if (t[USDT_TRON]) balance = parseInt(t[USDT_TRON]) / 1e6; });

        // Fetch transactions
        const txRes = await fetch(`https://api.trongrid.io/v1/accounts/${addr}/transactions/trc20?limit=50&contract_address=${USDT_TRON}`);
        const txData = txRes.ok ? await txRes.json() : { data: [] };
        const txs = Array.isArray(txData.data) ? txData.data : [];

        const timestamps = [], counterparties = new Set(), recentTxs = [];
        let received = 0, sent = 0;

        txs.forEach((tx, i) => {
            const ts = tx.block_timestamp;
            if (ts) timestamps.push(ts);
            const val = parseInt(tx.value || '0') / 1e6;
            const incoming = tx.to?.toLowerCase() === addr.toLowerCase();
            if (incoming) { received += val; if (tx.from) counterparties.add(tx.from); }
            else { sent += val; if (tx.to) counterparties.add(tx.to); }
            if (i < 10) recentTxs.push({ hash: tx.transaction_id, amount: val, incoming, timestamp: ts, symbol: 'USDT', chain: 'tron' });
        });

        return {
            address: addr, network: 'USDT', chain: 'tron', balance,
            txCount: txs.length, totalReceived: received, totalSent: sent,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    // ── USDT on TON (Jetton via toncenter) ──
    async function fetchUSDTTon(addr) {
        // TON account info
        const acctRes = await fetch(`https://toncenter.com/api/v3/account?address=${addr}`);
        if (!acctRes.ok) throw new Error('TON API error. Check the address.');
        const acct = await acctRes.json();
        const tonBalance = parseInt(acct.balance || '0') / 1e9;

        // USDT Jetton balance
        const USDT_JETTON = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs';
        let usdtBalance = 0;
        try {
            const jetRes = await fetch(`https://toncenter.com/api/v3/jetton/wallets?owner_address=${addr}&jetton_address=${USDT_JETTON}&limit=1`);
            if (jetRes.ok) {
                const jetData = await jetRes.json();
                const wallets = jetData.jetton_wallets || [];
                if (wallets.length > 0) {
                    usdtBalance = parseInt(wallets[0].balance || '0') / 1e6;
                }
            }
        } catch (e) { /* jetton check failed */ }

        // Transaction history
        const txRes = await fetch(`https://toncenter.com/api/v3/transactions?account=${addr}&limit=50&sort=desc`);
        const txData = txRes.ok ? await txRes.json() : { transactions: [] };
        const txs = txData.transactions || [];

        const timestamps = [], counterparties = new Set(), recentTxs = [];
        let received = 0, sent = 0;

        txs.forEach((tx, i) => {
            const ts = tx.now ? tx.now * 1000 : 0;
            if (ts) timestamps.push(ts);

            const inMsg = tx.in_msg;
            const outMsgs = tx.out_msgs || [];
            let incoming = !!inMsg?.source;
            let amount = 0;

            if (inMsg?.value) {
                amount = parseInt(inMsg.value) / 1e9;
                if (inMsg.source) counterparties.add(inMsg.source);
                received += amount;
            }
            outMsgs.forEach(m => {
                const val = parseInt(m.value || '0') / 1e9;
                sent += val;
                if (m.destination) counterparties.add(m.destination);
                if (!incoming) amount = val;
            });
            if (outMsgs.length > 0) incoming = false;

            if (i < 10) recentTxs.push({ hash: tx.hash, amount, incoming, timestamp: ts, symbol: 'USDT', chain: 'ton' });
        });

        return {
            address: addr, network: 'USDT', chain: 'ton',
            balance: usdtBalance, txCount: txs.length,
            totalReceived: received, totalSent: sent,
            firstTx: timestamps.length ? new Date(Math.min(...timestamps)) : null,
            lastTx: timestamps.length ? new Date(Math.max(...timestamps)) : null,
            counterpartyCount: counterparties.size, timestamps, recentTxs,
        };
    }

    // ══════════════════════════════════════════════════════════
    // ── Multi-chain Balance Checker ──
    // ══════════════════════════════════════════════════════════

    async function evmBalanceOf(rpc, contract, addr, decimals) {
        const paddedAddr = '000000000000000000000000' + addr.slice(2).toLowerCase();
        const data = BALANCE_OF_SELECTOR + paddedAddr;
        const res = await fetch(rpc, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: contract, data }, 'latest'] })
        });
        const json = await res.json();
        if (!json.result || json.result === '0x') return 0;
        return parseInt(json.result, 16) / Math.pow(10, decimals);
    }

    async function solanaTokenBalance(mint, addr) {
        const rpc = 'https://solana-rpc.publicnode.com';
        const res = await fetch(rpc, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0', id: 1, method: 'getTokenAccountsByOwner',
                params: [addr, { mint }, { encoding: 'jsonParsed' }]
            })
        });
        const json = await res.json();
        const accts = json.result?.value || [];
        return accts.reduce((s, a) => s + parseFloat(a.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0), 0);
    }

    async function checkMultiChainBalances(network, addr) {
        const results = [];
        const isEVM = /^0x[a-fA-F0-9]{40}$/.test(addr);
        const isSolana = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr) && !isEVM;

        if (network === 'USDC') {
            // EVM chains
            if (isEVM) {
                const chains = MULTICHAIN_USDC;
                const promises = Object.entries(chains).map(async ([name, cfg]) => {
                    try {
                        const bal = await evmBalanceOf(cfg.rpc, cfg.contract, addr, cfg.decimals);
                        return { chain: name, balance: bal, explorer: cfg.explorer };
                    } catch { return { chain: name, balance: 0, explorer: cfg.explorer, error: true }; }
                });
                results.push(...await Promise.all(promises));
            }
            // Solana
            if (isSolana || isEVM) {
                if (isSolana) {
                    try {
                        const bal = await solanaTokenBalance(USDC_SOLANA_MINT, addr);
                        results.push({ chain: 'solana', balance: bal, explorer: 'https://solscan.io' });
                    } catch { results.push({ chain: 'solana', balance: 0, explorer: 'https://solscan.io', error: true }); }
                }
            }
        }

        if (network === 'USDT') {
            if (isEVM) {
                const chains = MULTICHAIN_USDT;
                const promises = Object.entries(chains).map(async ([name, cfg]) => {
                    try {
                        const bal = await evmBalanceOf(cfg.rpc, cfg.contract, addr, cfg.decimals);
                        return { chain: name, balance: bal, explorer: cfg.explorer };
                    } catch { return { chain: name, balance: 0, explorer: cfg.explorer, error: true }; }
                });
                results.push(...await Promise.all(promises));
            }
            // Solana USDT for Solana addresses
            if (isSolana) {
                try {
                    const bal = await solanaTokenBalance(USDT_SOLANA_MINT, addr);
                    results.push({ chain: 'solana', balance: bal, explorer: 'https://solscan.io' });
                } catch { results.push({ chain: 'solana', balance: 0, explorer: 'https://solscan.io', error: true }); }
            }
        }

        // Filter out the primary chain (already shown in main report) and zero balances
        return results;
    }

    // ══════════════════════════════════════════════════════════
    // ── Risk Scoring Engine ──
    // ══════════════════════════════════════════════════════════

    function computeRiskFactors(data, sanctionResult) {
        const factors = [];
        const now = Date.now();
        const noActivity = data.txCount === 0;

        // ── 1) Account Age (max 25) ──
        // No transactions = no age data → N/A (0 pts, not penalized)
        let ageScore = 0;
        let ageNote = null;
        if (noActivity) {
            ageScore = 0;
            ageNote = 'No transactions — cannot determine age';
        } else if (data.firstTx) {
            const ageDays = (now - data.firstTx.getTime()) / (1000 * 60 * 60 * 24);
            if (ageDays > 1095) ageScore = 0;
            else if (ageDays > 365) ageScore = 5;
            else if (ageDays > 90) ageScore = 12;
            else if (ageDays > 30) ageScore = 18;
            else ageScore = 25;
        }
        factors.push({ name: 'Account Age', score: ageScore, max: 25, note: ageNote });

        // ── 2) Activity Pattern (max 20) ──
        // CV = stdDev / mean of gaps between consecutive transactions.
        // Low CV → uniform spacing → regular behavior (legitimate).
        // High CV → bursts then silence → suspicious pattern.
        // 0 or <3 transactions = insufficient data → 0 pts (not penalized).
        let actScore = 0;
        let actNote = null;
        if (noActivity) {
            actScore = 0;
            actNote = 'No transactions — cannot assess pattern';
        } else if (data.timestamps.length < 3) {
            actScore = 5;
            actNote = 'Too few transactions for pattern analysis';
        } else {
            const sorted = [...data.timestamps].sort((a, b) => a - b);
            const gaps = [];
            for (let i = 1; i < sorted.length; i++) gaps.push(sorted[i] - sorted[i - 1]);
            const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length;
            const stdDev = Math.sqrt(gaps.reduce((s, g) => s + (g - avg) ** 2, 0) / gaps.length);
            const cv = avg > 0 ? stdDev / avg : 0;
            if (cv > 2) actScore = 20;
            else if (cv > 1.5) actScore = 14;
            else if (cv > 0.8) actScore = 8;
            else actScore = 3;
        }
        factors.push({ name: 'Activity Pattern', score: actScore, max: 20, note: actNote });

        // ── 3) Transaction Volume (max 20) ──
        // 0 transactions = empty wallet → 0 pts.
        let volScore = 0;
        let volNote = null;
        if (noActivity) {
            volScore = 0;
            volNote = 'No transactions recorded';
        } else {
            const isYoung = data.firstTx && (now - data.firstTx.getTime()) < 365 * 24 * 60 * 60 * 1000;
            if (data.txCount > 1000 && isYoung) volScore = 20;
            else if (data.txCount > 500 && isYoung) volScore = 15;
            else if (data.txCount > 100) volScore = 5;
            else if (data.txCount > 10) volScore = 3;
            else volScore = 8; // very few txs on active wallet — slightly suspicious
        }
        factors.push({ name: 'Transaction Volume', score: volScore, max: 20, note: volNote });

        // ── 4) Counterparty Diversity (max 15) ──
        // Low diversity alone isn't conclusive — salary/personal wallets
        // naturally interact with few addresses. Cross-referenced with
        // Activity Pattern: low diversity + regular timing = likely
        // legitimate (reduced penalty). Low diversity + irregular timing
        // = likely layering (full penalty).
        // 0 transactions = N/A → 0 pts.
        let cpScore = 0;
        let cpNote = null;
        const isRegularTiming = actScore <= 8;
        if (noActivity) {
            cpScore = 0;
            cpNote = 'No counterparties to analyze';
        } else if (data.txCount > 0 && data.counterpartyCount >= 2) {
            const ratio = data.counterpartyCount / data.txCount;
            if (ratio > 0.8) cpScore = 3;
            else if (ratio > 0.5) cpScore = 6;
            else if (ratio > 0.2) cpScore = 10;
            else cpScore = isRegularTiming ? 8 : 15;
        } else {
            // < 2 counterparties with some transactions
            cpScore = isRegularTiming ? 7 : 13;
        }
        factors.push({ name: 'Counterparty Diversity', score: cpScore, max: 15, note: cpNote });

        // ── 5) Sanctions Screening (max 20) ──
        const sanctioned = sanctionResult.sanctioned;
        const sanctionNote = sanctioned
            ? `SANCTIONED (${sanctionResult.sources.join(', ')})`
            : null;
        factors.push({ name: 'Sanctions Screening', score: sanctioned ? 20 : 0, max: 20, note: sanctionNote });

        return factors;
    }

    function riskTier(score) {
        if (score <= 20) return 'low';
        if (score <= 40) return 'medium';
        if (score <= 65) return 'high';
        return 'critical';
    }

    function factorBadge(score, max) {
        const pct = score / max;
        if (pct <= 0.25) return 'low';
        if (pct <= 0.5) return 'medium';
        if (pct <= 0.75) return 'high';
        return 'critical';
    }

    // ══════════════════════════════════════════════════════════
    // ── Render ──
    // ══════════════════════════════════════════════════════════

    function renderReport(data, factors, totalScore) {
        const tier = riskTier(totalScore);
        const meta = RISK_META[tier];

        // Score ring
        const circumference = 2 * Math.PI * 52;
        const target = (totalScore / 100) * circumference;
        scoreArc.style.stroke = meta.color;
        scoreArc.style.transition = 'stroke-dasharray 1.2s ease';
        scoreArc.setAttribute('stroke-dasharray', `${target} ${circumference}`);
        animateNumber(scoreNum, 0, totalScore, 1000);

        // Override for empty wallets
        if (data.txCount === 0) {
            riskLevel.textContent = 'Insufficient Data';
            riskLevel.style.color = '#64748b';
            riskDesc.textContent = 'This wallet has no recorded transactions. Risk scoring requires on-chain activity to analyze. The wallet address exists but has never been used on the checked blockchain(s).';
        } else {
            riskLevel.textContent = meta.label;
            riskLevel.style.color = meta.color;
            riskDesc.textContent = meta.desc;
        }

        // Chain label
        const chainLabel = data.chain ? ` (${data.chain})` : '';
        const sym = SYMBOLS[data.network];
        walletMeta.innerHTML = `
            <span class="meta-tag"><span class="label">${data.network}${chainLabel}</span></span>
            <span class="meta-tag">${truncAddr(data.address)}</span>
            <span class="meta-tag">Balance: <span class="label">${fmt(data.balance)} ${sym}</span></span>
            <span class="meta-tag">Txns: <span class="label">${data.txCount.toLocaleString()}</span></span>
        `;

        // Overview
        const overviewRows = [
            row('Balance', `${fmt(data.balance)} ${sym}`),
            row('Total Transactions', data.txCount.toLocaleString()),
            row('Total Received', `${fmt(data.totalReceived)} ${sym}`),
            row('Total Sent', `${fmt(data.totalSent)} ${sym}`),
            row('Primary Chain', data.chain || '—'),
            row('First Activity', data.firstTx ? data.firstTx.toLocaleDateString() : '—'),
            row('Last Activity', data.lastTx ? data.lastTx.toLocaleDateString() : '—'),
        ];

        // Multi-chain balances section
        const mcb = data.multiChainBalances || [];
        if (mcb.length > 0) {
            const otherChains = mcb.filter(c => c.chain !== data.chain);
            if (otherChains.length > 0) {
                overviewRows.push(`<div class="overview-divider" style="grid-column:1/-1;border-top:1px solid var(--border);margin:8px 0;padding-top:8px">
                    <span style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--accent);font-weight:600">Cross-Chain Balances</span>
                </div>`);
                otherChains.forEach(c => {
                    const label = c.chain.charAt(0).toUpperCase() + c.chain.slice(1);
                    const val = c.error ? '<span style="color:var(--text-dim)">unavailable</span>' : `${fmt(c.balance)} ${sym}`;
                    overviewRows.push(row(label, val));
                });
                // Total across chains
                const totalBal = mcb.filter(c => !c.error).reduce((s, c) => s + c.balance, 0);
                if (otherChains.some(c => !c.error && c.balance > 0)) {
                    overviewRows.push(`<div class="overview-row" style="border-top:1px solid var(--border);padding-top:6px;margin-top:4px">
                        <span style="color:var(--text);font-weight:600">Total (all chains)</span>
                        <span style="color:var(--accent);font-weight:700;font-family:var(--mono)">${fmt(totalBal)} ${sym}</span>
                    </div>`);
                }
            }
        }
        overviewBody.innerHTML = overviewRows.join('');

        // Factors with tooltips
        factorsBody.innerHTML = factors.map(f => {
            const badge = factorBadge(f.score, f.max);
            const pct = (f.score / f.max * 100).toFixed(0);
            const colors = { low: '#22c55e', medium: '#eab308', high: '#f97316', critical: '#ef4444' };
            const tip = FACTOR_TIPS[f.name] || '';
            const noteHtml = f.note ? `<div style="font-size:11px;color:var(--text-dim);margin-top:3px">${f.note}</div>` : '';
            return `
                <div class="factor">
                    <div class="factor-header">
                        <div class="factor-name-wrap">
                            <span class="factor-name">${f.name}</span>
                            <button class="factor-help" type="button" aria-label="How this factor is scored">?<div class="factor-tooltip">${tip}</div></button>
                        </div>
                        <span class="factor-badge badge-${badge}">${f.score}/${f.max} — ${badge}</span>
                    </div>
                    <div class="factor-track">
                        <div class="factor-fill" style="background:${colors[badge]}" data-width="${pct}%"></div>
                    </div>
                    ${noteHtml}
                </div>`;
        }).join('');

        // Total score summary row
        const totalMax = factors.reduce((s, f) => s + f.max, 0);
        const totalBadge = riskTier(totalScore);
        const totalColors = { low: '#22c55e', medium: '#eab308', high: '#f97316', critical: '#ef4444' };
        factorsBody.innerHTML += `
            <div class="factor" style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border)">
                <div class="factor-header">
                    <span class="factor-name" style="font-size:14px;font-weight:700">Total Risk Score</span>
                    <span class="factor-badge badge-${totalBadge}" style="font-size:13px;padding:3px 12px">${totalScore}/${totalMax}</span>
                </div>
                <div class="factor-track" style="height:8px">
                    <div class="factor-fill" style="background:${totalColors[totalBadge]}" data-width="${(totalScore / totalMax * 100).toFixed(0)}%"></div>
                </div>
            </div>`;

        // Recent txs
        const explorerFn = EXPLORER[data.network];
        recentTxBody.innerHTML = data.recentTxs.length
            ? data.recentTxs.map(tx => {
                const dir = tx.incoming ? 'incoming' : 'outgoing';
                const arrow = tx.incoming ? '↓' : '↑';
                const sign = tx.incoming ? '+' : '-';
                const url = typeof explorerFn === 'function'
                    ? (explorerFn.length > 1 ? explorerFn(tx.hash, tx.chain) : explorerFn(tx.hash))
                    : '#';
                return `
                    <div class="tx-item">
                        <div class="tx-dir ${dir}">${arrow}</div>
                        <div class="tx-details">
                            <a class="tx-hash" href="${url}" target="_blank" rel="noopener">${truncHash(tx.hash)}</a>
                            <div class="tx-date">${new Date(tx.timestamp).toLocaleString()}</div>
                        </div>
                        <div class="tx-amount ${dir}">${sign}${fmt(tx.amount)} ${tx.symbol}</div>
                    </div>`;
            }).join('')
            : '<p style="color:var(--text-dim);font-size:13px">No recent transactions available.</p>';

        report.hidden = false;
        report.scrollIntoView({ behavior: 'smooth', block: 'start' });

        requestAnimationFrame(() => {
            $$('.factor-fill').forEach(el => { el.style.width = el.dataset.width; });
        });
        setTimeout(() => drawChart(data.timestamps, data.network), 100);
    }

    // ══════════════════════════════════════════════════════════
    // ── Canvas Chart ──
    // ══════════════════════════════════════════════════════════

    function drawChart(timestamps) {
        const canvas = txChart;
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        canvas.style.width = rect.width + 'px';
        canvas.style.height = rect.height + 'px';
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        const W = rect.width, H = rect.height;
        ctx.clearRect(0, 0, W, H);

        if (!timestamps.length) {
            ctx.fillStyle = '#64748b'; ctx.font = '13px -apple-system, sans-serif';
            ctx.textAlign = 'center'; ctx.fillText('No transaction data available for chart', W / 2, H / 2);
            return;
        }

        const buckets = {};
        timestamps.forEach(ts => {
            const d = new Date(ts);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            buckets[key] = (buckets[key] || 0) + 1;
        });

        const labels = Object.keys(buckets).sort();
        const values = labels.map(k => buckets[k]);
        const maxVal = Math.max(...values, 1);

        const padL = 50, padR = 16, padT = 20, padB = 44;
        const chartW = W - padL - padR, chartH = H - padT - padB;
        const barGap = 4;
        const barW = Math.max(6, Math.min(36, (chartW / labels.length) - barGap));
        const totalBarsW = labels.length * (barW + barGap) - barGap;
        const offsetX = padL + (chartW - totalBarsW) / 2;

        ctx.strokeStyle = '#1e2d3d'; ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = padT + (chartH / 4) * i;
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
            ctx.fillStyle = '#64748b'; ctx.font = '11px SF Mono, Fira Code, monospace';
            ctx.textAlign = 'right'; ctx.fillText(Math.round(maxVal - (maxVal / 4) * i), padL - 8, y + 4);
        }

        const gradient = ctx.createLinearGradient(0, padT, 0, padT + chartH);
        gradient.addColorStop(0, '#00d4ff'); gradient.addColorStop(1, '#7b2ff7');

        labels.forEach((label, i) => {
            const x = offsetX + i * (barW + barGap);
            const barH = (values[i] / maxVal) * chartH;
            const y = padT + chartH - barH;
            const radius = Math.min(4, barW / 2);
            ctx.fillStyle = gradient; ctx.beginPath();
            ctx.moveTo(x, y + radius); ctx.arcTo(x, y, x + barW, y, radius);
            ctx.arcTo(x + barW, y, x + barW, y + barH, radius);
            ctx.lineTo(x + barW, padT + chartH); ctx.lineTo(x, padT + chartH); ctx.closePath(); ctx.fill();

            const parts = label.split('-');
            const shortLabel = labels.length > 12
                ? (i % Math.ceil(labels.length / 12) === 0 ? parts[1] + '/' + parts[0].slice(2) : '')
                : parts[1] + '/' + parts[0].slice(2);
            if (shortLabel) {
                ctx.save(); ctx.fillStyle = '#64748b'; ctx.font = '10px SF Mono, Fira Code, monospace';
                ctx.textAlign = 'center'; ctx.translate(x + barW / 2, padT + chartH + 14);
                if (labels.length > 8) ctx.rotate(-0.5); ctx.fillText(shortLabel, 0, 0); ctx.restore();
            }
        });

        ctx.fillStyle = '#64748b'; ctx.font = '11px -apple-system, sans-serif';
        ctx.textAlign = 'center'; ctx.fillText('Transactions per month', W / 2, H - 4);
    }

    // ══════════════════════════════════════════════════════════
    // ── Helpers ──
    // ══════════════════════════════════════════════════════════

    function showError(msg) { errorBox.textContent = msg; errorBox.hidden = false; }
    function hideError() { errorBox.hidden = true; }
    function setLoading(on) { scanBtn.disabled = on; scanBtn.classList.toggle('loading', on); }
    function row(label, value) { return `<div class="overview-row"><span class="overview-label">${label}</span><span class="overview-value">${value}</span></div>`; }

    function fmt(n) {
        if (n === 0) return '0';
        if (Math.abs(n) < 0.0001) return n.toExponential(4);
        if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 4 });
        return n.toLocaleString(undefined, { maximumFractionDigits: 6 });
    }

    function truncAddr(a) { return a.length > 16 ? a.slice(0, 8) + '…' + a.slice(-6) : a; }
    function truncHash(h) { return h ? h.slice(0, 10) + '…' + h.slice(-8) : '—'; }

    function animateNumber(el, from, to, duration) {
        const start = performance.now();
        function tick(now) {
            const pct = Math.min((now - start) / duration, 1);
            el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - pct, 3)));
            if (pct < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }

})();
