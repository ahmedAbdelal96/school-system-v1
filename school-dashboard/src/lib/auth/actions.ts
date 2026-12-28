/**
 * Auth Server Actions
 * Server Actions للمصادقة
 *
 * هذه الـ Server Actions تعمل على السيرفر فقط
 * وتتعامل مع الـ API والـ cookies بشكل آمن
 *
 * المميزات:
 * - الـ tokens لا تمر عبر الـ client أبداً
 * - HTTP-Only cookies للحماية من XSS
 * - Type-safe مع TypeScript
 */

"use server";

import {
  setAuthCookies,
  clearAuthCookies,
  getRefreshToken,
  type AuthSession,
  type LoginCredentials,
  type RegisterData,
} from "./server";
import { AUTH_ENDPOINTS } from "./constants";
import { revalidatePath } from "next/cache";
import { classifyError, type ErrorKind } from "@/lib/errors/classify";

// ============================================
// Types
// ============================================

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  errorCode?: ErrorKind;
}

// Current Backend AuthController response contract.
// Login returns token fields at the response root and the authenticated
// context is represented by the JWT snapshot fields below.
interface APILoginResponse {
  status: "success";
  message: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  refreshExpiresIn: string;
  user: {
    id: string;
    schoolId: string | null;
    roles: string[];
    personas: string[];
    activePersona: string;
    mustChangePassword?: boolean;
  };
}

interface APIRegisterResponse {
  message: string;
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: string;
    refreshExpiresIn: string;
  };
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
  tenant: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
  };
}

// Processed types (ما نرجعه للـ client)
interface ProcessedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  mustChangePassword?: boolean;
}

interface ProcessedTenant {
  id: string;
  name: string;
  slug: string;
  logo?: string;
}

function toProcessedUser(
  user: APILoginResponse["user"],
  email: string,
): ProcessedUser {
  return {
    id: user.id,
    email,
    firstName: "",
    lastName: "",
    role: user.roles[0] || user.activePersona || "Guest",
    mustChangePassword: user.mustChangePassword,
  };
}

function toProcessedTenant(user: APILoginResponse["user"]): ProcessedTenant {
  const schoolId = user.schoolId || "";

  return {
    id: schoolId,
    name: "",
    slug: schoolId,
  };
}

export type AuthActionResult = ActionResult<{
  user: ProcessedUser;
  tenant: ProcessedTenant;
}>;

// ============================================
// Login Action
// ============================================

/**
 * Server Action لتسجيل الدخول
 *
 * Flow:
 * 1. إرسال credentials للـ API
 * 2. استلام tokens من الـ API
 * 3. حفظ tokens في HTTP-Only cookies (على السيرفر)
 * 4. إرجاع بيانات المستخدم للـ client (بدون tokens)
 */
export async function loginAction(
  credentials: LoginCredentials
): Promise<AuthActionResult> {
  let response: Response;
  try {
    // 1. إرسال request للـ API
    response = await fetch(AUTH_ENDPOINTS.login, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.error("[Auth] Login service connection failed:", error);
    return { success: false, errorCode: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'connection' };
  }

  try {
    // 2. التحقق من الاستجابة
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        errorCode: classifyError({ status: response.status, response: { status: response.status, data: errorData } }, 'login'),
      };
    }

    // 3. استخراج البيانات
    const data: APILoginResponse = await response.json();

    const processedUser = toProcessedUser(data.user, credentials.email);
    const processedTenant = toProcessedTenant(data.user);

    // 4. حفظ tokens في HTTP-Only cookies (على السيرفر)
    // ⚠️ الـ tokens لا تمر أبداً للـ client
    await setAuthCookies({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresIn: data.expiresIn,
      refreshExpiresIn: data.refreshExpiresIn,
      user: processedUser,
      tenant: processedTenant,
    });

    // 5. إرجاع بيانات المستخدم فقط (بدون tokens)
    return {
      success: true,
      data: {
        user: {
          ...processedUser,
        },
        tenant: processedTenant,
      },
    };
  } catch (error) {
    console.error("[Auth] Login error:", error);
    return {
      success: false,
      errorCode: "unexpected",
    };
  }
}

