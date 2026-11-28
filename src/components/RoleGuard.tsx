/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { getProfile } from "../services/userService";

export type Who = "visitor" | "client" | "barber" | "admin";

// Pantalla de inicio de cada rol: cada uno solo trabaja en lo suyo.
export const HOME_BY_ROLE: Record<Who, string> = {
  visitor: "/login",
  client: "/servicios",
  barber: "/panel-barbero",
  admin: "/gestion",
};

export const toWho = (role?: string): Who =>
  role === "admin" || role === "superuser" ? "admin" : role === "barber" ? "barber" : "client";

// Una consulta de perfil por sesión (la clave es el token), para no repetirla en cada pantalla.
let cache: { token: string; who: Who } | null = null;

export const resolveWho = async (): Promise<Who> => {
  const token = localStorage.getItem("access");
  if (!token) return "visitor";
  if (cache?.token === token) return cache.who;
  try {
    const who = toWho((await getProfile()).role);
    cache = { token, who };
    return who;
  } catch {
    return "visitor"; // token vencido o servidor caído: se trata como visitante
  }
};

interface Props {
  allow: Who[];
  children: ReactNode;
}

const RoleGuard = ({ allow, children }: Props) => {
  const [who, setWho] = useState<Who | null>(null);

  useEffect(() => {
    let alive = true;
    resolveWho().then((w) => alive && setWho(w));
    return () => {
      alive = false;
    };
  }, []);

  if (!who) return null;
  if (!allow.includes(who)) return <Navigate to={HOME_BY_ROLE[who]} replace />;
  return <>{children}</>;
};

export default RoleGuard;
