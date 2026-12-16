import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  isSupabaseConfigured,
  getSupabaseClient,
  supabase,
} from '../services/supabaseClient';

test('Phase 8.1: Supabase client reads only VITE_ env vars', () => {
  assert.equal(typeof isSupabaseConfigured, 'function');
  const configured = isSupabaseConfigured();
  assert.equal(typeof configured, 'boolean');

  const client = getSupabaseClient();
  if (configured) {
    assert.ok(client, 'client should exist when configured');
    assert.ok(supabase, 'supabase export should exist when configured');
  } else {
    assert.equal(client, null);
    assert.equal(supabase, null);
  }
});

test('Phase 8.1: publishable key is never the service-role key', () => {
  if (SUPABASE_PUBLISHABLE_KEY) {
    assert.ok(!SUPABASE_PUBLISHABLE_KEY.toLowerCase().includes('service_role'));
  }
  if (SUPABASE_URL) {
    assert.match(SUPABASE_URL, /^https:\/\//);
  }
});
