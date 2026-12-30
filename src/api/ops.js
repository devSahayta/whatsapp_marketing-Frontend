// src/api/ops.js — Team (Operations Assistant) endpoints.
// The account is taken server-side from the signed-in user's token.
import apiClient from "./apiClient";

export const getOpsSettings = () => apiClient.get("api/ops/settings");
export const setOpsEnabled = (enabled) =>
  apiClient.put("api/ops/settings", { enabled });

export const listTeam = () => apiClient.get("api/ops/staff");
export const addTeamMember = ({ name, phone, role }) =>
  apiClient.post("api/ops/staff", { name, phone, role });
export const updateTeamMember = (staffId, patch) =>
  apiClient.patch(`api/ops/staff/${staffId}`, patch);
export const resendTeamInvite = (staffId) =>
  apiClient.post(`api/ops/staff/${staffId}/invite`);
export const removeTeamMember = (staffId) =>
  apiClient.delete(`api/ops/staff/${staffId}`);

// Daily messages (Phase 3): morning task list, evening check-in, owner summary
export const getOpsSchedule = () => apiClient.get("api/ops/settings/schedule");
export const updateOpsSchedule = (schedule) =>
  apiClient.put("api/ops/settings/schedule", schedule);

// The "Today" banner on the Team page: late work, waiting invites, open and
// late tasks per person, today's gold rates.
export const getOpsToday = () => apiClient.get("api/ops/today");

// Tasks tab (Phase 5): read-only list. params: { status, staff_id, day, page }
export const listTeamTasks = (params) =>
  apiClient.get("api/ops/tasks", { params });

// Photo proof: a task's photos (links work for 10 minutes), and deleting one.
export const getTaskPhotos = (taskId) =>
  apiClient.get(`api/ops/tasks/${taskId}/photos`);
export const deleteTaskPhoto = (photoId) =>
  apiClient.delete(`api/ops/photos/${photoId}`);

// Settings tab (Phase 6): which features are on, message limits (quiet hours,
// daily limit per person) and the business profile (type, language).
export const getOpsFeatures = () => apiClient.get("api/ops/features");
export const setOpsFeature = (key, enabled) =>
  apiClient.put(`api/ops/features/${key}`, { enabled });
export const getOpsLimits = () => apiClient.get("api/ops/settings/limits");
export const updateOpsLimits = (limits) =>
  apiClient.put("api/ops/settings/limits", limits);

// Settings tab, "WhatsApp number" (Phase 8): the team on the business's own
// WhatsApp number instead of the Samvaadik number.
export const getOpsChannel = () => apiClient.get("api/ops/channel");
export const getOpsChannelNumbers = () => apiClient.get("api/ops/channel/numbers");
export const chooseOpsChannelNumber = (phone_number_id) =>
  apiClient.put("api/ops/channel", { phone_number_id });
export const submitOpsChannelTemplates = () =>
  apiClient.post("api/ops/channel/templates");
export const checkOpsChannelTemplates = () =>
  apiClient.post("api/ops/channel/templates/check");
export const moveTeamToOwnNumber = () => apiClient.post("api/ops/channel/live");
export const moveTeamToSharedNumber = () =>
  apiClient.post("api/ops/channel/switch-back");

// Scheme tab (Phase 7): gold scheme members, instalments and daily rates.
// Add and rate calls without confirm:true only show a preview; nothing is
// saved until the same call is sent again with confirm:true.
export const getSchemeStatus = () => apiClient.get("api/ops/scheme/status");
export const installScheme = () => apiClient.post("api/ops/scheme/install");
export const listSchemeMembers = (params) =>
  apiClient.get("api/ops/scheme/members", { params });
export const getSchemeMember = (recordId) =>
  apiClient.get(`api/ops/scheme/members/${recordId}`);
export const addSchemeMember = (body) =>
  apiClient.post("api/ops/scheme/members", body);
export const getSchemeRates = (params) =>
  apiClient.get("api/ops/scheme/rates", { params });
export const setSchemeRates = (body) =>
  apiClient.post("api/ops/scheme/rates", body);

// Gold ledger (Phase 9). The POSTs preview unless body.confirm is true;
// saving needs body.request_id (a uuid made when the preview was shown).
export const getMemberLedger = (recordId) =>
  apiClient.get(`api/ops/scheme/members/${recordId}/ledger`);
export const addLedgerTestPayment = (recordId, body) =>
  apiClient.post(`api/ops/scheme/members/${recordId}/payments`, body);
export const addLedgerOpening = (recordId, body) =>
  apiClient.post(`api/ops/scheme/members/${recordId}/opening`, body);
export const correctLedgerLine = (recordId, body) =>
  apiClient.post(`api/ops/scheme/members/${recordId}/corrections`, body);
