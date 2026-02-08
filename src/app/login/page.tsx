'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      // Redirect to dashboard
      router.push('/');
      router.refresh();
    } catch (err) {
      setError('An error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md space-y-8">
        {/* Logo - Outside the card */}
        <div className="flex justify-center">
          <Logo className="h-14 sm:h-16" width={240} height={80} />
        </div>

        {/* Login Card */}
        <Card className="w-full">
          <CardHeader className="text-center space-y-2">
            <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
            <CardDescription>Sign in to access your dashboard</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  Password
                </label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-100 border border-red-200 rounded-lg dark:bg-red-900/20 dark:border-red-800">
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />
                  <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                </div>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={loading}
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Footer - Outside the card */}
        <div className="text-center mt-8 space-y-6">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()}{" "}
            <a
              href="https://solutionerp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary font-medium transition-colors duration-200"
            >
              SOLUTION ERP
            </a>{" "}
            - DNA GEN. Systems that work the way you do.
          </p>

          {/* Powered by DNA Intelligence - Badge Style */}
          <div className="flex items-center justify-center">
            <div
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full backdrop-blur-sm shadow-lg shadow-black/5 dark:shadow-black/20 ring-1 ring-white/10 dark:ring-white/5"
              style={{
                background:
                  "linear-gradient(to bottom right, rgba(42, 98, 244, 0.1), rgba(255, 204, 26, 0.1), rgba(0, 128, 74, 0.1))",
              }}
            >
              <span className="text-sm font-medium text-muted-foreground relative z-10">
                Powered by
              </span>
              <span className="text-base font-bold relative z-10">
                <span style={{ color: "#2a62f4" }}>DNA</span>{" "}
                <span
                  className="inline-block"
                  style={{
                    background: `linear-gradient(90deg, #00804a 0%, #00804a 40%, #ffcc1a 50%, #00804a 60%, #00804a 100%)`,
                    backgroundSize: "300% 100%",
                    backgroundPosition: "200% 0",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                    color: "transparent",
                    animation: "glowMove 8s linear infinite",
                    animationFillMode: "both",
                    willChange: "background-position",
                  }}
                >
                  Intelligence
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
