import React, { useState } from 'react';
import { api, setAuthToken } from '../lib/api.ts';
import type { UserProfile } from '../types/tanpakode.ts';
import {
  Search,
  ChevronDown,
  X,
  ExternalLink,
  Menu,
  Home,
  Boxes,
  Cloud,
  Megaphone,
  Gift,
  Plus,
} from 'lucide-react';

interface AuthGateProps {
  onAuthenticated: (user: UserProfile) => void;
}

const ORGANIZATIONS = [
  'personal-cluster.tanpakode.dev',
  'rf-network-prod.tanpakode.dev',
  'staging-sandbox.tanpakode.dev',
];

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [organization, setOrganization] = useState(ORGANIZATIONS[0]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(true);
  const [hubSearch, setHubSearch] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === 'register'
          ? await api.register({ name, email, password })
          : await api.login({ email, password });
      setAuthToken(result.token);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full bg-[#F5F6F8] text-[#1F2937] flex flex-col overflow-hidden select-none">
      {/* Studio Hub Light Top Window Bar (matching main Studio header) */}
      <div className="h-[40px] bg-white border-b border-[#E1E4E8] px-3 flex items-center justify-between text-[12px] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-5 h-5 rounded-[3px] bg-[#1E3A6D] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
              Tk
            </span>
            <span className="font-semibold text-[#111827] whitespace-nowrap">
              TanpaKode Studio
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-[#F5F6F8] rounded-t-[4px] border-t border-x border-[#E1E4E8] text-[#374151] font-medium max-w-[240px] truncate">
            <span>TanpaKode Cloud Portal</span>
          </div>
        </div>
        <div className="text-[11px] text-[#6B7280] font-mono hidden sm:block">
          {organization}
        </div>
      </div>

      {/* Studio Hub Light Secondary Toolbar */}
      <div className="h-[36px] bg-[#FAFAFA] border-b border-[#E1E4E8] px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4 text-[#6B7280]">
          <Menu className="w-3.5 h-3.5" />
          <Home className="w-3.5 h-3.5 text-[#0052CC]" />
          <Boxes className="w-3.5 h-3.5" />
          <Cloud className="w-3.5 h-3.5" />
          <Megaphone className="w-3.5 h-3.5" />
          <Gift className="w-3.5 h-3.5" />
        </div>
        <span className="text-[11px] text-[#6B7280]">PostgreSQL + Drizzle Cloud Workspace</span>
      </div>

      {/* Studio Hub Light Split Canvas Backdrop */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left/Center Apps List Area */}
        <div className="flex-1 p-5 sm:p-7 flex flex-col gap-5 bg-[#F5F6F8]">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[18px] font-semibold text-[#111827]">Apps</h2>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="h-[32px] px-3.5 bg-[#0052CC] hover:bg-[#0747A6] text-white text-[12.5px] font-medium rounded-[3px] inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={hubSearch}
                onChange={(e) => setHubSearch(e.target.value)}
                placeholder="Search workspaces..."
                className="w-full h-[32px] pl-8 pr-3 bg-white border border-[#D1D5DB] rounded-[3px] text-[12.5px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#0052CC]"
              />
            </div>
            <div className="flex-1 h-[32px] bg-white border border-[#E1E4E8] rounded-[3px] px-3 flex items-center justify-between text-[#6B7280] text-[12px]">
              <span>All Environments</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          </div>

          {!modalOpen && (
            <div className="flex-1 bg-white border border-[#E1E4E8] rounded-[4px] flex flex-col items-center justify-center text-center gap-3 p-6">
              <p className="text-[13px] text-[#4B5563]">
                Sign in to access your TanpaKode applications and PostgreSQL workspaces.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="h-[36px] px-5 bg-[#0052CC] hover:bg-[#0747A6] text-white text-[13px] font-semibold rounded-[3px] cursor-pointer"
              >
                Log in to TanpaKode Developer Cloud
              </button>
            </div>
          )}
        </div>

        {/* Right Detail Panel Backdrop */}
        <div className="hidden lg:flex w-[320px] bg-white border-l border-[#E1E4E8] items-center justify-center px-6 text-center">
          <span className="text-[12.5px] text-[#6B7280]">
            Select an app to edit screens, logic flows, or data models
          </span>
        </div>
      </div>

      {/* Bottom Studio Light Status Strip */}
      <div className="h-[26px] bg-[#F3F4F6] border-t border-[#E1E4E8] px-3 flex items-center justify-between text-[11px] text-[#6B7280] shrink-0">
        <span>TanpaKode Studio</span>
        <div className="flex items-center gap-4 font-mono">
          <span>{email || 'not signed in'}</span>
          <span>{organization}</span>
        </div>
      </div>

      {/* Centered Light-Mode Authentication Modal Overlay */}
      {modalOpen && (
        <div className="fixed inset-0 z-40 bg-[#111827]/25 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] bg-white border border-[#E1E4E8] rounded-[6px] shadow-xl px-8 sm:px-10 pt-5 pb-8 relative">
            {/* Close Button */}
            <button
              type="button"
              aria-label="Close login modal"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-[3px] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Brand Lockup (Clean Studio Mark + Crisp Dark Wordmark) */}
            <div className="flex items-center justify-center gap-2.5 mt-4 mb-4">
              <span className="w-8 h-8 rounded-[5px] bg-[#1E3A6D] text-white text-[13px] font-bold flex items-center justify-center shadow-2xs">
                Tk
              </span>
              <span className="text-[22px] font-bold tracking-tight text-[#111827] lowercase">
                tanpakode
              </span>
            </div>

            {/* Modal Heading */}
            <h1 className="text-[14.5px] font-semibold text-[#1F2937] text-center mb-6">
              {mode === 'login'
                ? 'Log in to TanpaKode Developer Cloud'
                : 'Create TanpaKode Developer Account'}
            </h1>

            {error && (
              <div
                role="alert"
                className="mb-4 px-3 py-2 text-[12px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[4px]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Organization Select */}
              <div>
                <label
                  htmlFor="auth-org"
                  className="block text-[12px] font-medium text-[#4B5563] mb-1.5"
                >
                  Organization
                </label>
                <div className="relative">
                  <select
                    id="auth-org"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full h-[38px] px-3 pr-8 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[4px] text-[13px] text-[#111827] appearance-none focus:outline-none focus:bg-white focus:border-[#0052CC]"
                  >
                    {ORGANIZATIONS.map((org) => (
                      <option key={org} value={org} className="bg-white text-[#111827]">
                        {org}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#6B7280] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Name field when registering */}
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-[12px] font-medium text-[#4B5563] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full h-[38px] px-3 bg-white border border-[#D1D5DB] rounded-[4px] text-[13px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#0052CC]"
                  />
                </div>
              )}

              {/* Email Input */}
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[12px] font-medium text-[#4B5563] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@company.com"
                  className="w-full h-[38px] px-3 bg-white border border-[#D1D5DB] rounded-[4px] text-[13px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#0052CC]"
                />
              </div>

              {/* Password Input */}
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-[12px] font-medium text-[#4B5563] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-[38px] px-3 bg-white border border-[#D1D5DB] rounded-[4px] text-[13px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#0052CC]"
                />
              </div>

              {/* Mode Switch Action Link */}
              <div className="pt-0.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode(mode === 'login' ? 'register' : 'login');
                  }}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0052CC] hover:text-[#0747A6] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>
                    {mode === 'login'
                      ? 'Create a new TanpaKode account'
                      : 'Back to existing account log in'}
                  </span>
                </button>
              </div>

              {/* Primary Studio Blue Log in Button */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[40px] bg-[#0052CC] hover:bg-[#0747A6] disabled:opacity-60 text-white text-[13.5px] font-semibold rounded-[4px] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  {loading && (
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  )}
                  {mode === 'login' ? 'Log in' : 'Create account & Log in'}
                </button>
              </div>
            </form>

            {/* Bottom Note */}
            <p className="mt-8 text-center text-[11.5px] text-[#6B7280] leading-relaxed">
              {mode === 'login' ? (
                <>
                  Don&apos;t have a workspace yet?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('register');
                    }}
                    className="text-[#0052CC] hover:underline font-medium cursor-pointer"
                  >
                    Register here
                  </button>{' '}
                  to provision your PostgreSQL environment.
                </>
              ) : (
                'Registering provisions your personal TanpaKode workspace in PostgreSQL.'
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
