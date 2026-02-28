import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function EmployeeDashboard() {
    const { user, logout, apiFetch } = useAuth();
    const [slots, setSlots] = useState([]);
    const [myBooking, setMyBooking] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [message, setMessage] = useState(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [slotsData, bookingData] = await Promise.all([
                apiFetch('/slots/available'),
                apiFetch('/my-booking'),
            ]);
            setSlots(slotsData.slots || []);
            setMyBooking(bookingData.booking || null);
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

    async function handleSelectSlot(slotId) {
        if (myBooking) return;
        setActionLoading(true);
        try {
            const data = await apiFetch('/slots/select', {
                method: 'POST',
                body: JSON.stringify({ slot_id: slotId }),
            });
            showMsg('success', data.message);
            await fetchData();
        } catch (err) {
            showMsg('error', err.message);
        } finally {
            setActionLoading(false);
        }
    }

    async function handleCheckout() {
        setActionLoading(true);
        try {
            const data = await apiFetch('/check-out', { method: 'POST' });
            showMsg('success', data.message);
            await fetchData();
        } catch (err) {
            showMsg('error', err.message);
        } finally {
            setActionLoading(false);
        }
    }

    function formatTime(isoStr) {
        if (!isoStr) return '—';
        return new Date(isoStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }

    const availableCount = slots.filter(s => s.available && s.status === 'active').length;
    const totalActive = slots.filter(s => s.status === 'active').length;

    return (
        <div className="app-shell fade-in">
            <header className="app-header">
                <div className="logo">
                    <span className="logo-icon">🚗</span>
                    <span>Smart Parking</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="user-badge">
                        <span className="role-dot"></span>
                        {user?.name?.split(' ')[0]}
                    </div>
                    <button className="btn btn-sm btn-secondary" onClick={logout}>
                        ↗ Logout
                    </button>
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
                        <div className="stat-value">{availableCount}</div>
                        <div className="stat-label">Available</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{totalActive - availableCount}</div>
                        <div className="stat-label">Occupied</div>
                    </div>
                </div>

                {/* Current Booking */}
                {myBooking && !myBooking.checkout_time && (
                    <div className="glass-card booking-card mb-24 scale-in">
                        <div className="booking-slot">🅿️ {myBooking.slot_number}</div>
                        <div className="booking-details">
                            <div className="booking-detail">
                                <span className="label">Check-in</span>
                                <span className="value">{formatTime(myBooking.checkin_time)}</span>
                            </div>
                            <div className="booking-detail">
                                <span className="label">Vehicle</span>
                                <span className="value">{myBooking.vehicle_id || 'N/A'}</span>
                            </div>
                            <div className="booking-detail">
                                <span className="label">Date</span>
                                <span className="value">{myBooking.parking_date}</span>
                            </div>
                            <div className="booking-detail">
                                <span className="label">Status</span>
                                <span className="value" style={{ color: 'var(--accent-green)' }}>● Active</span>
                            </div>
                        </div>
                        <button
                            className="btn btn-danger btn-block"
                            onClick={handleCheckout}
                            disabled={actionLoading}
                        >
                            {actionLoading ? '⏳ Processing...' : '🚪 Check Out'}
                        </button>
                    </div>
                )}

                {myBooking && myBooking.checkout_time && (
                    <div className="glass-card mb-24">
                        <div className="text-center" style={{ padding: '12px 0' }}>
                            <span style={{ fontSize: '2rem' }}>✅</span>
                            <p className="mt-8 fw-600">Checked out from {myBooking.slot_number}</p>
                            <p className="text-sm text-muted mt-8">
                                {formatTime(myBooking.checkin_time)} → {formatTime(myBooking.checkout_time)}
                            </p>
                            <span className="badge badge-info mt-8">Slot used for today</span>
                        </div>
                    </div>
                )}

                {/* Slot Grid */}
                <div className="section-header">
                    <h2>🅿️ Parking Slots</h2>
                    <span className="badge badge-neutral">{totalActive} total</span>
                </div>

                {loading ? (
                    <div className="loading"><div className="spinner"></div></div>
                ) : (
                    <>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12, display: 'flex', gap: 16 }}>
                            <span>🟢 Available</span>
                            <span>🔴 Occupied</span>
                            <span>🟣 Your Slot</span>
                        </div>
                        <div className="slot-grid">
                            {slots.filter(s => s.status === 'active').map(slot => {
                                const isMine = myBooking && myBooking.slot_id === slot.id && !myBooking.checkout_time;
                                const isAvailable = slot.available && !myBooking;
                                const isOccupied = !slot.available && !isMine;

                                return (
                                    <div
                                        key={slot.id}
                                        className={`slot-cell ${isMine ? 'mine' : isAvailable ? 'available' : isOccupied ? 'occupied' : 'disabled'}`}
                                        onClick={() => isAvailable && !actionLoading && handleSelectSlot(slot.id)}
                                        title={isMine ? 'Your slot' : isAvailable ? 'Click to book' : 'Occupied'}
                                    >
                                        <span className="slot-icon">{isMine ? '🚙' : isOccupied ? '🚗' : '🅿️'}</span>
                                        <span>{slot.slot_number}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
