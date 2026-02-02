import React, { useState, useRef, useEffect } from 'react';
import { Outlet, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { User, Settings, LogOut, ChevronDown, Menu } from 'lucide-react';
import './MainLayout.css';

const MainLayout = () => {
    const { user, logout } = useAuth();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const dropdownRef = useRef(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const getInitials = (name) => {
        return name
            ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
            : 'U';
    };

    return (
        <div className="app-container">
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

            {/* Mobile Overlay */}
            {isSidebarOpen && (
                <div
                    className="mobile-overlay"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            <main className="main-content">
                <header className="top-bar">
                    <div className="header-left-group">
                        <button className="mobile-menu-btn" onClick={toggleSidebar}>
                            <Menu size={24} />
                        </button>
                        <div className="breadcrumbs">Dashboard</div>
                    </div>

                    <div
                        className="user-profile"
                        onClick={() => setDropdownOpen(!dropdownOpen)}
                        ref={dropdownRef}
                    >
                        <div className="avatar">
                            {user?.avatar ? (
                                <img src={user.avatar} alt="Profile" style={{ width: '100%', height: '100%', borderRadius: '50%' }} />
                            ) : (
                                getInitials(user?.name)
                            )}
                        </div>
                        <ChevronDown size={16} color="var(--text-muted)" />

                        {dropdownOpen && (
                            <div className="profile-dropdown">
                                <div className="dropdown-header">
                                    <div className="user-name">{user?.name || 'User'}</div>
                                    <div className="user-email">{user?.email || 'email@example.com'}</div>
                                </div>

                                <Link to="/dashboard/settings" className="dropdown-item">
                                    <Settings size={16} />
                                    <span>Settings</span>
                                </Link>

                                <div className="dropdown-divider"></div>

                                <div className="dropdown-item text-danger" onClick={logout}>
                                    <LogOut size={16} />
                                    <span>Logout</span>
                                </div>
                            </div>
                        )}
                    </div>
                </header>
                <div className="content-area">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default MainLayout;
