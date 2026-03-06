import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './LegalPages.css';

const About = () => {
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
                    <h1>About Crosspost AI</h1>
                    <p>Building the infrastructure for the next generation of creators.</p>
                </div>

                <div className="legal-content">
                    <h2>Our Mission</h2>
                    <p>
                        Video content is the most powerful medium of our time, but distribution is broken.
                        Creators spend more time reformatting, uploading, and managing files than they do creating.
                        We exist to solve this.
                    </p>
                    <p>
                        Crosspost AI is built on a simple premise: <strong>Upload once, publish everywhere.</strong>
                        We believe that technology should be invisible, handling the redundant logistics so you can focus on storytelling.
                    </p>

                    <h2>Who We Are</h2>
                    <p>
                        We are a small, independent team of engineers and designers who understand the creator economy deeply.
                        We are not a massive corporation; we are product builders who value craftsmanship, privacy, and utility.
                    </p>
                    <p>
                        We built this tool because we needed it ourselves. We were tired of the manual drudgery of posting to
                        YouTube, Instagram, and LinkedIn separately. We knew there had to be a better way.
                    </p>

                    <h2>Our Philosophy</h2>
                    <p>
                        <strong>Simplicity above all.</strong> We avoid feature bloat. Every button, every input, and every pixel
                        in Crosspost AI serves a specific purpose. If it doesn't help you publish faster, it doesn't belong here.
                    </p>
                    <p>
                        Thank you for trusting us with your content.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default About;
