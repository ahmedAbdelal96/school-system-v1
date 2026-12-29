
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import Badge from '@/components/ui/badge/Badge';
import { useTranslations } from 'next-intl';
import { ChildOverview } from '@/types/parents';
import { GraduationCap, Phone, Mail } from 'lucide-react';

interface StudentProfileHeaderProps {
  student: ChildOverview;
}

export function StudentProfileHeader({ student }: StudentProfileHeaderProps) {
  const t = useTranslations('parents');
  const statusKey = student.status?.toLowerCase() || '';
  const statusLabel = statusKey === 'active'
    ? t('active')
    : statusKey === 'inactive'
      ? t('inactive')
      : student.status;
  const statusColor = statusKey === 'active' ? 'success' : 'dark';

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="h-32 bg-gradient-to-r from-primary-500 to-primary-700 relative">
        <div className="absolute inset-0 bg-white/10 pattern-grid-lg opacity-20" />
      </div>
      <CardContent className="relative pt-0 px-6 pb-6">
        <div className="flex flex-col md:flex-row items-start md:items-end gap-6 -mt-12">
          {/* Avatar */}
          <Avatar className="h-24 w-24 border-4 border-surface-primary shadow-lg">
            <AvatarImage src={student.avatar || undefined} alt={student.studentName} />
            <AvatarFallback className="text-2xl bg-primary-100 text-primary-700">
              {student.studentName.charAt(0)}
            </AvatarFallback>
          </Avatar>

          {/* Info */}
          <div className="flex-1 pt-2 md:pt-0">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-text-primary mb-1">
                  {student.studentName}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
                  <div className="flex items-center gap-1">
                    <GraduationCap className="h-4 w-4 text-text-muted" />
                    <span>{student.gradeLevelName} - {student.className}</span>
                  </div>
                  <span className="w-1 h-1 rounded-full bg-text-disabled" />
                  <span className="text-text-muted"><bdi>{student.studentCode}</bdi></span>
                  {student.studentEmail && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-text-disabled" />
                      <span className="flex items-center gap-1">
                        <Mail className="h-4 w-4 text-text-muted" />
                        <span>{student.studentEmail}</span>
                      </span>
                    </>
                  )}
                  {student.studentPhone && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-text-disabled" />
                      <span className="flex items-center gap-1">
                        <Phone className="h-4 w-4 text-text-muted" />
                        <span>{student.studentPhone}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                 <Badge 
                  variant="solid" 
                  color={statusColor}
                >
                   {statusLabel}
                 </Badge>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
