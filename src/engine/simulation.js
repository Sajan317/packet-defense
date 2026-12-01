import {
    GRID_COLS,
    GRID_ROWS,
    PACKET_SPECS,
    TILE_SIZE,
    TOWER_SPECS,
} from '../data/configs.js';
import { findShortestPath } from '../routing/astar.js';

export class GameSimulation {
    constructor() {
        this.grid = [];
        this.entry = { row: 4, col: 0 };
        this.core = { row: 4, col: GRID_COLS - 1 };
        this.currentPath = [];

        // Pre-allocated object pool to avoid garbage collection spikes during large waves
        this.poolSize = 200;
        this.packetPool = Array.from({ length: this.poolSize }, (_, idx) => ({
            id: idx + 1,
            active: false,
            kind: 'SYN_FLOOD',
            x: 0,
            y: 0,
            speed: 0,
            hp: 0,
            maxHp: 1,
            reward: 0,
            pathIndex: 0,
        }));

        this.towers = [];
        this.beams = [];

        this.status = 'MENU';
        this.bandwidth = 140;
        this.coreIntegrity = 20;
        this.score = 0;
        this.wave = 0;

        this.spawnQueue = [];
        this.spawnTimer = 0;
        this.nextEntityId = 1;

        this.reset();
    }

    reset() {
        this.grid = Array.from({ length: GRID_ROWS }, () =>
            Array.from({ length: GRID_COLS }, () => 'EMPTY')
        );

        // Static firewall obstacles to create routing chokepoints
        const obstacles = [
            { row: 2, col: 4 },
            { row: 3, col: 4 },
            { row: 6, col: 7 },
            { row: 7, col: 7 },
            { row: 2, col: 11 },
            { row: 3, col: 11 },
            { row: 4, col: 11 },
        ];
        for (const obs of obstacles) {
            this.grid[obs.row][obs.col] = 'BLOCKED';
        }

        this.grid[this.entry.row][this.entry.col] = 'ENTRY';
        this.grid[this.core.row][this.core.col] = 'CORE';

        for (const p of this.packetPool) {
            p.active = false;
        }

        this.towers = [];
        this.beams = [];
        this.spawnQueue = [];
        this.spawnTimer = 0;
        this.bandwidth = 140;
        this.coreIntegrity = 20;
        this.score = 0;
        this.wave = 0;
        this.status = 'PLAYING';
        this.currentPath = findShortestPath(this.grid, this.entry, this.core);
    }

    startNextWave() {
        if (this.status !== 'PLAYING' || this.spawnQueue.length > 0) return;

        this.wave += 1;
        const queue = [];
        const synCount = 6 + this.wave * 3;
        const sqlCount = Math.max(0, (this.wave - 1) * 2);
        const trojanCount = this.wave >= 3 ? Math.floor(this.wave / 2) : 0;

        for (let i = 0; i < synCount; i++) queue.push('SYN_FLOOD');
        for (let i = 0; i < sqlCount; i++) queue.push('SQL_INJECTION');
        for (let i = 0; i < trojanCount; i++) queue.push('TROJAN_PAYLOAD');

        this.spawnQueue = queue;
        this.spawnTimer = 0.2;
    }

    tryPlaceTower(row, col, kind) {
        if (this.status !== 'PLAYING') return false;
        if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return false;
        if (this.grid[row][col] !== 'EMPTY') return false;

        const spec = TOWER_SPECS[kind];
        if (!spec || this.bandwidth < spec.cost) return false;

        // Tentatively place tower and verify A* path still exists
        this.grid[row][col] = 'TOWER';
        const newPath = findShortestPath(this.grid, this.entry, this.core);

        if (newPath.length === 0) {
            this.grid[row][col] = 'EMPTY';
            return false;
        }

        this.bandwidth -= spec.cost;
        this.currentPath = newPath;
        this.towers.push({
            id: this.nextEntityId++,
            kind,
            row,
            col,
            range: spec.range,
            damage: spec.damage,
            cooldown: spec.cooldown,
            timer: 0,
        });

        // Re-align active packets to the nearest node on the updated path
        for (const p of this.packetPool) {
            if (!p.active) continue;
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let i = 0; i < newPath.length; i++) {
                const wx = (newPath[i].col + 0.5) * TILE_SIZE;
                const wy = (newPath[i].row + 0.5) * TILE_SIZE;
                const d = Math.hypot(wx - p.x, wy - p.y);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
            p.pathIndex = Math.min(bestIdx + 1, newPath.length - 1);
        }

        return true;
    }

