import { createClient } from '@supabase/supabase-js'

// Read from Vite env
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// 🔍 Debug (remove after fixing)
console.log("Loaded SUPABASE URL:", supabaseUrl)
console.log("Loaded SUPABASE KEY exists:", !!supabaseAnonKey)

// ❌ Hard stop if missing
if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
        "Missing Supabase environment variables. Check your .env file and restart the dev server."
    )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)