import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
    const [form, setForm] = useState({
        employee_id: '', name: '', email: '', vehicle_id: '', password: '', confirmPassword: ''
    });
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const { register } = useAuth();
    const navigate = useNavigate();

    function updateField(field, value) {
        setForm(prev => ({ ...prev, [field]: value }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (form.password !== form.confirmPassword) {
            return setError("Passwords don't match");
        }
        if (form.password.length < 4) {
            return setError("Password must be at least 4 characters");
        }

        setLoading(true);
        try {
            await register({
                employee_id: form.employee_id,
                name: form.name,
                email: form.email,
                vehicle_id: form.vehicle_id,
                password: form.password,
            });
            setSuccess('Registration successful! Awaiting admin approval.');
            setTimeout(() => navigate('/login'), 2500);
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
                    <span className="icon">📋</span>
                    <h1>Employee Registration</h1>
                    <p>Create your parking account</p>
                </div>

                {error && <div className="alert alert-error"><span>⚠️</span> {error}</div>}
                {success && <div className="alert alert-success"><span>✅</span> {success}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Employee ID</label>
                        <input id="reg-empid" type="text" className="form-input" placeholder="e.g. EMP001"
                            value={form.employee_id} onChange={e => updateField('employee_id', e.target.value)} required />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Full Name</label>
                        <input id="reg-name" type="text" className="form-input" placeholder="John Doe"
                            value={form.name} onChange={e => updateField('name', e.target.value)} required />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input id="reg-email" type="email" className="form-input" placeholder="john@company.com"
                            value={form.email} onChange={e => updateField('email', e.target.value)} required />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Vehicle Number (Optional)</label>
                        <input id="reg-vehicle" type="text" className="form-input" placeholder="KA-01-AB-1234"
                            value={form.vehicle_id} onChange={e => updateField('vehicle_id', e.target.value)} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input id="reg-password" type="password" className="form-input" placeholder="Min 4 characters"
                            value={form.password} onChange={e => updateField('password', e.target.value)} required />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Confirm Password</label>
                        <input id="reg-confirm" type="password" className="form-input" placeholder="Re-enter password"
                            value={form.confirmPassword} onChange={e => updateField('confirmPassword', e.target.value)} required />
                    </div>

                    <button id="reg-submit" type="submit" className="btn btn-primary btn-block" disabled={loading}>
                        {loading ? '⏳ Registering...' : '📝 Register'}
                    </button>
                </form>

                <div className="auth-footer">
                    <p>Already registered? <Link to="/login">Sign in</Link></p>
                </div>
            </div>
        </div>
    );
}
