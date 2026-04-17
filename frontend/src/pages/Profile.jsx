import { Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { User, Settings, Bell, LogOut, ShieldCheck } from "lucide-react";

import {
  consumeLoginNotification,
  getAccountSettings,
  getCurrentUser,
  logoutUser,
  updateAccountSettings,
} from "@/lib/auth";

const Profile = () => {
  const navigate = useNavigate();
  const user = useMemo(() => getCurrentUser(), []);

  const [settingsState, setSettingsState] = useState({
    loginEmailNotifications: true,
    loading: false,
    saving: false,
    error: "",
  });

  const [loginNotice] = useState(() => consumeLoginNotification());

  const handleLogout = () => {
    logoutUser();
    navigate("/profile", { replace: true });
  };

  useEffect(() => {
    let mounted = true;

    if (!user) {
      return () => {
        mounted = false;
      };
    }

    setSettingsState((current) => ({ ...current, loading: true, error: "" }));

    getAccountSettings().then((result) => {
      if (!mounted) {
        return;
      }

      if (!result.ok) {
        setSettingsState((current) => ({
          ...current,
          loading: false,
          error: result.error,
        }));
        return;
      }

      setSettingsState((current) => ({
        ...current,
        loading: false,
        error: "",
        loginEmailNotifications: result.settings.loginEmailNotifications,
      }));
    });

    return () => {
      mounted = false;
    };
  }, [user?.email]);

  const handleNotificationToggle = async (event) => {
    const nextValue = event.target.checked;
    setSettingsState((current) => ({ ...current, saving: true, error: "" }));

    const result = await updateAccountSettings({ loginEmailNotifications: nextValue });

    if (!result.ok) {
      setSettingsState((current) => ({ ...current, saving: false, error: result.error }));
      return;
    }

    setSettingsState((current) => ({
      ...current,
      saving: false,
      error: "",
      loginEmailNotifications: result.settings.loginEmailNotifications,
    }));
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="rounded-xl border bg-card p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold">Account Required</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Sign up or log in to save your portfolio, stock holdings, watchlist, and account data.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/signup?redirect=/portfolio"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Create Account
            </Link>
            <Link
              to="/login?redirect=/portfolio"
              className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium"
            >
              Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <h1 className="text-2xl font-semibold">Profile</h1>

      {loginNotice ? (
        <div className={`rounded-lg border p-4 ${loginNotice.sent ? "border-emerald-500/40 bg-emerald-500/5" : "border-amber-500/40 bg-amber-500/5"}`}>
          <div className="flex items-start gap-2">
            <Bell className={`mt-0.5 h-4 w-4 ${loginNotice.sent ? "text-emerald-500" : "text-amber-600"}`} />
            <p className="text-sm">
              {loginNotice.sent
                ? `Login notification sent to ${loginNotice.email}.`
                : `Login notification could not be sent to ${loginNotice.email}. Check SMTP settings on backend.`}
            </p>
          </div>
        </div>
      ) : null}

      <div className="bg-card rounded-lg border p-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-8 w-8 text-primary" />
          </div>
          <div>
            <p className="text-lg font-semibold">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">Your saved portfolio and holdings are tied to this account.</p>
          </div>
          <button
            className="ml-auto inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
            onClick={handleLogout}
            type="button"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-card rounded-lg border p-4 space-y-3">
          <div className="flex items-center gap-3">
            <Settings className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm font-semibold">Account Settings</p>
              <p className="text-xs text-muted-foreground">Manage login notification preferences</p>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Email me when someone logs in</span>
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={settingsState.loginEmailNotifications}
              onChange={handleNotificationToggle}
              disabled={settingsState.loading || settingsState.saving}
            />
          </label>
          {settingsState.loading ? <p className="text-xs text-muted-foreground">Loading settings...</p> : null}
          {settingsState.saving ? <p className="text-xs text-muted-foreground">Saving...</p> : null}
          {settingsState.error ? <p className="text-xs text-destructive">{settingsState.error}</p> : null}
        </div>

        <div className="bg-card rounded-lg border p-4 flex items-center gap-3">
          <Bell className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">Login alerts are delivered to your account email</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
