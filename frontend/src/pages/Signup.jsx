import { useMemo, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { signupUser } from "@/lib/auth";

const passwordChecks = [
  { label: "At least one uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { label: "At least one lowercase letter", test: (value) => /[a-z]/.test(value) },
  { label: "At least one number", test: (value) => /\d/.test(value) },
  { label: "At least one symbol", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

const Signup = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get("redirect") || "/profile";
  }, [location.search]);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const passwordStatus = passwordChecks.map((item) => ({
    ...item,
    passed: item.test(form.password),
  }));

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (passwordStatus.some((item) => !item.passed)) {
      setError("Password must include an uppercase letter, lowercase letter, number, and symbol.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const result = await signupUser({
      name: form.name,
      email: form.email,
      password: form.password,
    });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    navigate(redirectTo, { replace: true });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-semibold">Sign Up</h1>
        <p className="mt-2 text-sm text-muted-foreground">Create your account to save portfolio holdings and stock data.</p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="name">
              Full Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-primary/40"
              placeholder="Mritunjay"
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-primary/40"
              placeholder="jai123@gmail.com"
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={handleChange}
                className="w-full rounded-md border bg-background px-3 py-2 pr-11 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-primary/40"
                placeholder="Create a password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-3 space-y-1">
              {passwordStatus.map((item) => (
                <p
                  key={item.label}
                  className={`text-xs ${item.passed ? "text-success" : "text-muted-foreground"}`}
                >
                  {item.passed ? "✓" : "•"} {item.label}
                </p>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="confirmPassword">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={handleChange}
                className="w-full rounded-md border bg-background px-3 py-2 pr-11 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-primary/40"
                placeholder="Re-enter your password"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((current) => !current)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <button className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" type="submit">
            Create Account
          </button>
        </form>

        <p className="mt-4 text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link className="text-primary hover:underline" to={`/login?redirect=${encodeURIComponent(redirectTo)}`}>
            Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
