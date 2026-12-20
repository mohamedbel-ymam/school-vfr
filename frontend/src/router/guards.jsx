// src/router/guards.jsx
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { LOGIN_ROUTE, startPathForUser } from "./pahts.js";

function hasRole(user, needed) {
  if (!user) return false;

  const userRoles = Array.isArray(user.roles)
    ? user.roles
    : user.role
    ? [user.role]
    : [];

  const neededArr = Array.isArray(needed) ? needed : [needed];
  // Treat superadmin as authorized wherever admin is allowed
  const expanded = neededArr.includes("admin")
    ? [...neededArr, "superadmin"]
    : neededArr;

  return expanded.some((r) => userRoles.includes(r));
}

export function RequireAuth() {
  const { user, loading } = useAuth();
  const loc = useLocation();

  if (loading) return null;

  if (!user) {
    return <Navigate to={LOGIN_ROUTE} replace state={{ from: loc }} />;
  }

  return <Outlet />;
}

export function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={startPathForUser(user)} replace />;
  }
  return <Outlet />;
}

export function RequireRole({ roles }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to={LOGIN_ROUTE} replace />;

  return hasRole(user, roles) ? (
    <Outlet />
  ) : (
    <Navigate to="/unauthorized" replace />
  );
}

/**
 * Strict route guard for Espace Informatique & Académie Pratique.
 * Redirects any non-authorized user (other students, other subject teachers, parents, etc.)
 * directly back to their main dashboard (`startPathForUser(user)`).
 */
export function InformatiqueRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to={LOGIN_ROUTE} replace />;

  if (user.can_access_informatique !== true) {
    return <Navigate to={startPathForUser(user)} replace />;
  }

  return children ?? <Outlet />;
}
