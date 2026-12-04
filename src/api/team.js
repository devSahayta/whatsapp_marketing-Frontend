// src/api/team.js — Team (Operations Assistant) dashboard endpoints
import api from "./apiClient";

// { available, enabled, assistant_ready }
export const getTeamSettings = () => api.get("/api/ops/settings");

// Daily messages: morning task list, evening check-in, owner's summary
export const getTeamSchedule = () => api.get("/api/ops/settings/schedule");
export const updateTeamSchedule = (schedule) =>
  api.put("/api/ops/settings/schedule", schedule);
