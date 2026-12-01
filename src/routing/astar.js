function manhattan(a, b) {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function isWalkable(cell) {
    return cell === 'EMPTY' || cell === 'ENTRY' || cell === 'CORE';
}

export function findShortestPath(grid, start, goal) {
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;
    if (rows === 0 || cols === 0) return [];

    const open = [];
    const closed = new Set();
    const key = (r, c) => `${r},${c}`;

    open.push({
        row: start.row,
        col: start.col,
        g: 0,
        h: manhattan(start, goal),
        f: manhattan(start, goal),
        parent: null,
    });

    const dirs = [
        { dr: -1, dc: 0 },
        { dr: 1, dc: 0 },
        { dr: 0, dc: -1 },
        { dr: 0, dc: 1 },
    ];

    while (open.length > 0) {
        open.sort((a, b) => (a.f !== b.f ? a.f - b.f : a.h - b.h));
        const current = open.shift();

        if (current.row === goal.row && current.col === goal.col) {
            const path = [];
            let curr = current;
            while (curr) {
                path.push({ row: curr.row, col: curr.col });
                curr = curr.parent;
            }
            return path.reverse();
        }

        closed.add(key(current.row, current.col));

        for (const { dr, dc } of dirs) {
            const nr = current.row + dr;
            const nc = current.col + dc;

            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
            if (closed.has(key(nr, nc))) continue;
            if (!isWalkable(grid[nr][nc])) continue;

            const gScore = current.g + 1;
            const existing = open.find((n) => n.row === nr && n.col === nc);

            if (!existing) {
                const hScore = manhattan({ row: nr, col: nc }, goal);
                open.push({
                    row: nr,
                    col: nc,
                    g: gScore,
                    h: hScore,
                    f: gScore + hScore,
                    parent: current,
                });
            } else if (gScore < existing.g) {
                existing.g = gScore;
                existing.f = gScore + existing.h;
                existing.parent = current;
            }
        }
    }

    return [];
}