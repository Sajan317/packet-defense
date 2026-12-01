export const GRID_ROWS = 10;
export const GRID_COLS = 16;
export const TILE_SIZE = 48; // 768 x 480 canvas

export const TOWER_SPECS = {
    RATE_LIMITER: {
        kind: 'RATE_LIMITER',
        name: 'Rate Limiter',
        cost: 40,
        range: 130,
        damage: 14,
        cooldown: 0.45,
        color: '#38bdf8',
        description: 'Fast single-target packet throttler.',
    },
    DPI_SCANNER: {
        kind: 'DPI_SCANNER',
        name: 'DPI Scanner',
        cost: 75,
        range: 165,
        damage: 45,
        cooldown: 1.2,
        color: '#f59e0b',
        description: 'High-damage deep packet inspection.',
    },
    HONEYPOT: {
        kind: 'HONEYPOT',
        name: 'Honeypot',
        cost: 60,
        range: 115,
        damage: 6,
        cooldown: 0.35,
        slowFactor: 0.5,
        color: '#a855f7',
        description: 'Traps & slows traffic by 50%.',
    },
};

export const PACKET_SPECS = {
    SYN_FLOOD: {
        kind: 'SYN_FLOOD',
        speed: 95,
        hp: 40,
        reward: 8,
        color: '#fb7185',
    },
    SQL_INJECTION: {
        kind: 'SQL_INJECTION',
        speed: 65,
        hp: 110,
        reward: 15,
        color: '#f97316',
    },
    TROJAN_PAYLOAD: {
        kind: 'TROJAN_PAYLOAD',
        speed: 45,
        hp: 260,
        reward: 30,
        color: '#ef4444',
    },
};