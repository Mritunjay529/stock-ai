import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Sun, Moon, TrendingUp } from "lucide-react";

const navItems = [
  { label: "Dashboard", path: "/" },
  { label: "Markets", path: "/markets" },
  { label: "Portfolio", path: "/portfolio" },
  { label: "News", path: "/news" },
  { label: "Profile", path: "/profile" },
  { label: "Prediction", path: "/prediction"},
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const location = useLocation();

  const toggleDark = () => {
    setDark(!dark);
    document.documentElement.classList.toggle("dark");
  };

  return (
    <nav className="sticky top-0 z-50 bg-nav text-nav-foreground border-b border-border/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg">
            <TrendingUp className="h-5 w-5 text-primary" />
            <span>ForecastX</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-snappy ${
                  location.pathname === item.path
                    ? "bg-primary/20 text-primary"
                    : "text-nav-foreground/70 hover:text-nav-foreground hover:bg-nav-foreground/5"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDark}
              className="p-2 rounded-md text-nav-foreground/70 hover:text-nav-foreground transition-snappy"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 rounded-md text-nav-foreground/70 hover:text-nav-foreground"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-border/20 pb-3">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              className={`block px-4 py-2.5 text-sm font-medium transition-snappy ${
                location.pathname === item.path
                  ? "bg-primary/20 text-primary"
                  : "text-nav-foreground/70 hover:text-nav-foreground"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
