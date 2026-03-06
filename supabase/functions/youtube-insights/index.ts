import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    try {
        const { access_token } = await req.json();

        if (!access_token) {
            return new Response(
                JSON.stringify({ error: "Missing access_token" }),
                {
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                    status: 400,
                }
            );
        }

        // Call YouTube Data API v3 for channel statistics
        const ytResponse = await fetch(
            "https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true",
            {
                headers: {
                    Authorization: `Bearer ${access_token}`,
                },
            }
        );

        if (!ytResponse.ok) {
            const errorText = await ytResponse.text();
            console.error("YouTube API error:", ytResponse.status, errorText);
            return new Response(
                JSON.stringify({
                    error: "YouTube API request failed",
                    details: errorText,
                }),
                {
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                    status: ytResponse.status,
                }
            );
        }

        const ytData = await ytResponse.json();

        if (!ytData.items || ytData.items.length === 0) {
            return new Response(
                JSON.stringify({ error: "No YouTube channel found for this account" }),
                {
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                    status: 404,
                }
            );
        }

        const stats = ytData.items[0].statistics;

        const data = {
            subscriberCount: stats.subscriberCount,
            viewCount: stats.viewCount,
            videoCount: stats.videoCount,
        };

        return new Response(JSON.stringify(data), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
        });
    } catch (error) {
        console.error("Edge function error:", error);
        return new Response(
            JSON.stringify({ error: "Internal server error" }),
            {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
                status: 500,
            }
        );
    }
});
