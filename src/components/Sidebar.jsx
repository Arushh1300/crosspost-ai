import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CloudUpload, Link2, Settings, LogOut } from 'lucide-react';
import './Sidebar.css';

const Sidebar = () => {
    const navItems = [
        { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
        { icon: CloudUpload, label: 'Upload Video', path: '/dashboard/upload' },
        { icon: Link2, label: 'Connected Accounts', path: '/dashboard/accounts' },
        { icon: Settings, label: 'Settings', path: '/dashboard/settings' },
    ];

    return (
        <aside className="sidebar">
            <div className="sidebar-logo">
                <h2>Crosspost<span style={{ color: 'var(--primary)' }}>AI</span></h2>
            </div>

            <nav className="sidebar-nav">
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    >
                        <item.icon size={20} />
                        <span>{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="sidebar-footer">
                <button className="nav-item logout-btn">
                    <LogOut size={20} />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
