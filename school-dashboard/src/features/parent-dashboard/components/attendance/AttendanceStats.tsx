
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { useTranslations } from 'next-intl';
import { CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';
import { ChildAttendanceSummary } from '@/types/parents';

interface AttendanceStatsProps {
  summary: ChildAttendanceSummary;
}

export function AttendanceStats({ summary }: AttendanceStatsProps) {
  const t = useTranslations('parents');

  const stats = [
    {
      label: t('presentDays'),
      value: summary.presentDays,
      total: summary.totalDays,
      icon: <CheckCircle className="h-5 w-5 text-success-600" />,
      bg: "bg-success-50",
      color: "text-success-700"
    },
    {
      label: t('absentDays'),
      value: summary.absentDays,
      total: summary.totalDays,
      icon: <XCircle className="h-5 w-5 text-error-600" />,
      bg: "bg-error-50",
      color: "text-error-700"
    },
    {
      label: t('lateDays'),
      value: summary.lateDays,
      total: summary.totalDays,
      icon: <Clock className="h-5 w-5 text-warning-600" />,
      bg: "bg-warning-50",
      color: "text-warning-700"
    },
    {
      label: t('excusedDays'),
      value: summary.excusedDays,
      total: summary.totalDays,
      icon: <AlertTriangle className="h-5 w-5 text-blue-600" />,
      bg: "bg-blue-50",
      color: "text-blue-700"
    }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((stat, index) => (
        <Card key={index} className="border-none shadow-sm">
          <CardContent className="p-4 flex flex-col items-center text-center">
            <div className={`p-3 rounded-full mb-3 ${stat.bg}`}>
              {stat.icon}
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">
              {stat.value}
            </div>
            <div className="text-xs text-text-muted mb-1">
              {stat.label}
            </div>
             <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden mt-2">
                <div 
                  className={`h-full ${stat.bg.replace('bg-', 'bg-').replace('50', '500')}`} 
                  style={{ width: `${(stat.value / (stat.total || 1)) * 100}%` }}
                />
             </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
