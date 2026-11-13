import ThemeTogglerTwo from "@/components/common/ThemeTogglerTwo";
import Image from "next/image";
import Link from "next/link";
import React from "react";
import { useTranslations } from "next-intl";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useTranslations('auth'); // Ensure you have common or auth translations loaded

  return (
    <div className="relative min-h-screen w-full bg-gray-50 dark:bg-gray-900">
      <div className="flex min-h-screen flex-wrap">
        
        {/* Left Side: Login Form Area */}
        <div className="flex w-full flex-col justify-center bg-white py-12 dark:bg-gray-900 lg:w-1/2 lg:px-12 xl:w-5/12">
          <div className="mx-auto w-full max-w-[480px] px-4 sm:px-0">
            <div className="mb-10 flex items-center gap-3">
              <Link href="/" className="flex items-center">
                <Image
                  src="/images/logo/logo-light.png"
                  alt="Logo"
                  width={170}
                  height={48}
                  className="dark:hidden h-auto w-auto"
                />
                <Image
                  src="/images/logo/logo-dark.png"
                  alt="Logo"
                  width={170}
                  height={48}
                  className="hidden dark:block h-auto w-auto"
                />
              </Link>
            </div>
            
            {children}
            
            <div className="mt-10 text-center">
               <p className="text-sm text-gray-500">
                 &copy; {new Date().getFullYear()} School System. All rights reserved.
               </p>
            </div>
          </div>
        </div>

        {/* Right Side: Decorative/Brand Area */}
        <div className="hidden w-full lg:block lg:w-1/2 xl:w-7/12">
          <div className="relative flex h-full w-full flex-col justify-center bg-brand-900 p-12 overflow-hidden">
             {/* Background Gradients & Effects */}
             <div className="absolute inset-0 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 opacity-90"></div>
             <div className="absolute inset-0 bg-[url('/images/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]"></div>
             
             {/* Decorative Circles */}
             <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-500 blur-3xl opacity-20"></div>
             <div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-blue-500 blur-3xl opacity-20"></div>

             {/* Content */}
             <div className="relative z-10 max-w-2xl mx-auto text-center text-white">
                <h2 className="mb-6 text-4xl font-bold leading-tight xl:text-5xl">
                  {t('welcomeTitle', { defaultValue: 'Manage Your School With Ease' })}
                </h2>
                <p className="mb-10 text-lg text-brand-100 font-light leading-relaxed">
                  {t('welcomeSubtitle', { defaultValue: 'A comprehensive platform for administrators, teachers, parents, and students to collaborate effectively.' })}
                </p>
                
                {/* Optional Feature Highlights or Image */}
                <div className="relative mx-auto mt-12 w-full max-w-lg aspect-video rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 shadow-2xl flex items-center justify-center">
                    <div className="text-brand-200 text-sm font-medium">
                       Dashboard Preview or Illustration
                    </div>
                </div>
             </div>
          </div>
        </div>
      </div>
      
      <div className="fixed bottom-6 right-6 z-50">
         <ThemeTogglerTwo />
      </div>
    </div>
  );
}