    acquirePacket(kind) {
        const slot = this.packetPool.find((p) => !p.active);
        if (!slot) return;

        const spec = PACKET_SPECS[kind];
        const hpScale = 1 + (this.wave - 1) * 0.18;

        slot.active = true;
        slot.kind = kind;
        slot.x = (this.entry.col + 0.5) * TILE_SIZE;
        slot.y = (this.entry.row + 0.5) * TILE_SIZE;
        slot.speed = spec.speed;
        slot.maxHp = Math.round(spec.hp * hpScale);
        slot.hp = slot.maxHp;
        slot.reward = spec.reward;
        slot.pathIndex = this.currentPath.length > 1 ? 1 : 0;
    }

    // Fixed-timestep update (dt in seconds)
    step(dt) {
        if (this.status !== 'PLAYING') return;

        // 1. Wave spawning
        if (this.spawnQueue.length > 0) {
            this.spawnTimer -= dt;
            if (this.spawnTimer <= 0) {
                const nextKind = this.spawnQueue.shift();
                this.acquirePacket(nextKind);
                this.spawnTimer = Math.max(0.25, 0.75 - this.wave * 0.04);
            }
        }

        // 2. Move active packets along A* waypoints
        for (const p of this.packetPool) {
            if (!p.active) continue;

            const targetCell = this.currentPath[p.pathIndex];
            if (!targetCell) {
                p.active = false;
                continue;
            }

            const targetX = (targetCell.col + 0.5) * TILE_SIZE;
            const targetY = (targetCell.row + 0.5) * TILE_SIZE;
            const dx = targetX - p.x;
            const dy = targetY - p.y;
            const dist = Math.hypot(dx, dy);

            let speedMult = 1.0;
            for (const t of this.towers) {
                if (t.kind !== 'HONEYPOT') continue;
                const tx = (t.col + 0.5) * TILE_SIZE;
                const ty = (t.row + 0.5) * TILE_SIZE;
                if (Math.hypot(p.x - tx, p.y - ty) <= t.range) {
                    speedMult = TOWER_SPECS.HONEYPOT.slowFactor ?? 0.5;
                    break;
                }
            }

            const stepDist = p.speed * speedMult * dt;
            if (dist <= stepDist) {
                p.x = targetX;
                p.y = targetY;
                p.pathIndex += 1;

                if (p.pathIndex >= this.currentPath.length) {
                    p.active = false;
                    this.coreIntegrity -= 1;
                    if (this.coreIntegrity <= 0) {
                        this.coreIntegrity = 0;
                        this.status = 'GAME_OVER';
                        return;
                    }
                }
            } else {
                p.x += (dx / dist) * stepDist;
                p.y += (dy / dist) * stepDist;
            }
        }

        // 3. Tower targeting & firing
        for (const t of this.towers) {
            t.timer = Math.max(0, t.timer - dt);
            if (t.timer > 0) continue;

            const tx = (t.col + 0.5) * TILE_SIZE;
            const ty = (t.row + 0.5) * TILE_SIZE;

            let bestTarget = null;
            let highestProgress = -1;

            for (const p of this.packetPool) {
                if (!p.active) continue;
                const d = Math.hypot(p.x - tx, p.y - ty);
                if (d <= t.range && p.pathIndex > highestProgress) {
                    highestProgress = p.pathIndex;
                    bestTarget = p;
                }
            }

            if (bestTarget) {
                t.timer = t.cooldown;
                bestTarget.hp -= t.damage;
                this.beams.push({
                    fromX: tx,
                    fromY: ty,
                    toX: bestTarget.x,
                    toY: bestTarget.y,
                    color: TOWER_SPECS[t.kind].color,
                    ttl: 0.1,
                });

                if (bestTarget.hp <= 0) {
                    bestTarget.active = false;
                    this.bandwidth += bestTarget.reward;
                    this.score += bestTarget.reward * 10;
                }
            }
        }

        // 4. Decay beam visuals
        for (let i = this.beams.length - 1; i >= 0; i--) {
            this.beams[i].ttl -= dt;
            if (this.beams[i].ttl <= 0) {
                this.beams.splice(i, 1);
            }
        }
    }

    hasActiveWave() {
        return (
            this.spawnQueue.length > 0 || this.packetPool.some((p) => p.active)
        );
    }
}