// Supabase client — credenciales del proyecto Mailu Moda
const SUPABASE_URL = 'https://xkignlmuyvhtuklzhshb.supabase.co'
const SUPABASE_KEY = 'sb_publishable_ZCtzBUxePsRRHtG1VVvP8w_SEgo9CjV'
const { createClient } = supabase
const db = createClient(SUPABASE_URL, SUPABASE_KEY)
