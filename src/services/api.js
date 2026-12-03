const getApiBaseUrl = () => {
  const rawUrl = import.meta.env.VITE_API_URL;
  if (rawUrl && typeof rawUrl === "string" && rawUrl.trim()) {
    const trimmed = rawUrl.trim().replace(/\/+$/, "");
    return trimmed.endsWith("/api") ? trimmed : `${trimmed}/api`;
  }

  // In production / deployed environments, default to relative /api
  // which is proxied by Vercel's edge rewrites (vercel.json) or Vite dev server proxy (vite.config.js).
  // This completely eliminates cross-origin preflight requests and CORS blocking.
  if (
    import.meta.env.PROD ||
    (typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1")
  ) {
    return "/api";
  }

  return "http://localhost:5000/api";
};

const API_BASE = getApiBaseUrl();

const getAuthHeaders = () => {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const parseResponse = async (res, fallbackMessage) => {
  let data = {};
  try {
    data = await res.json();
  } catch {
    // Keep a safe fallback when a proxy or service sends a non-JSON response.
  }
  if (!res.ok) {
    const error = new Error(data.message || fallbackMessage);
    error.status = res.status;
    if (res.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("appointer:auth-expired"));
    }
    throw error;
  }
  return data;
};

export const api = {
  // Auth
  register: async (userData) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userData),
    });
    return parseResponse(res, "Registration failed");
  },

  login: async (credentials, portalRole) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...credentials, portalRole }),
    });
    return parseResponse(res, "Login failed");
  },

  getMe: async () => {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    return parseResponse(res, "Failed to authenticate session");
  },

  forgotPassword: async (email) => {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    return parseResponse(res, "Unable to request a password reset");
  },

  verifyResetOtp: async (email, otp) => {
    const res = await fetch(`${API_BASE}/auth/verify-reset-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
    });
    return parseResponse(res, "Unable to verify the reset code");
  },

  resetPassword: async (email, resetToken, password) => {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, resetToken, password }),
    });
    return parseResponse(res, "Unable to reset password");
  },

  // Doctors
  getDoctors: async (search = "", specialty = "") => {
    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (specialty && specialty !== "All specialties") params.append("specialty", specialty);

    const res = await fetch(`${API_BASE}/doctors?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to fetch doctors");
    return data;
  },

  getDoctorById: async (id) => {
    const res = await fetch(`${API_BASE}/doctors/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Doctor not found");
    return data;
  },

  aiDoctorFinder: async (query) => {
    const res = await fetch(`${API_BASE}/doctors/ai-find`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error(`Server returned status ${res.status}. Please try again later.`);
    }
    if (!res.ok) throw new Error(data?.message || "Failed to find matching doctors");
    return data;
  },

  onboardDoctor: async (doctorData) => {
    const res = await fetch(`${API_BASE}/doctors`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(doctorData),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Doctor onboarding failed");
    return data;
  },

  // Appointments
  getAppointments: async () => {
    const res = await fetch(`${API_BASE}/appointments`, {
      headers: getAuthHeaders(),
    });
    return parseResponse(res, "Failed to load appointments");
  },

  getDashboard: async () => {
    const res = await fetch(`${API_BASE}/appointments/dashboard`, { headers: getAuthHeaders() });
    return parseResponse(res, "Failed to load dashboard");
  },

  bookAppointment: async (appointmentData) => {
    const res = await fetch(`${API_BASE}/appointments`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(appointmentData),
    });
    return parseResponse(res, "Failed to book appointment");
  },

  updateAppointmentStatus: async (id, status) => {
    const res = await fetch(`${API_BASE}/appointments/${id}/status`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify({ status }),
    });
    return parseResponse(res, "Status update failed");
  },

  cancelAppointment: async (id) => {
    const res = await fetch(`${API_BASE}/appointments/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    return parseResponse(res, "Failed to cancel appointment");
  },

  deleteUser: async (id) => {
    const res = await fetch(`${API_BASE}/admin/users/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    return parseResponse(res, "Failed to delete user");
  },

  rescheduleAppointment: async (id, appointmentTime) => {
    const res = await fetch(`${API_BASE}/appointments/${id}/reschedule`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify(typeof appointmentTime === "string" ? { slot: appointmentTime } : appointmentTime),
    });
    return parseResponse(res, "Failed to reschedule appointment");
  },

  getDoctorAvailability: async (doctorId, date) => {
    const query = date ? `?${new URLSearchParams({ date }).toString()}` : "";
    const res = await fetch(`${API_BASE}/doctors/${doctorId}/availability${query}`);
    return parseResponse(res, "Failed to fetch doctor availability");
  },

  updateMyAvailability: async (availability) => {
    const res = await fetch(`${API_BASE}/doctors/me/availability`, {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify(availability),
    });
    return parseResponse(res, "Failed to update availability");
  },

  // AI Appointment Assistant
  assistantChat: async (message, history = []) => {
    let res = await fetch(`${API_BASE}/assistant/chat`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({ message, history }),
    });
    // Fallback: If /assistant/chat returns 404, retry /assistant root route
    if (res.status === 404) {
      res = await fetch(`${API_BASE}/assistant`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ message, history }),
      });
    }
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error(`Server returned status ${res.status}. Please try again later.`);
    }
    if (!res.ok) throw new Error(data?.message || "Assistant request failed");
    return data;
  },
};
