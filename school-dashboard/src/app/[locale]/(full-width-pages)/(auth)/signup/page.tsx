import SchoolRegistrationForm from "@/features/auth/components/SchoolRegistrationForm";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Register School | School Management System",
  description: "Register your educational institution",
};

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8">
      <SchoolRegistrationForm />
    </div>
  );
}
