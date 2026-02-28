import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
    const [employeeId, setEmployeeId] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const data = await login(employeeId, password);
            switch (data.user.role) {
                case 'admin': navigate('/admin'); break;
                case 'validator': navigate('/validator'); break;
                default: navigate('/employee'); break;
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-page">
            <div className="glass-card auth-card scale-in">
                <div className="auth-logo">
                    <span className="icon">🚗</span>
                    <h1>Smart Parking</h1>
                    <p>Sign in to manage your parking</p>
                </div>

                {error && (
                    <div className="alert alert-error">
                        <span>⚠️</span> {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Employee / Admin / Validator ID</label>
                        <input
                            id="login-id"
                            type="text"
                            className="form-input"
                            placeholder="e.g. ADMIN001"
                            value={employeeId}
                            onChange={(e) => setEmployeeId(e.target.value)}
                            required
                            autoComplete="username"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            id="login-password"
                            type="password"
                            className="form-input"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            autoComplete="current-password"
                        />
                    </div>

                    <button
                        id="login-submit"
                        type="submit"
                        className="btn btn-primary btn-block"
                        disabled={loading}
                    >
                        {loading ? '⏳ Signing in...' : '🔐 Sign In'}
                    </button>
                </form>

                <div className="auth-footer">
                    <p>New employee? <Link to="/register">Register here</Link></p>
                </div>

                <div className="mt-24 text-center text-sm text-muted">
                    <p>Demo Credentials:</p>
                    <p style={{ marginTop: 4 }}>Admin: <strong>ADMIN001</strong> / admin123</p>
                    <p>Validator: <strong>VAL001</strong> / validator123</p>
                </div>
            </div>
        </div>
    );
}
