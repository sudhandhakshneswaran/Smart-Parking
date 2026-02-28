import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AdminDashboard() {
    const { user, logout, apiFetch } = useAuth();
    const [tab, setTab] = useState('monitor');
    const [data, setData] = useState({ stats: {}, active: [], completed: [], flags: [] });
    const [pending, setPending] = useState([]);
    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState(null);
    const [newSlot, setNewSlot] = useState('');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [daily, users, slotsData] = await Promise.all([
                apiFetch('/parking/daily'),
                apiFetch('/users/pending'),
                apiFetch('/slots/all'),
            ]);
            setData(daily);
            setPending(users.users || []);
            setSlots(slotsData.slots || []);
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

    async function approveUser(userId, action) {
        try {
            const res = await apiFetch('/users/approve', {
                method: 'POST',
                body: JSON.stringify({ user_id: userId, action }),
            });
            showMsg('success', res.message);
            fetchData();
        } catch (err) { showMsg('error', err.message); }
    }

    async function addSlot(e) {
        e.preventDefault();
        if (!newSlot.trim()) return;
        try {
            const res = await apiFetch('/slots/add', {
                method: 'POST',
                body: JSON.stringify({ slot_number: newSlot.trim().toUpperCase() }),
            });
            showMsg('success', res.message);
            setNewSlot('');
            fetchData();
        } catch (err) { showMsg('error', err.message); }
    }

    async function disableSlot(id) {
        try {
            const res = await apiFetch(`/slots/${id}`, { method: 'DELETE' });
            showMsg('success', res.message);
            fetchData();
        } catch (err) { showMsg('error', err.message); }
    }

    async function forceCheckout(logId) {
        try {
            const res = await apiFetch('/force-checkout', {
                method: 'POST',
                body: JSON.stringify({ log_id: logId }),
            });
            showMsg('success', res.message);
            fetchData();
        } catch (err) { showMsg('error', err.message); }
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
                    <span className="logo-icon">🛡️</span>
                    <span>Admin Panel</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="user-badge">
                        <span className="role-dot" style={{ background: 'var(--accent-yellow)' }}></span>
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

                {/* Tabs */}
                <div className="tabs">
                    <button className={`tab ${tab === 'monitor' ? 'active' : ''}`} onClick={() => setTab('monitor')}>
                        📊 Monitor
                    </button>
                    <button className={`tab ${tab === 'approvals' ? 'active' : ''}`} onClick={() => setTab('approvals')}>
                        👥 Approvals {pending.length > 0 && <span style={{ marginLeft: 4 }}>({pending.length})</span>}
                    </button>
                    <button className={`tab ${tab === 'slots' ? 'active' : ''}`} onClick={() => setTab('slots')}>
                        🅿️ Slots
                    </button>
                </div>

                {loading ? (
                    <div className="loading"><div className="spinner"></div></div>
                ) : (
                    <>
                        {/* MONITOR TAB */}
                        {tab === 'monitor' && (
                            <div className="fade-in">
                                <div className="stats-row">
                                    <div className="stat-card">
                                        <div className="stat-value">{stats.totalSlots || 0}</div>
                                        <div className="stat-label">Total Slots</div>
                                    </div>
                                    <div className="stat-card">
                                        <div className="stat-value">{stats.occupancyRate || 0}%</div>
                                        <div className="stat-label">Occupancy</div>
                                    </div>
                                    <div className="stat-card">
                                        <div className="stat-value">{stats.activeCheckins || 0}</div>
                                        <div className="stat-label">Active</div>
                                    </div>
                                    <div className="stat-card">
                                        <div className="stat-value">{stats.completedCheckouts || 0}</div>
                                        <div className="stat-label">Completed</div>
                                    </div>
                                </div>

                                {/* Active Check-ins */}
                                <div className="section-header mt-24">
                                    <h3>🟢 Active Check-ins</h3>
                                    <span className="badge badge-success">{data.active?.length || 0}</span>
                                </div>
                                <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
                                    {data.active?.length === 0 ? (
                                        <div className="empty-state">
                                            <span className="icon">🏖️</span>
                                            <p>No active check-ins</p>
                                        </div>
                                    ) : (
                                        <table className="log-table">
                                            <thead>
                                                <tr>
                                                    <th>Slot</th>
                                                    <th>Employee</th>
                                                    <th>In</th>
                                                    <th></th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {data.active?.map(log => (
                                                    <tr key={log.id}>
                                                        <td><strong>{log.slot_number}</strong></td>
                                                        <td>{log.name}<br /><span className="text-muted text-sm">{log.employee_id}</span></td>
                                                        <td>{formatTime(log.checkin_time)}</td>
                                                        <td>
                                                            <button className="btn btn-danger btn-sm" onClick={() => forceCheckout(log.id)}>
                                                                Force Out
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>

                                {/* Completed */}
                                <div className="section-header mt-24">
                                    <h3>✅ Completed</h3>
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

                                {/* Flags */}
                                {data.flags?.length > 0 && (
                                    <>
                                        <div className="section-header mt-24">
                                            <h3>🚩 Flagged Vehicles</h3>
                                            <span className="badge badge-danger">{data.flags.length}</span>
                                        </div>
                                        <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
                                            <table className="log-table">
                                                <thead>
                                                    <tr><th>Slot</th><th>Vehicle</th><th>Remarks</th><th>By</th></tr>
                                                </thead>
                                                <tbody>
                                                    {data.flags.map(f => (
                                                        <tr key={f.id}>
                                                            <td><strong>{f.slot_number}</strong></td>
                                                            <td>{f.vehicle_found || '—'}</td>
                                                            <td>{f.remarks || '—'}</td>
                                                            <td>{f.flagged_by_name}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* APPROVALS TAB */}
                        {tab === 'approvals' && (
                            <div className="fade-in">
                                <h3 className="mb-16">👥 Pending Registrations</h3>
                                {pending.length === 0 ? (
                                    <div className="glass-card">
                                        <div className="empty-state">
                                            <span className="icon">✨</span>
                                            <p>No pending registrations</p>
                                        </div>
                                    </div>
                                ) : (
                                    pending.map(u => (
                                        <div key={u.id} className="glass-card mb-16">
                                            <div className="list-item" style={{ padding: 0, borderBottom: 'none', flexWrap: 'wrap', gap: 12 }}>
                                                <div className="item-info">
                                                    <span className="item-title">{u.name}</span>
                                                    <span className="item-subtitle">{u.employee_id} · {u.email}</span>
                                                    {u.vehicle_id && <span className="item-subtitle">🚗 {u.vehicle_id}</span>}
                                                </div>
                                                <div className="item-actions">
                                                    <button className="btn btn-success btn-sm" onClick={() => approveUser(u.id, 'approved')}>
                                                        ✅ Approve
                                                    </button>
                                                    <button className="btn btn-danger btn-sm" onClick={() => approveUser(u.id, 'rejected')}>
                                                        ❌ Reject
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* SLOTS TAB */}
                        {tab === 'slots' && (
                            <div className="fade-in">
                                <h3 className="mb-16">🅿️ Slot Management</h3>

                                <form onSubmit={addSlot} className="flex gap-8 mb-24">
                                    <input
                                        type="text"
                                        className="form-input"
                                        placeholder="New slot e.g. C1"
                                        value={newSlot}
                                        onChange={e => setNewSlot(e.target.value)}
                                        style={{ flex: 1 }}
                                    />
                                    <button type="submit" className="btn btn-primary">Add</button>
                                </form>

                                <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
                                    {slots.map(slot => (
                                        <div key={slot.id} className="list-item">
                                            <div className="item-info">
                                                <span className="item-title">
                                                    {slot.slot_number}
                                                    {slot.status === 'disabled' && <span className="badge badge-danger" style={{ marginLeft: 8 }}>Disabled</span>}
                                                </span>
                                                <span className="item-subtitle">
                                                    {slot.occupancy
                                                        ? `🔴 ${slot.occupancy.name} (${slot.occupancy.employee_id})`
                                                        : slot.status === 'active' ? '🟢 Available' : '⚫ Disabled'}
                                                </span>
                                            </div>
                                            <div className="item-actions">
                                                {slot.status === 'active' && (
                                                    <button className="btn btn-sm btn-secondary" onClick={() => disableSlot(slot.id)}>
                                                        Disable
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}
