import { useEffect, useRef, useState } from 'react';
import { GRID_COLS, GRID_ROWS, TILE_SIZE, TOWER_SPECS } from './data/configs.js';
import { GameSimulation } from './engine/simulation.js';
import { renderSimulation } from './renderer/canvasRenderer.js';

const FIXED_DT = 1 / 60;

export default function App() {
    const canvasRef = useRef(null);
    const simRef = useRef(null);
    const hoverRef = useRef(null);
    const selectedTowerRef = useRef('RATE_LIMITER');

    if (!simRef.current) {
        simRef.current = new GameSimulation();
    }

    const [selectedTower, setSelectedTower] = useState('RATE_LIMITER');
    const [hud, setHud] = useState({
        bandwidth: simRef.current.bandwidth,
        coreIntegrity: simRef.current.coreIntegrity,
        score: simRef.current.score,
        wave: simRef.current.wave,
        status: simRef.current.status,
        waveActive: false,
    });

    useEffect(() => {
        selectedTowerRef.current = selectedTower;
    }, [selectedTower]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const sim = simRef.current;
        if (!canvas || !ctx || !sim) return;

        let rafId = 0;
        let lastTime = performance.now();
        let accumulator = 0;
        let hudSyncTimer = 0;

        const frame = (now) => {
            const rawDt = (now - lastTime) / 1000;
            lastTime = now;
            const clampedDt = Math.min(rawDt, 0.1);
            accumulator += clampedDt;

            while (accumulator >= FIXED_DT) {
                sim.step(FIXED_DT);
                accumulator -= FIXED_DT;
            }

            renderSimulation(ctx, sim, hoverRef.current, selectedTowerRef.current);

            hudSyncTimer += clampedDt;
            if (hudSyncTimer >= 0.1) {
                hudSyncTimer = 0;
                setHud({
                    bandwidth: sim.bandwidth,
                    coreIntegrity: sim.coreIntegrity,
                    score: sim.score,
                    wave: sim.wave,
                    status: sim.status,
                    waveActive: sim.hasActiveWave(),
                });
            }

            rafId = requestAnimationFrame(frame);
        };

        rafId = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(rafId);
    }, []);

    const getCellFromEvent = (e) => {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return null;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const col = Math.floor(x / TILE_SIZE);
        const row = Math.floor(y / TILE_SIZE);
        if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
        return { row, col };
    };

    const handleMouseMove = (e) => {
        hoverRef.current = getCellFromEvent(e);
    };

    const handleMouseLeave = () => {
        hoverRef.current = null;
    };

    const handleCanvasClick = (e) => {
        const cell = getCellFromEvent(e);
        const sim = simRef.current;
        if (!cell || !sim) return;

        if (sim.tryPlaceTower(cell.row, cell.col, selectedTowerRef.current)) {
            setHud((prev) => ({ ...prev, bandwidth: sim.bandwidth }));
        }
    };

    const handleStartWave = () => {
        const sim = simRef.current;
        if (!sim) return;
        sim.startNextWave();
        setHud((prev) => ({
            ...prev,
            wave: sim.wave,
            waveActive: sim.hasActiveWave(),
        }));
    };

    const handleRestart = () => {
        const sim = simRef.current;
        if (!sim) return;
        sim.reset();
        setHud({
            bandwidth: sim.bandwidth,
            coreIntegrity: sim.coreIntegrity,
            score: sim.score,
            wave: sim.wave,
            status: sim.status,
            waveActive: false,
        });
    };

    return (
        <main
            style={{
                minHeight: '100vh',
                backgroundColor: '#020617',
                color: '#f8fafc',
                fontFamily: 'system-ui, -apple-system, sans-serif',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '1.25rem',
                gap: '0.85rem',
            }}
        >
            <header
                style={{
                    width: `${GRID_COLS * TILE_SIZE}px`,
                    maxWidth: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                }}
            >
                <div>
                    <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Packet-Defense</h1>
                    <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                        Dynamic A* Routing &amp; Object-Pooled Tower Defense
                    </span>
                </div>

                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.95rem', fontWeight: 600 }}>
                    <span>Bandwidth: ${hud.bandwidth}</span>
                    <span>Core HP: {hud.coreIntegrity}</span>
                    <span>Wave: {hud.wave}</span>
                    <span>Score: {hud.score}</span>
                </div>
            </header>

            <div style={{ position: 'relative' }}>
                <canvas
                    ref={canvasRef}
                    width={GRID_COLS * TILE_SIZE}
                    height={GRID_ROWS * TILE_SIZE}
                    onMouseMove={handleMouseMove}
                    onMouseLeave={handleMouseLeave}
                    onClick={handleCanvasClick}
                    style={{
                        display: 'block',
                        border: '1px solid #334155',
                        borderRadius: '6px',
                        cursor: 'crosshair',
                        maxWidth: '100%',
                    }}
                />

                {hud.status === 'GAME_OVER' && (
                    <div
                        style={{
                            position: 'absolute',
                            inset: 0,
                            backgroundColor: 'rgba(2, 6, 23, 0.82)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.75rem',
                            borderRadius: '6px',
                        }}
                    >
                        <h2 style={{ margin: 0, color: '#f87171' }}>Core Compromised</h2>
                        <p style={{ margin: 0 }}>Final Score: {hud.score} | Waves Survived: {hud.wave}</p>
                        <button
                            type="button"
                            onClick={handleRestart}
                            style={{
                                padding: '0.5rem 1rem',
                                borderRadius: '6px',
                                border: 'none',
                                backgroundColor: '#38bdf8',
                                color: '#020617',
                                fontWeight: 700,
                                cursor: 'pointer',
                            }}
                        >
                            Restart Simulation
                        </button>
                    </div>
                )}
            </div>

            <section
                style={{
                    width: `${GRID_COLS * TILE_SIZE}px`,
                    maxWidth: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                }}
            >
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {Object.values(TOWER_SPECS).map((spec) => {
                        const active = selectedTower === spec.kind;
                        return (
                            <button
                                key={spec.kind}
                                type="button"
                                onClick={() => setSelectedTower(spec.kind)}
                                style={{
                                    padding: '0.5rem 0.75rem',
                                    borderRadius: '6px',
                                    border: active ? `2px solid ${spec.color}` : '1px solid #334155',
                                    backgroundColor: active ? '#1e293b' : '#0f172a',
                                    color: '#f8fafc',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                }}
                            >
                                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                                    {spec.name} (${spec.cost})
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                                    {spec.description}
                                </div>
                            </button>
                        );
                    })}
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                        type="button"
                        onClick={handleStartWave}
                        disabled={hud.waveActive || hud.status !== 'PLAYING'}
                        style={{
                            padding: '0.6rem 1rem',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: hud.waveActive ? '#334155' : '#22c55e',
                            color: hud.waveActive ? '#94a3b8' : '#020617',
                            fontWeight: 700,
                            cursor: hud.waveActive ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {hud.waveActive ? 'Wave In Progress' : 'Launch Wave'}
                    </button>
                    <button
                        type="button"
                        onClick={handleRestart}
                        style={{
                            padding: '0.6rem 0.85rem',
                            borderRadius: '6px',
                            border: '1px solid #475569',
                            backgroundColor: 'transparent',
                            color: '#e2e8f0',
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        Reset
                    </button>
                </div>
            </section>
        </main>
    );
}