// ============================================
// Register Action
// ============================================

/**
 * Server Action لتسجيل صالون جديد
 *
 * Flow:
 * 1. إرسال بيانات التسجيل للـ API
 * 2. استلام tokens من الـ API
 * 3. حفظ tokens في HTTP-Only cookies
 * 4. إرجاع بيانات المستخدم والصالون
 */
export async function registerAction(
  data: RegisterData
): Promise<AuthActionResult> {
  try {
    // 1. إرسال request للـ API
    const response = await fetch(AUTH_ENDPOINTS.register, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    // 2. التحقق من الاستجابة
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));

      // Use the backend message directly (it's already translated)
      return {
        success: false,
        error: errorData.message || "Registration failed",
      };
    }

    // 3. استخراج البيانات
    const responseData: APIRegisterResponse = await response.json();

    // Parse user name into firstName and lastName
    const nameParts = responseData.user.name.split(" ");
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    // 4. حفظ tokens في HTTP-Only cookies
    await setAuthCookies({
      accessToken: responseData.tokens.accessToken,
      refreshToken: responseData.tokens.refreshToken,
      expiresIn: responseData.tokens.expiresIn,
      refreshExpiresIn: responseData.tokens.refreshExpiresIn,
      user: {
        id: responseData.user.id,
        email: responseData.user.email,
        firstName,
        lastName,
        role: responseData.user.role,
      },
      tenant: responseData.tenant,
    });

    // 5. إرجاع بيانات المستخدم والصالون
    return {
      success: true,
      data: {
        user: {
          id: responseData.user.id,
          email: responseData.user.email,
          firstName,
          lastName,
          role: responseData.user.role,
        },
        tenant: responseData.tenant,
      },
    };
  } catch (error) {
    console.error("[Auth] Register error:", error);
    return {
      success: false,
      error: "An error occurred during registration",
    };
  }
}

// ============================================
// Logout Action
// ============================================

/**
 * Server Action لتسجيل الخروج
 *
 * Flow:
 * 1. إرسال request للـ API لإبطال الـ tokens
 * 2. حذف cookies على السيرفر
 * 3. إعادة تحميل البيانات المخزنة
 */
export async function logoutAction(): Promise<ActionResult> {
  try {
    // 1. محاولة إبطال الـ token على السيرفر
    const refreshToken = await getRefreshToken();

    if (refreshToken) {
      // Try to invalidate on the server (non-blocking)
      fetch(AUTH_ENDPOINTS.logout, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {
        // Ignore errors - we'll clear cookies anyway
      });
    }

    // 2. حذف جميع الـ auth cookies
    await clearAuthCookies();

    // 3. إعادة تحميل البيانات المخزنة
    revalidatePath("/", "layout");

    return { success: true };
  } catch (error) {
    console.error("[Auth] Logout error:", error);

    // حتى لو فشل الـ API، نحذف الـ cookies
    await clearAuthCookies();

    return { success: true };
  }
}

// ============================================
// Get Current User Action
// ============================================

/**
 * Server Action للحصول على بيانات المستخدم الحالي
 * يستخدم في Client Components عند الحاجة
 */
export async function getCurrentUserAction(): Promise<
  ActionResult<{ user: ProcessedUser; tenant: ProcessedTenant } | null>
> {
  try {
    const { getUserData } = await import("./server");
    const userData = await getUserData();

    if (!userData) {
      return {
        success: true,
        data: null,
      };
    }

    return {
      success: true,
      data: {
        user: {
          id: userData.id,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role,
        },
        tenant: userData.tenant,
      },
    };
  } catch (error) {
    console.error("[Auth] Get current user error:", error);
    return {
      success: false,
      error: "Failed to fetch user data",
    };
  }
}
