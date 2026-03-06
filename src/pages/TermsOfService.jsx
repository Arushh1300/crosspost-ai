import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './LegalPages.css';

const TermsOfService = () => {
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
                    <h1>Terms of Service</h1>
                    <p>Last updated: February 03, 2026</p>
                </div>

                <div className="legal-content">
                    <p>
                        Please read these Terms of Service ("Terms") carefully before using Crosspost AI.
                        By accessing or using the Service, you agree to be bound by these Terms.
                    </p>

                    <h2>1. Usage of Service</h2>
                    <p>
                        Crosspost AI grants you a limited, non-exclusive, non-transferable license to use the Service
                        for your personal or commercial content distribution. You agree not to misuse the Service
                        or attempt to interfere with its proper working.
                    </p>

                    <h2>2. Accounts</h2>
                    <p>
                        You are responsible for safeguarding the password that you use to access the Service and for any activities
                        or actions under your password. You agree to notify us immediately upon becoming aware of any breach of
                        security or unauthorized use of your account.
                    </p>

                    <h2>3. Content Responsibility</h2>
                    <p>
                        You retain all rights to the content you upload and publish via Crosspost AI.
                        We do not claim ownership of your content. You are solely responsible for ensuring that your content
                        complies with the terms of service of the platforms you publish to (e.g., YouTube, Instagram, Facebook)
                        and applicable laws.
                    </p>

                    <h2>4. Termination</h2>
                    <p>
                        We may terminate or suspend your account immediately, without prior notice or liability, for any reason whatsoever,
                        including without limitation if you breach the Terms.
                    </p>

                    <h2>5. Limitation of Liability</h2>
                    <p>
                        In no event shall Crosspost AI, nor its directors, employees, partners, agents, suppliers, or affiliates,
                        be liable for any indirect, incidental, special, consequential or punitive damages, including without limitation,
                        loss of profits, data, use, goodwill, or other intangible losses, resulting from your access to or use of
                        or inability to access or use the Service.
                    </p>

                    <h2>6. Changes to Terms</h2>
                    <p>
                        We reserve the right, at our sole discretion, to modify or replace these Terms at any time.
                        By continuing to access or use our Service after those revisions become effective, you agree to be bound
                        by the revised terms.
                    </p>

                    <h2>7. Contact Us</h2>
                    <p>
                        If you have any questions about these Terms, please contact us at <a href="mailto:support@crosspost.ai">support@crosspost.ai</a>.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default TermsOfService;
