import { useCallback } from "react";
import { toast } from "sonner";
import { AxiosError } from "axios";

/**
 * Error Response من الـ Backend
 */
interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error: string;
}

/**
 * Hook لمعالجة الأخطاء وعرضها للمستخدم
 */
export function useErrorHandler() {
  /**
   * معالجة الأخطاء من API
   */
  const handleApiError = useCallback((error: unknown, fallbackMessage = "حدث خطأ غير متوقع") => {
    console.error("API Error:", error);

    if (error instanceof AxiosError) {
      const data = error.response?.data as ApiErrorResponse | undefined;
      
      // رسائل الخطأ من الـ Backend
      if (data?.message) {
        const messages = Array.isArray(data.message) ? data.message : [data.message];
        messages.forEach((msg) => {
          toast.error(getArabicErrorMessage(msg));
        });
        return;
      }

      // رسائل حسب HTTP Status
      const statusMessage = getErrorMessageByStatus(error.response?.status);
      if (statusMessage) {
        toast.error(statusMessage);
        return;
      }
    }

    // الرسالة الافتراضية
    toast.error(fallbackMessage);
  }, []);

  /**
   * معالجة أخطاء الفورمات (Validation)
   */
  const handleValidationError = useCallback((message: string) => {
    toast.error(message);
  }, []);

  /**
   * عرض رسالة نجاح
   */
  const showSuccess = useCallback((message: string) => {
    toast.success(message);
  }, []);

  /**
   * عرض رسالة تحذير
   */
  const showWarning = useCallback((message: string) => {
    toast.warning(message);
  }, []);

  /**
   * عرض رسالة معلومات
   */
  const showInfo = useCallback((message: string) => {
    toast.info(message);
  }, []);

  return {
    handleApiError,
    handleValidationError,
    showSuccess,
    showWarning,
    showInfo,
  };
}

/**
 * ترجمة رسائل الأخطاء الشائعة من الإنجليزية للعربية
 */
function getArabicErrorMessage(message: string): string {
  const translations: Record<string, string> = {
    // Auth Errors
    "Invalid credentials": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    "User not found": "المستخدم غير موجود",
    "Email already exists": "البريد الإلكتروني مسجل مسبقاً",
    "Unauthorized": "غير مصرح لك بالدخول",
    "Token expired": "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى",
    "Invalid token": "رمز المصادقة غير صحيح",
    
    // Validation Errors
    "Email is required": "البريد الإلكتروني مطلوب",
    "Password is required": "كلمة المرور مطلوبة",
    "Name is required": "الاسم مطلوب",
    "Phone is required": "رقم الهاتف مطلوب",
    
    // Resource Errors
    "Resource not found": "العنصر المطلوب غير موجود",
    "Booking not found": "الحجز غير موجود",
    "Client not found": "العميل غير موجود",
    "Service not found": "الخدمة غير موجودة",
    "Staff not found": "الموظف غير موجود",
    
    // Permission Errors
    "Forbidden": "ليس لديك صلاحية للقيام بهذا الإجراء",
    "Access denied": "تم رفض الوصول",
    
    // Conflict Errors
    "Time slot already booked": "هذا الوقت محجوز بالفعل",
    "Duplicate entry": "البيانات موجودة مسبقاً",
    
    // Server Errors
    "Internal server error": "خطأ في الخادم، يرجى المحاولة لاحقاً",
    "Service unavailable": "الخدمة غير متاحة حالياً",
    "Network error": "خطأ في الاتصال بالإنترنت",
  };

  // البحث عن ترجمة مطابقة
  for (const [eng, ar] of Object.entries(translations)) {
    if (message.toLowerCase().includes(eng.toLowerCase())) {
      return ar;
    }
  }

  // إرجاع الرسالة الأصلية إذا لم يتم العثور على ترجمة
  return message;
}

/**
 * رسائل حسب HTTP Status Code
 */
function getErrorMessageByStatus(status?: number): string | null {
  const messages: Record<number, string> = {
    400: "البيانات المدخلة غير صحيحة",
    401: "يرجى تسجيل الدخول أولاً",
    403: "ليس لديك صلاحية للقيام بهذا الإجراء",
    404: "العنصر المطلوب غير موجود",
    409: "البيانات موجودة مسبقاً",
    422: "البيانات المدخلة غير صحيحة",
    429: "تم تجاوز عدد المحاولات، يرجى المحاولة لاحقاً",
    500: "خطأ في الخادم، يرجى المحاولة لاحقاً",
    502: "الخادم غير متاح حالياً",
    503: "الخدمة قيد الصيانة",
  };

  return status ? messages[status] || null : null;
}
