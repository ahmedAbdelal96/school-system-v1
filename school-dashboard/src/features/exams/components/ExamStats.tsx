'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'; // Using default export? No index.ts in card. Card.tsx exports named.
import { 
  Users, 
  CheckCircle, 
  XCircle, 
  TrendingUp, 
  Award, 
  BarChart 
} from 'lucide-react';
import type { ExamStatistics } from '@/types/exam';

interface ExamStatsProps {
  stats: ExamStatistics;
}

export function ExamStats({ stats }: ExamStatsProps) {
  const t = useTranslations('exams.results');

  const statItems = [
    {
      label: t('submitted'),
      value: `${stats.attendedStudents} / ${stats.totalStudents}`,
      icon: Users,
      color: 'text-blue-600',
      bg: 'bg-blue-50 dark:bg-blue-900/20',
    },
    {
      label: t('passRate'),
      value: `${stats.passRate}%`,
      icon: TrendingUp,
      color: 'text-purple-600',
      bg: 'bg-purple-50 dark:bg-purple-900/20',
    },
    {
      label: t('passed'),
      value: stats.passedStudents,
      icon: CheckCircle,
      color: 'text-green-600',
      bg: 'bg-green-50 dark:bg-green-900/20',
    },
    {
      label: t('failed'),
      value: stats.failedStudents,
      icon: XCircle,
      color: 'text-red-600',
      bg: 'bg-red-50 dark:bg-red-900/20',
    },
    {
      label: t('average'),
      value: stats.averageScore.toFixed(1),
      icon: BarChart,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50 dark:bg-indigo-900/20',
    },
    {
      label: t('highest'),
      value: stats.highestScore,
      icon: Award,
      color: 'text-yellow-600',
      bg: 'bg-yellow-50 dark:bg-yellow-900/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {statItems.map((item, index) => (
         <div 
            key={index} 
            className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-800"
         >
            <div className={`mb-3 inline-flex rounded-lg p-2 ${item.bg} ${item.color}`}>
                <item.icon className="h-5 w-5" />
            </div>
            <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {item.label}
                </p>
                <h4 className="mt-1 text-xl font-bold text-gray-900 dark:text-white">
                    {item.value}
                </h4>
            </div>
         </div>
      ))}
    </div>
  );
}
