import React from 'react';
import './Checkbox.css';

export const Checkbox = ({ label, checked, onChange, id }) => {
    return (
        <label className="checkbox-container" htmlFor={id}>
            <input
                type="checkbox"
                id={id}
                checked={checked}
                onChange={onChange}
            />
            <span className="checkmark"></span>
            <span className="checkbox-label">{label}</span>
        </label>
    );
};
