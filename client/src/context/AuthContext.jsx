import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const API_BASE = '/api';

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const savedToken = localStorage.getItem('parking_token');
        const savedUser = localStorage.getItem('parking_user');
        if (savedToken && savedUser) {
            setToken(savedToken);
            setUser(JSON.parse(savedUser));
        }
        setLoading(false);
    }, []);

    async function apiFetch(url, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers,
        };
        const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || 'Request failed');
        }
        return data;
    }

    async function login(employee_id, password) {
        const data = await apiFetch('/login', {
            method: 'POST',
            body: JSON.stringify({ employee_id, password }),
        });
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('parking_token', data.token);
        localStorage.setItem('parking_user', JSON.stringify(data.user));
        return data;
    }

    async function register(formData) {
        return apiFetch('/register', {
            method: 'POST',
            body: JSON.stringify(formData),
        });
    }

    async function logout() {
        try {
            await apiFetch('/logout', { method: 'POST' });
        } catch (e) {
            // Continue logout even if API fails
        }
        setToken(null);
        setUser(null);
        localStorage.removeItem('parking_token');
        localStorage.removeItem('parking_user');
    }

    return (
        <AuthContext.Provider value={{ user, token, loading, login, register, logout, apiFetch }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
