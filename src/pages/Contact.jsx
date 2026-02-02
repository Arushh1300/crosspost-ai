import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './LegalPages.css';

const Contact = () => {
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <div className="legal-page">
            <div className="legal-container">
                <Link to="/" className="back-link">
                    <ArrowLeft size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '6px' }} />
                    Back to Home
                </Link>

                <div className="legal-header">
                    <h1>Contact Us</h1>
                    <p>We're here to help.</p>
                </div>

                <div className="legal-content">
                    <p>
                        Whether you have a question about features, pricing, or need technical support,
                        our team is ready to assist you.
                    </p>

                    <div className="contact-grid">
                        <div className="contact-item">
                            <div className="contact-label">Support & General Inquiries</div>
                            <div className="contact-value">
                                <a href="mailto:support@crosspost.ai">support@crosspost.ai</a>
                            </div>
                        </div>

                        <div className="contact-item">
                            <div className="contact-label">Partnerships</div>
                            <div className="contact-value">
                                <a href="mailto:partners@crosspost.ai">partners@crosspost.ai</a>
                            </div>
                        </div>

                        <div className="contact-item">
                            <div className="contact-label">Response Time</div>
                            <div className="contact-value">
                                We aim to respond to all inquiries within 24 hours during business days.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Contact;
