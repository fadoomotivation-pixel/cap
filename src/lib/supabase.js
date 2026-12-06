import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://emeoicbzvlmdaqoszptp.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVtZW9pY2J6dmxtZGFxb3N6cHRwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1Mjk1NTQsImV4cCI6MjExMjEwNTU1NH0.hNWMD4VACdv9nzC8dgpHxxhHzXWZNdiI4FXCx22XOpQ'; // anon key

export const supabase = createClient(supabaseUrl, supabaseKey);
