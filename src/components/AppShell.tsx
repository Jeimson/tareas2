"use client";

import { useCallback, useEffect, useState } from "react";
import type { UiStyle } from "@/components/InterfaceSwitcher";
import LoginScreen from "@/components/LoginScreen";
import TaskManager from "@/components/TaskManager";
import ShadcnLoginScreen from "@/components/shadcn/ShadcnLoginScreen";
import ShadcnTaskDashboard from "@/components/shadcn/ShadcnTaskDashboard";
import type { AuthUser } from "@/types/auth";
import type { Task } from "@/types/task";

interface AppShellProps {
  initialUser: AuthUser | null;
}

const UI_STYLE_STORAGE_KEY = "ui_style";

export default function AppShell({ initialUser }: AppShellProps) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [uiStyle, setUiStyle] = useState<UiStyle>("m3");
  const [sharedTasks, setSharedTasks] = useState<Task[] | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(UI_STYLE_STORAGE_KEY);
      if (stored === "shadcn" || stored === "m3") {
        setUiStyle(stored);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggleUiStyle = useCallback(() => {
    setUiStyle((prev) => {
      const next: UiStyle = prev === "m3" ? "shadcn" : "m3";
      try {
        window.localStorage.setItem(UI_STYLE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setSharedTasks(null);
    }
  }, []);

  if (!user) {
    if (uiStyle === "shadcn") {
      return (
        <ShadcnLoginScreen
          onSuccess={setUser}
          uiStyle={uiStyle}
          onToggleUiStyle={handleToggleUiStyle}
        />
      );
    }
    return (
      <LoginScreen
        onSuccess={setUser}
        uiStyle={uiStyle}
        onToggleUiStyle={handleToggleUiStyle}
      />
    );
  }

  if (uiStyle === "shadcn") {
    return (
      <ShadcnTaskDashboard
        user={user}
        onLogout={handleLogout}
        uiStyle={uiStyle}
        onToggleUiStyle={handleToggleUiStyle}
        initialTasks={sharedTasks}
        onTasksSync={setSharedTasks}
      />
    );
  }

  return (
    <TaskManager
      user={user}
      onLogout={handleLogout}
      uiStyle={uiStyle}
      onToggleUiStyle={handleToggleUiStyle}
      initialTasks={sharedTasks}
      onTasksSync={setSharedTasks}
    />
  );
}
