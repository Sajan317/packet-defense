import { GRID_COLS, GRID_ROWS, PACKET_SPECS, TILE_SIZE, TOWER_SPECS } from '../data/configs.js';

export function renderSimulation(ctx, sim, hoverCell, selectedTowerKind) {
    const width = GRID_COLS * TILE_SIZE;
    const height = GRID_ROWS * TILE_SIZE;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    // 1. Draw grid cells
    for (let row = 0; row < GRID_ROWS; row++) {
        for (let col = 0; col < GRID_COLS; col++) {
            const x = col * TILE_SIZE;
            const y = row * TILE_SIZE;
            const cell = sim.grid[row][col];

            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

            if (cell === 'BLOCKED') {
                ctx.fillStyle = '#334155';
                ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
            } else if (cell === 'ENTRY') {
                ctx.fillStyle = '#0284c7';
                ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                ctx.fillStyle = '#e0f2fe';
                ctx.font = 'bold 10px sans-serif';
                ctx.fillText('IN', x + 15, y + 28);
            } else if (cell === 'CORE') {
                ctx.fillStyle = '#16a34a';
                ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                ctx.fillStyle = '#dcfce7';
                ctx.font = 'bold 10px sans-serif';
                ctx.fillText('CORE', x + 10, y + 28);
            }
        }
    }

    // 2. Draw active A* route
    if (sim.currentPath.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        sim.currentPath.forEach((node, idx) => {
            const cx = (node.col + 0.5) * TILE_SIZE;
            const cy = (node.row + 0.5) * TILE_SIZE;
            if (idx === 0) ctx.moveTo(cx, cy);
            else ctx.lineTo(cx, cy);
        });
        ctx.stroke();
        ctx.restore();
    }

    // 3. Draw hover preview & placement range
    if (hoverCell && sim.status === 'PLAYING') {
        const { row, col } = hoverCell;
        if (row >= 0 && row < GRID_ROWS && col >= 0 && col < GRID_COLS) {
            const cx = (col + 0.5) * TILE_SIZE;
            const cy = (row + 0.5) * TILE_SIZE;
            const spec = TOWER_SPECS[selectedTowerKind];
            const canPlace = sim.grid[row][col] === 'EMPTY' && sim.bandwidth >= spec.cost;

            ctx.fillStyle = canPlace ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)';
            ctx.fillRect(col * TILE_SIZE + 2, row * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);

            if (spec) {
                ctx.save();
                ctx.strokeStyle = canPlace ? 'rgba(56, 189, 248, 0.5)' : 'rgba(248, 113, 113, 0.45)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(cx, cy, spec.range, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    // 4. Draw towers
    for (const t of sim.towers) {
        const spec = TOWER_SPECS[t.kind];
        const cx = (t.col + 0.5) * TILE_SIZE;
        const cy = (t.row + 0.5) * TILE_SIZE;

        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.arc(cx, cy, TILE_SIZE * 0.34, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    // 5. Draw active packets from object pool
    for (const p of sim.packetPool) {
        if (!p.active) continue;
        const spec = PACKET_SPECS[p.kind];
        const radius = p.kind === 'TROJAN_PAYLOAD' ? 12 : p.kind === 'SQL_INJECTION' ? 10 : 8;

        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Health bar above packet
        const barW = 22;
        const barH = 4;
        const hpRatio = Math.max(0, p.hp / p.maxHp);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(p.x - barW / 2, p.y - radius - 8, barW, barH);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x - barW / 2, p.y - radius - 8, barW * hpRatio, barH);
    }

    // 6. Draw attack beams
    for (const b of sim.beams) {
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(b.fromX, b.fromY);
        ctx.lineTo(b.toX, b.toY);
        ctx.stroke();
        ctx.restore();
    }
}