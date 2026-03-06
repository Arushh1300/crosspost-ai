import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard, CloudUpload, FileText, Calendar, BarChart3,
    Link2, Settings, LogOut, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

const Sidebar = ({ isOpen, onClose }) => {
    const { logout } = useAuth();

    const navItems = [
        { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
        { icon: CloudUpload, label: 'Upload', path: '/dashboard/upload' },
        { icon: FileText, label: 'Posts', path: '/dashboard/posts' },
        { icon: Calendar, label: 'Scheduler', path: '/dashboard/scheduler' },
        { icon: BarChart3, label: 'Analytics', path: '/dashboard/analytics' },
        { icon: Link2, label: 'Accounts', path: '/dashboard/accounts' },
        { icon: Settings, label: 'Settings', path: '/dashboard/settings' },
    ];

    return (
        <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
            <div className="sidebar-header">
                <div className="sidebar-logo">
                    <h2>Crosspost<span style={{ color: 'var(--primary)' }}>AI</span></h2>
                </div>
                <button className="close-sidebar-btn" onClick={onClose}>
                    <X size={24} />
                </button>
            </div>

            <nav className="sidebar-nav">
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === '/dashboard'}
                        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        onClick={onClose}
                    >
                        <item.icon size={20} />
                        <span>{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="sidebar-footer">
                <button className="nav-item logout-btn" onClick={logout}>
                    <LogOut size={20} />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
