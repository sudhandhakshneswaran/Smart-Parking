import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ValidatorDashboard() {
    const { user, logout, apiFetch } = useAuth();
    const [data, setData] = useState({ stats: {}, active: [], completed: [] });
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState(null);
    const [showFlagModal, setShowFlagModal] = useState(false);
    const [flagForm, setFlagForm] = useState({ slot_id: '', vehicle_found: '', remarks: '' });
    const [allSlots, setAllSlots] = useState([]);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const daily = await apiFetch('/parking/daily');
            setData(daily);
        } catch (err) {
            showMsg('error', err.message);
        } finally {
            setLoading(false);
        }
    }, [apiFetch]);

    useEffect(() => { fetchData(); }, [fetchData]);

    function showMsg(type, text) {
        setMessage({ type, text });
        setTimeout(() => setMessage(null), 4000);
    }

    async function openFlagModal() {
        try {
            // Fetch ALL active slots from the server (not just checked-in ones)
            const slotsData = await apiFetch('/slots/list');
            setAllSlots(slotsData.slots || []);
            setShowFlagModal(true);
        } catch (err) {
            showMsg('error', err.message);
        }
    }

    async function submitFlag(e) {
        e.preventDefault();
        if (!flagForm.slot_id) return showMsg('error', 'Select a slot');
        if (!flagForm.vehicle_found.trim()) return showMsg('error', 'Vehicle number is required');
        try {
            const res = await apiFetch('/flags/create', {
                method: 'POST',
                body: JSON.stringify(flagForm),
            });
            showMsg('success', res.message);
            setShowFlagModal(false);
            setFlagForm({ slot_id: '', vehicle_found: '', remarks: '' });
            fetchData();
        } catch (err) {
            showMsg('error', err.message);
        }
    }

    function formatTime(isoStr) {
        if (!isoStr) return '—';
        return new Date(isoStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }

    const stats = data.stats || {};

    return (
        <div className="app-shell fade-in">
            <header className="app-header">
                <div className="logo">
                    <span className="logo-icon">🔍</span>
                    <span>Validator</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="user-badge">
                        <span className="role-dot" style={{ background: 'var(--accent-blue)' }}></span>
                        {user?.name?.split(' ')[0]}
                    </div>
                    <button className="btn btn-sm btn-secondary" onClick={logout}>↗ Logout</button>
                </div>
            </header>

            <main className="app-content">
                {message && (
                    <div className={`alert alert-${message.type}`}>
                        <span>{message.type === 'success' ? '✅' : '⚠️'}</span>
                        {message.text}
                    </div>
                )}

                {/* Stats */}
                <div className="stats-row">
                    <div className="stat-card">
                        <div className="stat-value">{stats.activeCheckins || 0}</div>
                        <div className="stat-label">Active Now</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{stats.occupancyRate || 0}%</div>
                        <div className="stat-label">Occupied</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{stats.completedCheckouts || 0}</div>
                        <div className="stat-label">Completed</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{stats.flaggedVehicles || 0}</div>
                        <div className="stat-label">Flagged</div>
                    </div>
                </div>

                {/* Flag Button */}
                <button className="btn btn-danger btn-block mb-24" onClick={openFlagModal}>
                    🚩 Flag Unauthorized Vehicle
                </button>

                {loading ? (
                    <div className="loading"><div className="spinner"></div></div>
                ) : (
                    <>
                        {/* Active Check-ins */}
                        <div className="section-header">
                            <h3>🟢 Active Check-ins</h3>
                            <span className="badge badge-success">{data.active?.length || 0}</span>
                        </div>
                        <div className="glass-card mb-24" style={{ padding: 0, overflow: 'hidden' }}>
                            {data.active?.length === 0 ? (
                                <div className="empty-state">
                                    <span className="icon">🏖️</span>
                                    <p>No active check-ins right now</p>
                                </div>
                            ) : (
                                <table className="log-table">
                                    <thead>
                                        <tr><th>Slot</th><th>Employee</th><th>Vehicle</th><th>In</th></tr>
                                    </thead>
                                    <tbody>
                                        {data.active?.map(log => (
                                            <tr key={log.id}>
                                                <td><strong>{log.slot_number}</strong></td>
                                                <td>{log.name}<br /><span className="text-muted text-sm">{log.employee_id}</span></td>
                                                <td>{log.user_vehicle || '—'}</td>
                                                <td>{formatTime(log.checkin_time)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Completed Checkouts */}
                        <div className="section-header">
                            <h3>✅ Completed Checkouts</h3>
                            <span className="badge badge-info">{data.completed?.length || 0}</span>
                        </div>
                        <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
                            {data.completed?.length === 0 ? (
                                <div className="empty-state">
                                    <span className="icon">📭</span>
                                    <p>No completed checkouts today</p>
                                </div>
                            ) : (
                                <table className="log-table">
                                    <thead>
                                        <tr><th>Slot</th><th>Employee</th><th>In</th><th>Out</th></tr>
                                    </thead>
                                    <tbody>
                                        {data.completed?.map(log => (
                                            <tr key={log.id}>
                                                <td><strong>{log.slot_number}</strong></td>
                                                <td>{log.name}</td>
                                                <td>{formatTime(log.checkin_time)}</td>
                                                <td>{formatTime(log.checkout_time)}{log.auto_closed ? ' ⚡' : ''}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Flagged */}
                        {data.flags?.length > 0 && (
                            <>
                                <div className="section-header mt-24">
                                    <h3>🚩 Flags Today</h3>
                                    <span className="badge badge-danger">{data.flags.length}</span>
                                </div>
                                <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
                                    {data.flags.map(f => (
                                        <div key={f.id} className="list-item">
                                            <div className="item-info">
                                                <span className="item-title">Slot {f.slot_number}</span>
                                                <span className="item-subtitle">Vehicle: {f.vehicle_found || '—'} · {f.remarks || 'No remarks'}</span>
                                            </div>
                                            <span className="badge badge-warning">Open</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </>
                )}
            </main>

            {/* Flag Modal */}
            {showFlagModal && (
                <div className="modal-overlay" onClick={() => setShowFlagModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-handle" />
                        <h3>🚩 Flag Unauthorized Vehicle</h3>
                        <form onSubmit={submitFlag}>
                            <div className="form-group">
                                <label className="form-label">Slot</label>
                                <select
                                    className="form-input"
                                    value={flagForm.slot_id}
                                    onChange={e => setFlagForm(p => ({ ...p, slot_id: e.target.value }))}
                                    required
                                >
                                    <option value="">Select a slot</option>
                                    {allSlots.map(s => (
                                        <option key={s.id} value={s.id}>{s.slot_number}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Vehicle Number Found *</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. KA-01-XY-9999"
                                    value={flagForm.vehicle_found}
                                    onChange={e => setFlagForm(p => ({ ...p, vehicle_found: e.target.value }))}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Remarks</label>
                                <textarea
                                    className="form-input"
                                    placeholder="Any additional details..."
                                    value={flagForm.remarks}
                                    onChange={e => setFlagForm(p => ({ ...p, remarks: e.target.value }))}
                                />
                            </div>

                            <div className="flex gap-8">
                                <button type="button" className="btn btn-secondary" style={{ flex: 1 }}
                                    onClick={() => setShowFlagModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-danger" style={{ flex: 1 }}>Submit Flag</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
