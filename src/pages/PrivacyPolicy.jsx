import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './LegalPages.css';

const PrivacyPolicy = () => {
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
                    <h1>Privacy Policy</h1>
                    <p>Last updated: February 03, 2026</p>
                </div>

                <div className="legal-content">
                    <p>
                        At Crosspost AI, we take your privacy seriously. This Privacy Policy explains how we collect, use,
                        and protect your personal information when you use our service.
                    </p>

                    <h2>1. Information We Collect</h2>
                    <p>
                        <strong>Account Information:</strong> When you sign up, we collect your email address and authentication details.
                    </p>
                    <p>
                        <strong>Connected Accounts:</strong> To provide our service, we require access tokens for your connected
                        social media accounts (YouTube, Instagram, LinkedIn, Facebook). We use these tokens strictly for the purpose of
                        publishing content on your behalf. We do not store your passwords.
                    </p>
                    <p>
                        <strong>Usage Data:</strong> We may collect anonymous metrics on how you use the platform to help us
                        improve performance and user experience.
                    </p>

                    <h2>2. How We Use Your Information</h2>
                    <ul>
                        <li>To provide, maintain, and improve the Service.</li>
                        <li>To authenticate your identity and prevent fraud.</li>
                        <li>To publish your content to the platforms you select.</li>
                        <li>To communicate with you about updates, security alerts, and support.</li>
                    </ul>

                    <h2>3. Data Protection</h2>
                    <p>
                        We implement industry-standard security measures to protect your data. Your access tokens are encrypted
                        at rest and in transit. We do not sell your personal data to third parties.
                    </p>

                    <h2>4. Third-Party Services</h2>
                    <p>
                        Our service integrates with third-party platforms like YouTube, Instagram, LinkedIn, and Facebook.
                        Your use of these platforms is also subject to their respective privacy policies.
                    </p>

                    <h2>5. Your Rights</h2>
                    <p>
                        You have the right to access, correct, or delete your personal information. You can revoke Crosspost AI's
                        access to your social media accounts at any time via the settings on those respective platforms or within our dashboard.
                    </p>

                    <h2>6. Contact Us</h2>
                    <p>
                        If you have any questions about this Privacy Policy, please contact us at <a href="mailto:privacy@crosspost.ai">privacy@crosspost.ai</a>.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPolicy;
